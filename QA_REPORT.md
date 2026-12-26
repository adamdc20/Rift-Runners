# Quality report

## Redesign of the opening stretch (branch `claude/sky-ruins-redesign`)
Waiting for the owner's review. The sections after this one describe the earlier version, kept on `claude/admiring-hamilton-4r01n9`.

| Independent reviewer | Before | Round 1 | Round 2 | Round 3 |
|---|---|---|---|---|
| Visual designer (of 20) | 14.5 | 16 | 17 | 17.5 |
| Game designer (of 25) | 19 | 21 | 21 | 22 |
| Mobile QA | - | 2 layout faults | All fixed, no new P0-P2 | Not repeated |

Serious faults found and fixed: the explorer's head; the solved sign blocking the view mid-jump.

**Changed after the last review, tested by the lead only:** the solved sign rises more slowly, and the praise card closes on a fall.

| Check | Result |
|---|---|
| Rules and maths | 1,267 of 1,267 |
| Full mission by touch / keyboard | 12 of 12 / 6 of 6 |
| First challenge on two phone set-ups and a tablet | 35 of 35 |
| Menus / second thumb / interruptions / offline | 7 of 7 / 11 of 11 / 18 of 18 / 6 of 6 |
| Release file check | Passed; 329 KB download |

One full touch run stalled after the game offered help: the test script had kept its finger down through the dialog. Reproduced, the script corrected, and the run passed again under the same load. The game was not changed.

Drawing work, seven matching views (round 2 build): 174 draw calls, up from 160; triangles down 4%. This does not predict iPhone speed.

**Not checked:** a real iPhone or iPad, Safari's own engine, and children's opinions.
Pictures: `evidence/redesign/side-by-side/`.
Code revision **bce519d**, 24 December 2026. Evidence: `evidence/bce519d/`.

**Status: working internal prototype. Not release-ready.** No real iPhone, iPad, child or teacher has tested it. Automated players know the route and the answers, so their passes show that the game works, not that a child can play it or will enjoy it.

## Hard gates
| Gate | Result | Why |
|---|---|---|
| 1. Maths correct, mapped and tested | **NOT VERIFIED** overall | Answers: passed. The education reviewer recomputed 46,800 questions separately and found none wrong. Wording and year fit still need a teacher |
| 2. Full core loop | **PASS**, emulated only | Whole missions finished by touch and by keyboard; save, resume, results and rewards given once |
| 3. Privacy and safety | **PASS** for a private prototype | No outside requests seen, no personal details stored, delete works. No legal or expert review |
| 4. Mobile controls | **NOT VERIFIED** | Emulated checks passed. Needs a real iPhone and iPad |
| 5. Accessibility baseline | **NOT VERIFIED** overall | Emulated checks passed (mobile tester). No screen reader or user check |
| 6. Family playtest and owner approval | **NOT VERIFIED** | Not done |

## Independent scores
| Area | Score | Reviewed at | Main thing holding it back |
|---|---|---|---|
| Gameplay | 19 / 25 | 296345b | No child has played it. Three of its open points were fixed afterwards but not re-scored |
| Visual design | 14.5 / 20 | d74e1c7 | Plain paving, simple plants, outfits are only recolours |
| Learning | 16 / 20 | 296345b | Many slip messages are generic; no teacher or child evidence |
| Mobile use | 12 / 15 | d74e1c7 | No real device; some worked examples need scrolling |
| Performance | **Not scored** | – | Needs a real device |
| Progression and replay | 6 / 10 | 296345b | Crystals have no use; outfits run out at level 5 |
| **Total of scored areas** | **67.5 / 90** | | Below the 85/100 aim. The critical reviewer declined to give a total, because fun, learning and device speed have no evidence |

These are AI reviewers' opinions of a prototype, not a measure of children's learning.

## Checks run
| Check | Result |
|---|---|
| Rules and maths (`npm test`) | 1,266 of 1,266 |
| Full mission by touch, with mistakes | 12 of 12 |
| Full mission by keyboard, then replay | 6 of 6 |
| Rotation, resize, interruptions, blocked or damaged storage | 18 of 18 |
| Second thumb, double taps, help offer | 11 of 11 |
| Menus, wardrobe, delete, two tabs | 7 of 7 |
| Offline over https | 6 of 6 |
| Release file check | Passed; 293 KB download |

## Review rounds (limit of three used)
1. **Round 1**: education, safety, iOS, visual, mobile and gameplay reviewers. Six serious (P1) groups of faults, all fixed.
2. **Round 2**: education, visual, mobile and gameplay. Confirmed most fixes. Found an ugly barrier, a double tap that answered an unread question, and a safe route that vanished when help was accepted. All fixed.
3. **Round 3**: visual, mobile and a new critical reviewer. The critic showed that the full-mission tests passed even with the answer signs swapped, and that guessing earned almost as much XP as knowing.

**Fixed after round 3, tested by the lead but not independently reviewed:** tests now read the signs; guessing earns clearly less; the puzzle after a worked example is one step easier; signs that hide the hero fade; and offline play, which had never switched itself on. The old offline test hid that last fault by doing the set-up itself.

## Not checked
Real iPhone or iPad (speed, heat, battery, sound, thumb comfort, sharpness) · Safari's own engine · an iOS app package · screen readers · children's enjoyment and understanding · teacher review.

## How to try it on a real iPhone and iPad
You need the game at a web address the device can open: the private preview page, or your own computer on the same Wi-Fi (see `README.md`).
1. Turn the device sideways. Play one mission without reading any instructions.
2. Hold the stick with one thumb and use Jump, Choose, Hint and Pause with the other.
3. During play: lock the screen, turn the device upright and back, take a call or switch app. The game should be paused and in the same place.
4. Play three missions in a row. Note any stutter, heat or battery drop. Repeat one in Low Power Mode.
5. Offline play cannot be tried on the private preview page or over Wi-Fi: it needs the game on its own https website. Leave this for later.
6. Note the device model, iOS version and the step where anything went wrong.

## Family playtest (about 15 minutes, a parent present)
Write no names or personal details. Say only: "This is a new game. Show me how you would play it."
- Did they start without help? How long until the first puzzle?
- **Watch the first moving platforms.** The critical reviewer thinks this is where children are most likely to stop.
- After an answer, ask: "How did you know?" After a mistake: "What did the game tell you?"
- Could they read the numbers and reach the buttons comfortably?
- At the end, say nothing and see whether they choose to play again.
