# Education, privacy and safety contract

## Maths
Source: England KS2 mathematics programmes of study https://www.gov.uk/government/publications/national-curriculum-in-england-mathematics-programmes-of-study/national-curriculum-in-england-mathematics-programmes-of-study
Align to specific objectives and explicitly label the MVP as a limited curriculum subset. Years 3–6. Don't invent claims of educational efficacy.
Implement deterministic question templates with: id; year; topic; curriculum objective reference; difficulty; prompt; answer representation; accepted alternatives; wrong-answer distractors and rationale; hint; explanation; validation function; seed.
- Year 3 3/4/8 times tables + division and simple addition/subtraction; early fractions.
- Year 4 tables through 12×12, equivalent fractions, measures and decimal place value.
- Year 5 mental maths, fractions/decimals and percentages, measure.
- Year 6 order of operations, fractions/decimals/percentages, ratio and multi-step reasoning.
Start with a small validated set per year and topic. Do not imply complete KS2 coverage. Review explanations and examples as well as answers. Compare fractions exactly rather than float string matching; no duplicate/equivalent distractors. Bridge puzzles accept all valid arrangements when not explicitly constrained.
Use active retrieval, explanations after errors, worked visual examples and revisiting previous skills over multiple sessions. Static/default year choice independent of ability; adaptive rules below.

## Adaptation v0 (tunable hypothesis)
Record local per-topic independent correct/incorrect, hinted result and attempt count. Do not track child identity or granular behavioural telemetry. After at least 5 recent opportunities at the same skill level, 4–5 first-try independent correct -> raise a step at next encounter; 0–2 -> scaffold/decrease; else maintain. Reset window on change, require repeated evidence in a later session before labelling a skill confidently practised. Hinted success is valuable but not first-try correctness. Don't use speed or motor skill to infer maths ability. Minimum exposure to varied examples; revisit missed topics, avoid repetition loops. Parent may override starting year. No hard educational diagnostic claims. Local test fixtures only, no real children's data in repo.
Correctness tests: each template seeded at boundary values and diverse seeds, unique options, one valid answer (unless explicitly multi-solution), all solutions accepted, denominator nonzero, age-appropriate values/wording, hint and explanation consistent. Invalid items blocked. Tests include wrong path, hint, eventual retry, progression up/down, persistence, reward idempotence.

## Child safety hard gates
- No accounts, personal names, emails, dates of birth, contacts, precise location, camera/microphone, messaging, live AI, external links in child-facing screens, public sharing, external tracking or advertising. No public leaderboard.
- No loot boxes, purchases, paid currency, expiring streaks, manipulative urgency or penalties for stopping. Fixed cosmetic thresholds, no auto-play next session. Free exit anytime.
- Friendly nonviolent robots; no combat, weapons, graphic harm or threatening imagery. Falls safely respawn. Don't shame low performance. Maths untimed. Accessibility assistance independent of learning scores.
- Minimise local progress/state. Confirm reset; explain data deletion. Do not promise data sync or recovery when local storage is cleared.
- Runtime audit: inspect requests and package dependencies to verify no unexpected calls, analytics or permissions; no remote fonts/CDNs/SDKs by default. Audit storage keys and payloads and document data flow. No credentials in repo.
- Public release requires owner approval and appropriate privacy/security/accessibility review. App Store child category/age band and regional child privacy obligations still require expert review. A parental gate is not automatically valid parental consent.
