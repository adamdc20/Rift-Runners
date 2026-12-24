# Independent quality rubric and acceptance

## Hard gates (each PASS / FAIL / NOT VERIFIED, with evidence)
1. All supported question templates correct, unambiguous, mapped and tested; explanations correct.
2. Playable full core loop, safe retry/checkpoints, pause/results/exit, progress/rewards idempotent; no blocker or critical crash.
3. Privacy/safety: no unexpected external network requests, data collection, inappropriate content, dark patterns or unapproved assets; local reset works.
4. Mobile controls: input after resize, safe area, touch multi-pointer, touch cancellation, background/foreground, orientation, no scroll interference, no keyboard-only action; actual iPhone and iPad validation pending until tested.
5. Accessibility baseline: readable numbers, stable prompt, non-colour-only signals, reduced-motion/assist, untimed maths, functional navigation choices.
6. Human family playtest (fun, understandable controls, educational feedback) and owner approval before public release.
No mock screenshot, reviewer opinion or passing desktop build can satisfy missing physical device testing. Internal prototype may be delivered with gates NOT VERIFIED clearly identified, but not labelled release-ready.

## Scored dimensions
Use 0–5 per dimension: 0 absent/broken, 1 barely usable, 2 significant issues, 3 functional baseline, 4 polished with minor issues, 5 excellent evidenced. Weighted score /100 = sum(weight * score / 5). No scores for unverified criteria; report coverage separately. Do not treat internal scores as measurement of child learning. Proposed internal aspiration 85/100 (all scored dimensions evidenced); hard gates override. Do not game score.
| Dimension | Weight | Evidence |
|---|---:|---|
| Gameplay / enjoyment | 25 | complete route, balanced action/maths, variety, first-time orientation; actual child replay needed |
| Visual design | 20 | actual gameplay and screen screenshots at mobile ratios; distinguishable original identity, hierarchy, coherence |
| Learning | 20 | template tests, age-appropriate distractors, feedback, spaced revisit, adaptive logic |
| Mobile usability | 15 | screenshots, pointer tests, touch sessions, device QA |
| Performance/reliability | 10 | measured FPS/frame time on specified device/build/quality; errors, repeat runs |
| Progression/replay | 10 | replay changes questions, fair fixed unlocks and saved state |

## Test plan
- Unit/property: math, adaptation transitions, progress serialization/migration/reset, XP awarding once, route state, save recovery, input event state.
- Integration: correct/incorrect/hinted branch, robot shortcut, bridge valid arrangements, failure respawn, restart, completion, explicit replay, wardrobe unlock and equip.
- Automated browser (e.g. Playwright if available): desktop, emulated phone/tablet landscape & portrait/resize; use genuine interactions with reliable selectors, plus console errors, screenshot each core screen, capture network requests; multiple touch events if possible. Automated test tunnel may exist only in test mode, not production. WebKit emulation is not physical iOS. Record commands and actual counts.
- Manual play: navigate whole game rather than just test buttons; inspect camera clipping, collision, jumps, safe recovery, clear maths, motion discomfort, interruptions.
- Real device: agreed iPhone and iPad Safari; switch portrait/landscape, background/resume, airplane mode after cache when supported, slow/older hardware, measure FPS/frame time over 60s on real device. Provisional aim stable >=30 FPS on target. Test packaged WKWebView separately when available; do not claim performance without device evidence.
- Family pilot: with parent supervision and no identifying data in the repo, observe if player can start unaided after brief intro, explain what answer unlocked, recover from wrong answer, comfortably play and choose whether to replay. Record aggregate notes only.

## Report contract per reviewer
Revision/commit; scope; environment and tools; commands run with pass/fail/counts; screenshots or evidence paths; hard-gate results; dimension score(s) or NOT VERIFIED; findings as severity P0/P1/P2/P3, reproduction, expected/actual, suggested fix; unresolved gaps. Return to lead, who maintains evidence log, fixes and reruns. No unsupported PASS.
