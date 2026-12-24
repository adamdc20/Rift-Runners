/**
 * One play-through: links the world to the maths engine and the learning record.
 * No drawing, HTML, storage or clocks here. Time taken is never recorded.
 */
import { checkBridge, generate, topicsFor } from '../maths';
import type { BridgeCheck, BridgeQuestion, ChoiceQuestion, Difficulty, Question } from '../maths/types';
import { CONTENT_VERSION, levelFor, pickTopic, recordResult } from '../progress';
import type { MissionSnapshot, Outcome, SaveData } from '../progress/types';
import type { Station } from './level';
import { hash, rng } from './rng';
import { World } from './world';

export interface Asked {
  station: Station;
  question: Question;
  key: string;
  revisit: boolean;
  misses: number;
  usedHint: boolean;
  /** A worked explanation has been shown at this step, so success now counts as coached. */
  coached: boolean;
  /** Error-specific message for the latest wrong answer. */
  feedback: string;
  /** Pieces chosen so far (bridge only). */
  pieces: string[];
}

export type AnswerResult =
  | { kind: 'correct'; outcome: Outcome; roundDone: boolean; stationDone: boolean; check?: BridgeCheck }
  | { kind: 'wrong'; feedback: string; check?: BridgeCheck }
  /** Enough misses: show the worked example, then `afterCoaching()`. */
  | { kind: 'coach'; feedback: string; question: Question; check?: BridgeCheck };

/** Misses before a worked example is shown. */
const MISSES = { paths: 2, gate: 2, bridge: 3 } as const;

export function newMission(save: SaveData, missionId: string, seed: number): SaveData {
  const mission: MissionSnapshot = {
    missionId, seed, year: save.settings.year, contentVersion: CONTENT_VERSION, checkpoint: 0,
    resolved: [false, false, false, false, false], results: [], crystals: [], asked: {},
  };
  return { ...save, mission };
}

export class Mission {
  readonly world: World;
  current: Asked | null = null;

  constructor(public save: SaveData, private changed: (s: SaveData) => void) {
    const m = save.mission!;
    this.world = new World(m.seed, save.settings, { checkpoint: m.checkpoint, resolved: m.resolved, crystals: m.crystals });
    // Resume part-way through a two-step puzzle.
    for (const s of this.world.level.stations) {
      if (m.resolved[s.encounter]) continue;
      this.world.states[s.id].round = Math.min(s.rounds - 1, m.results.filter((r) => r.key.startsWith(`e${s.encounter}r`)).length);
      // Coached before leaving (or before switching on easier platforms): the long way round stays open.
      if (m.asked[`e${s.encounter}r${this.world.states[s.id].round}`]?.help === 'coached') this.world.openDetour(s.id);
    }
  }

  private get snap(): MissionSnapshot { return this.save.mission!; }
  private update(patch: Partial<MissionSnapshot>): void {
    this.save = { ...this.save, mission: { ...this.snap, ...patch } };
    this.changed(this.save);
  }

  /** Copy position-type progress into the save. */
  sync(): void { this.update({ checkpoint: this.world.checkpoint, crystals: [...this.world.got] }); }

  /** Make sure the station the player is at has a question ready. */
  ask(station: Station): Asked {
    if (this.current?.station.id === station.id) return this.current;
    const st = this.world.states[station.id];
    this.world.openQuestion(station.id);
    this.world.freshQuestion(station.id, false);
    const key = `e${station.encounter}r${st.round}`;
    // Already coached here: carry on with the gentler question, not the one that was too hard.
    this.retries = this.snap.asked[key]?.help === 'coached' ? 1 : 0;
    return this.pose(station, key, this.retries);
  }

  private pose(station: Station, key: string, retry: number): Asked {
    const snap = this.snap;
    const seed = hash(snap.seed, hash(station.encounter * 16 + this.world.states[station.id].round, retry));
    let ask = snap.asked[key];
    if (!ask) {
      const topics = topicsFor(snap.year, station.mechanic);
      const used = Object.values(snap.asked).map((q) => q.topic);
      const pick = pickTopic(this.save, topics, used, rng(seed));
      // Straight after a worked example, the next puzzle is one step easier, whatever its topic.
      const last = snap.results[snap.results.length - 1], level = levelFor(this.save, pick.topic);
      const ease = last?.outcome === 'coached' && this.save.settings.challenge !== 'stretch';
      ask = { topic: pick.topic, revisit: pick.revisit, difficulty: (ease ? Math.max(1, level - 1) : level) as Difficulty, seed };
      this.update({ asked: { ...snap.asked, [key]: ask } });
    }
    // After coaching: the same idea, one step gentler, with new numbers.
    const difficulty = (retry ? Math.max(1, ask.difficulty - 1) : ask.difficulty) as Difficulty;
    const question = generate({ year: snap.year, mechanic: station.mechanic, topic: ask.topic, difficulty, seed: retry ? seed : ask.seed });
    this.current = { station, question, key, revisit: ask.revisit, misses: 0, usedHint: ask.help === 'hinted', coached: retry > 0 || ask.help === 'coached', feedback: '', pieces: [] };
    return this.current;
  }

  hint(): void { if (this.current) { this.current.usedHint = true; this.helped('hinted'); } }
  /** Remember help already given, so leaving and coming back does not turn it into a first-try answer. */
  private helped(help: 'hinted' | 'coached'): void {
    const k = this.current!.key, a = this.snap.asked[k];
    if (a && a.help !== 'coached' && a.help !== help) this.update({ asked: { ...this.snap.asked, [k]: { ...a, help } } });
  }

  answer(option: number): AnswerResult {
    const c = this.current!, q = c.question as ChoiceQuestion, o = q.options[option];
    if (o.correct) return this.right(option);
    this.world.wrong(c.station.id, option);
    return this.miss(o.feedback ?? 'Not quite. Have another look.');
  }

  testBridge(): AnswerResult {
    const c = this.current!, check = checkBridge(c.question as BridgeQuestion, c.pieces, c.misses);
    if (check.reason === 'empty') return { kind: 'wrong', feedback: check.message, check };
    return check.ok ? { ...this.right(0), check } as AnswerResult : { ...this.miss(check.message), check };
  }

  private miss(feedback: string): AnswerResult {
    const c = this.current!;
    c.misses++;
    c.feedback = feedback;
    const coach = c.misses >= MISSES[c.station.mechanic];
    this.helped(coach ? 'coached' : 'hinted');
    return coach ? { kind: 'coach', feedback, question: c.question } : { kind: 'wrong', feedback };
  }

  private retries = 0;
  /** Called when the child closes the worked example. */
  afterCoaching(): Asked {
    const c = this.current!;
    this.world.freshQuestion(c.station.id, false);
    this.world.openDetour(c.station.id);
    this.retries++;
    return this.pose(c.station, c.key, this.retries);
  }

  private right(option: number): AnswerResult {
    const c = this.current!, s = c.station, st = this.world.states[s.id];
    const outcome: Outcome = c.coached ? 'coached' : c.misses || c.usedHint ? 'hinted' : 'independent';
    this.record(outcome);
    this.current = null; this.retries = 0;
    const stationDone = st.round + 1 >= s.rounds;
    if (stationDone) {
      this.world.solve(s.id, option);
      this.resolve(s);
    } else this.world.freshQuestion(s.id, true);
    return { kind: 'correct', outcome, roundDone: true, stationDone };
  }

  /** The player took the long way round after coaching. */
  passed(stationId: number): void {
    const s = this.world.level.stations[stationId];
    if (this.current?.station.id === stationId) { if (this.current.coached) this.record('coached'); this.current = null; this.retries = 0; }
    this.resolve(s);
  }

  private resolve(s: Station): void {
    this.update({ resolved: this.snap.resolved.map((r, i) => r || i === s.encounter) });
  }
  private record(outcome: Outcome): void {
    const c = this.current!, q = c.question;
    // The level first asked, not the gentler retry after coaching, or coached answers would never count towards the level.
    // Needing help with an eased question is evidence about the child's usual level too; solving one is not.
    const asked = this.snap.asked[c.key].difficulty, difficulty = outcome === 'independent' ? asked : Math.max(asked, levelFor(this.save, q.topic)) as Difficulty;
    this.save = recordResult(this.save, { key: c.key, topic: q.topic, topicName: q.topicName, difficulty, outcome, revisit: c.revisit }, q.year);
    this.changed(this.save);
  }
  get resolvedCount(): number { return this.snap.resolved.filter(Boolean).length; }
}
