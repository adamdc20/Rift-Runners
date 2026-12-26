# Backlog
One list. P0 safety or correctness · P1 stops play or mobile use · P2 learning and visual polish · P3 nice to have.

## Waiting for the owner
| # | Item | Why it needs you |
|---|---|---|
| O1 | Try the game on a real iPhone and iPad | Speed, heat, sound, thumb comfort and safe areas cannot be checked here |
| O2 | Watch one or two children play | Only children can show whether it is fun and clear |
| O3 | Name the oldest iPhone and iPad to support | Sets the speed target |
| O4 | Teacher check of the maths wording and year groups | Automatic checks prove answers, not teaching quality |
| O5 | Keep or remove the synthesised sound effects | Decision 9 |
| O6 | Give crystals a purpose, and add rewards beyond level 5 | A reviewer says goals run out after about four missions. This adds scope |
| O7 | iOS trial app (Capacitor) before a second world | Needs a Mac, Xcode and approval |

## Redesign: left for after the owner's review
| Pri | Item | Found by |
|---|---|---|
| P2 | About 170 draw calls against an aim of 100; try on a real iPhone first | Lead, Mobile QA |
| P3 | Sum moves once from the strip to the arch on arrival, and leaves a blank board while in the strip | Game designer |
| P3 | Choose still covers part of the right-hand platform; the stick can overlap the left answer on the smallest phones | Visual, Mobile QA |
| P3 | Landing crouch is hard to see from behind; knees look segmented | Visual |
| P3 | Paving is large and plain; some spires end in a visible edge | Visual |
| P3 | Large cards at the robot gate and bridge; giant portal competes with the real exit near the end | Visual |
| P3 | A thumb held down while a dialog opens and closes must be lifted and pressed again to steer (same in the earlier version) | Lead |
| P3 | Hint text scrolls on very short phones; Settings needs a small scroll on phones | Mobile QA, Visual |

## Open
| Pri | Item | Done when | Source |
|---|---|---|---|
| P1 | Measure speed on a real iPhone and iPad | 60 seconds of play stays at 30 frames a second or better on the agreed oldest device | Critic, iOS. Blocked by O1 and O3 |
| P2 | Independent check of the fixes made after round 3 | A reviewer confirms XP, easing, sign fading and offline play | Lead |
| P2 | Show bridge pieces in the world while choosing, with a smaller panel | The gap and pieces are visible together on an 844×390 screen | Game designer |
| P2 | Measure the see-through scenery effect on a real device | Frame time compared with it on and off | iOS adviser |
| P2 | Fewer draw calls (95–164 now, aim 100 or fewer) | Busiest view is 100 or fewer | Lead |
| P3 | Worked examples fit notched phones without scrolling | No scrolling at 844×340 | Mobile QA |
| P3 | Two bridge pieces pressed at the same instant both count | Both are added | Mobile QA |
| P3 | Long topic names fit on the results screen | No cut-off names at 667×375 | Mobile QA |
| P3 | Richer paving and plants; separate accessory for each outfit | Visual reviewer scores 16 or more | Visual designer |
| P3 | Fill the empty bands on the tablet mission screen | No empty bands at 1180×820 | Visual designer |
| P3 | Native storage for the iOS package | Progress survives iOS clearing web data | iOS adviser |

## Done in rounds 2 and 3
Evidence: `QA_REPORT.md` and `evidence/bce519d/`.

| Pri | Item | Found by |
|---|---|---|
| P1 | Offline play never switched itself on | Lead, after the critic asked for an https test |
| P1 | Full-mission tests could pass with wrong answers on the signs | Critic |
| P1 | Barrier beside gateways looked like a fault | Visual |
| P2 | Double tap on "Try a new one" answered the next question | Mobile QA |
| P2 | Accepting help removed the safe route and the gentler question | Game designer |
| P2 | Guessing earned almost as much XP as working it out | Critic |
| P2 | A child who needed a worked example got another question just as hard | Critic |
| P2 | Question card covered the Guardian, answers or bridge length on phones | Visual, Game designer |
| P2 | A sign could hide the hero | Visual |

## Done in round 1
| Pri | Item | Found by |
|---|---|---|
| P1 | Choose, Hint and Pause ignored a second finger while a thumb was steering | Mobile QA |
| P1 | Guardian puzzle could be skipped by gliding round the wall, and saved a false "coached" result | Game designer |
| P1 | Fading tiles were almost impossible with normal reaction times | Lead, from the browser test |
| P1 | A child who kept needing help never got easier questions | Education |
| P1 | Guardian hidden behind its own puzzle | Visual, Game designer |
| P1 | Controls and scenery could cover answers; fractions unreadable on phones | Visual, Mobile QA |
| P1 | No help offered after repeated falls | Game designer |
| P2 | Deleted or newer progress could be overwritten by a second tab | Safety, iOS |
| P2 | "Confident" could be shown without enough evidence; some feedback named the wrong mistake | Education |
| P2 | Dialog and results buttons cut off on short screens; double tap changed settings | Mobile QA |
| P2 | Leaving during a bridge test did not pause | Mobile QA |
| P2 | Low Power Mode lowered picture quality; menus kept drawing at full rate | iOS |
| P2 | Plain paving, trees and islands; weak ending | Visual, Game designer |
