# Decision log
Newest last. Owner approval needed only where marked.

| # | Decision | Why |
|---|---|---|
| 1 | Three.js, TypeScript, own movement code | See `ADR.md` |
| 2 | One-button moves: jump, and hold to glide with the backpack | Generous landings; gives the backpack a purpose; no second action button |
| 3 | The child walks to an answer, then presses one clear button ("Choose 32") | Stops accidental answers; no aiming |
| 4 | Two misses (three on bridges) show a worked example, then a new, gentler question | Guessing earns less and is never punished (see 13) |
| 5 | After coaching at the Guardian, a longer side route opens too | The brief asks for an untimed safe route |
| 6 | The order of obstacle courses and the last two puzzle types vary each mission | Replay value without extra worlds |
| 7 | Seven questions per mission: five puzzles, Guardian puzzles have two steps | More practice evidence per mission |
| 8 | 100 XP per level; Sky Scout at level 2, Rift Ranger at level 5 | A first unlock after about one or two missions; fixed and shown in advance |
| 9 | Short synthesised sound effects, **no music** | The rules forbid music made directly through code. Effects are brief and can be switched off. **Owner may veto** |
| 10 | Future worlds are named in one line of text, with no buttons | No dead ends |
| 11 | No parental gate on Settings | Nothing there links out, buys or shares. Deleting progress needs confirmation. Revisit before any App Store submission |
| 12 | Offline worker runs only on https websites, never in an iOS package | iOS adviser's recommendation |
| 13 | XP: 50 for finishing, then 10 for a first try, 5 after a hint or a miss, 2 after a worked example, plus 5 for solving a revisited topic alone | A reviewer showed guessing paid almost as well as knowing |
| 14 | The puzzle after a worked example is one step easier | The slower long-term levels could leave a struggling child stuck for several missions |
| 15 | A shut gateway blocks the way round it, with a shimmer shown only to someone who tries | The puzzle could be skipped by gliding |
| 16 | After three falls in one place, the game offers easier movement. It never switches it on by itself | Help without taking control away |
| 17 | `npm run build:single` makes one shareable web page file | The owner can try the game without publishing it |
| 18 | Private preview page on claude.ai, visible only to the owner | Owner approved it on 24 December 2026, to test on real devices. Sharing it further is the owner's choice |
| 19 | Visual redesign on its own branch, `claude/sky-ruins-redesign`; the first version is untouched | Owner found the first look too young, and asked to compare before going further |
| 20 | A taller, athletic explorer: rift pack with folding glider blades, one-armed gauntlet, scarf that streams with speed, visor. No weapons | Owner wants a capable adventurer. All original geometry, no outside models |
| 21 | A colossal broken Rift Gate stands beyond the finish and is in view from the first step | Gives the player a destination |
| 22 | Teal edge = safe landing, amber edge = it moves. All three answer platforms and slabs are the same shape, proved by a test | Landing zones easy to read, no clue to the answer |
| 23 | On the platform puzzles the sum is carved into the arch. The strip at the top shows it only if the arch cannot be seen | Maths in the world without ever losing the sum |
| 24 | Barlow and Barlow Condensed replace Lexend and Lilita One | Owner asked for bold, clean lettering |
| 25 | Pause has Resume, Settings, and Save and exit. Settings opens inside the mission. A browser that cannot save still says so | Owner request; the last line is a warning, not reassurance |
| 26 | Running speed is unchanged. The sense of speed comes from the camera, wind, dust and animation, all off with Less movement | Keeps jumps, checkpoints and accessibility as tested |
| 27 | A solved sum stays on the arch until the explorer sets off, then the sign lifts like a gate | Reviewers found it was covered, then blocked the view |
| 28 | A white ring shows where the explorer will land, also in Less movement | The lower camera makes jumps harder to judge |
| 29 | The dot picture for times tables above 10 now splits at 10, matching its words. No other maths or hints changed | It contradicted the hint |
