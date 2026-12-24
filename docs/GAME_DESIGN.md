# Rift Runners — Game Design & Visual Direction
Version 0.2 | 24 December 2026 | Product direction agreed; implementation details subject to validation

## Vision
A mobile-first 3D third-person action-adventure game for children aged 8–11 that integrates maths into navigation, environmental puzzles and resource decisions. Make it appealing as a game, not a quiz wearing a game skin. Use an original art direction, world, characters and interface; no reproduction of existing game assets. Initial scope: one polished Sky Ruins arena, Years 3–6, single-player, 5–10 minute sessions. Future worlds: Frost Vault, Overgrowth, Neon District. Future distribution: Apple App Store; initial web prototype must preserve a realistic iOS path.

## Player experience
Select a year/starting skill level and mission, learn controls via play, traverse obstacles, solve five mathematical encounters, restore the island energy core, see maths mastery feedback and optionally replay. Falling or an incorrect answer never loses previously earned progression; use checkpoints, safe detours and explanations. Pause, exit and resume freely. Detach platforming ability from maths ability. No mandatory timed maths questions.

### First arena — Sky Ruins
1. Arrival terrace: movement, auto-follow camera, jump and safe checkpoint.
2. Number Paths: three platforms with answer options and understandable prompts. A correct answer takes the short path; incorrect answers land safely on a retry terrace with a hint.
3. Traversal: moving platforms, crystal pickups, generous landings and checkpoints.
4. Energy Gate / Rift Guardian: restore a friendly maintenance robot’s missing energy, e.g. 40 required, 27 held. It steps aside to open a shortcut after a correct answer; on error offer a number line or decomposition hint. It never attacks, chases or harms the player. At least one untimed safe route remains available after coaching.
5. Rift Engineering: select bridge modules (e.g. 2, 4, 6, 8 metres) to construct a 12 m bridge using permitted pieces; define constraints and accept every valid solution. Later variants include fractions and angles.
6. Final approach: two short encounters sampled from the same mechanics, a final obstacle stretch, then restoration portal.
7. Results: show mission completion, mastery progress by skill, and deterministic XP/cosmetic progress; allow replay or exit without coercion.

## Learning design
Map each item to a specific England KS2 learning objective, topic, difficulty, correct answer(s), distractors, error-specific hint and explanation. Initial content is a deliberately narrow subset of the curriculum, not comprehensive coverage:
- Year 3: 3/4/8 times tables, related division, addition/subtraction, simple fractions.
- Year 4: multiplication/division to 12×12, equivalent fractions, measures and decimal place value.
- Year 5: larger mental calculations, fractions and decimals, simple percentages and measurement.
- Year 6: mixed operations, fractions/decimals/percentages, ratio and multi-step reasoning.
Reference: https://www.gov.uk/government/publications/national-curriculum-in-england-mathematics-programmes-of-study/national-curriculum-in-england-mathematics-programmes-of-study
Prioritise fluency, reasoning and corrective feedback. Use deterministic templates and validated answer generation; no live LLM-facing child interaction. Review generated examples for ambiguity, accessible wording and age suitability. Avoid rewarding guessing; require understanding and use spaced revisits of previously missed skills.

### Adaptation
Parent/player picks starting school year; record first-attempt accuracy, hint use and repeated misconceptions per topic locally. Proposed rule: review after a minimum of five opportunities; four or five independent correct responses suggest the next difficulty step, two or fewer suggest scaffolded problems, otherwise hold and practise. Require evidence in different sessions before marking mastery. Hinted success is progress, not independent mastery. Never use reaction time alone. Difficulty changes between encounters; allow an easier/harder setting. Platforming assist independent from maths level. Pilot thresholds are hypotheses to be tuned with playtests.

## Controls and accessibility
Landscape mobile-first. Left virtual thumbstick for movement; large right jump button; tap or context-sensitive interact at an encounter; optional drag to look; camera follows behind and auto-aligns softly. Keyboard: WASD/arrows, Space, E, Escape, mouse look where appropriate. No precision aiming or mandatory simultaneous complex gestures. Large touch targets, safe areas, high contrast, readable math, visual symbols as well as colours, reduced camera shake/motion setting, pause anytime. At puzzle encounters provide a stable safe area and untimed thinking. Optional assist: wider platforms, slower moving obstacles, auto-jump; never disadvantage rewards for accessibility. Test real iPhone and iPad in Safari as well as desktop. Portrait orientation offers a clear landscape prompt and no trapped controls.

## Visual design
Original art direction: stylised dimensional 3D, sandstone/garden floating ruins against clear blue sky, rounded geometric silhouettes, substantial readable platforms, teal energy portals, amber pickups, violet rift accents; gentle shadows and limited effects. No franchise characters, copied interface, imagery or branded items.
Palette (provisional): Sky #77C7F2; sandstone #E6CE9C; deep ink #173044; teal #23C7B1; amber #F6B749; violet #8D72DA; off-white #F8F9FC. Dark outline or backing for important numbers and text. Use clear shapes/icons in addition to colour. Typeface direction: bold geometric display titles and a highly legible sans serif UI; use appropriately licensed fonts.
Character: original explorer with round energy backpack, teal/mustard technical jacket, sturdy boots and distinctive silhouette. Initially one character model and a small set of colour variants. Camera slightly elevated, third-person, focus on route ahead. Clear landing zones and hazard cues; consistent lighting; no clutter behind questions.

### Screens
- Home: game title, hero explorer and sky island backdrop, prominent Play, optional wardrobe and parent settings.
- Arena/mission selection: illustrated card for Sky Ruins, mission objectives, accessible difficulty selection; future islands are not fake playable links.
- Gameplay: compact 2/5 mission progress, crystal count, pause control; touch stick left, jump right and contextual interaction. Prompts belong near relevant environment objects, with a legible stable UI fallback.
- Challenge feedback: short hint, optional visual scaffold, retry; no punitive animation or shame.
- Results: restored core, completion, correct independent maths responses, skills to revisit, XP and deterministic unlock progress, explicit exit/replay.
- Wardrobe: earned colour variants, visible requirements, no paid or random rewards.
- Parent screen: local progress by topic and confidence, year and assist controls, clear/delete local data; no claims that game scores replace formal assessment.

## Reward design
Earn predictable XP for mission completion, independently correct problems, applying hints and returning to challenging skills. Cosmetic unlocks by achievement or fixed XP threshold; no loot boxes, expiring streaks, artificial scarcity, push notifications or in-game purchases. Separate optional platforming personal best from learning indicators. No public leaderboard; optional family-only comparison later with informed opt-in. Rewards cannot penalise use of accessibility aids.

## Safety/privacy
Prototype works without accounts or real names; local-only pseudonymous progress; no advertising, tracking SDKs, location, messaging, external AI chat, upload, purchases or user-generated content. No violence or weapons; falls and obstacles recover non-graphically. Mixed challenges: jumping, navigation, environment puzzles and non-violent robot encounters. One original Rift Guardian type in the MVP; additional robot variants only after the core loop works. No undisclosed outbound calls; allow parent to reset data. Before a public release, obtain an appropriate child privacy/security and accessibility review; no compliance or safety guarantee from an agent alone.

## Build direction (proposal, to validate)
Browser first, TypeScript and a lightweight web 3D stack such as Babylon.js or Three.js after comparing mobile rendering, physics, asset pipeline, browser support and developer simplicity. Use low-poly/optimised meshes, instancing, limited dynamic lights and device quality profiles. Build a vertical slice and profile on real devices before committing to ambitious assets. Prefer original or appropriately licensed assets with documented provenance. No runtime AI required. Progress stored locally initially. No unnecessary accounts/backend. Keep game simulation, maths engine, persistence and platform services separately testable. Bundle assets locally; evaluate offline caching for web and a self-contained iOS package. Compare a web engine plus Capacitor/WKWebView with native-export options using a device spike. Do not promise App Store acceptance; document review risks and re-check current Apple policies before submission.

## MVP acceptance criteria
- One complete playable arena of roughly 5–10 minutes with working start/pause/resume/results and three educational mechanics.
- Every question validated automatically; malformed/ambiguous items blocked; each mapped to curriculum skill and meaningful feedback.
- Mobile Safari touch controls responsive, no browser scroll interference, stuck controls, clipping/notch issues, or mandatory keyboard input.
- No critical errors, broken completion, inaccessible core prompts, data leakage or unapproved network activity.
- Test actual iPhone/iPad and desktop; provisional performance aim stable 30 FPS or better on agreed target devices, measured with profiling, not assumed from desktop.
- Independent QA reports with screenshots, test evidence and reproducible issues. Human playtest: observe whether children understand the goal, navigate controls, can explain a maths decision, and voluntarily replay.
- No public publishing or collection of child data without approval.

Quality rubric (proposed): gameplay 25%, visual design 20%, educational effectiveness 20%, mobile usability 15%, performance/reliability 10%, replayability 10%. Safety, privacy, mathematical correctness and critical bug gates are pass/fail regardless of rubric score. Human validation of fun/learning is mandatory.

## Agent workflow
Product lead owns scope and acceptance. Developer implements; game/visual and educational specialists review; QA and safety agents independently check evidence rather than approving their own work. Use small tasks, isolated branches/worktrees where needed, a shared issue backlog, explicit test suites and screenshots. Run bounded build-test-critique-fix loops with a cycle cap and budget set by owner. Stop at unresolved safety issues, missing tools, permission limits or scope changes. No automatic public release. Retain decision log and test evidence. See CLAUDE.md, .claude/agents/ and docs/DEVELOPMENT_WORKFLOW.md for concrete instructions. Independent reviewers return evidence; the main session integrates fixes and test results.

## Decisions still to validate
Working title (check availability before publication), exact model/asset pipeline, exact learning progression templates, mobile interactions, performance on target devices and inside WKWebView, XP thresholds, age-category decision and actual child enjoyment. Mock-ups are reference concepts, not literal UI specifications or production assets. Do not scale to multiple environments before the vertical slice proves its value.
