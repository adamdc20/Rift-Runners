# Delivery and multi-agent improvement

## Roles
Main Claude Code session = product lead / accountable integrator. Project specialists:
- game-designer: mechanics, flow and replay.
- visual-designer: original art direction, mobile screen hierarchy, actual screenshot comparison.
- education-reviewer: curriculum subset and independent maths review.
- developer: implementation and tests in bounded tasks.
- mobile-qa: independent runtime evidence and touch/usability/performance.
- child-safety-reviewer: privacy, age appropriateness, network/assets.
- critical-reviewer: independently challenge readiness/technical debt and quality claims.
- ios-architecture-reviewer: platform decisions and distribution roadmap.
Do not launch all roles just to increase agent count. Parallelise independent read-only reviews; sequence edits or use isolated worktrees and integrate carefully. Reviewers should never certify their own code. If agent tool unavailable, record failure and clearly label lead-only review.

## Phases
0. Inspect repo. Create architecture decision record (ADR) including future iOS viability, asset pipeline, renderer/maths separation, dependency/licence and performance trade-offs. Use native-export engine only if justified; avoid blind packaging commitment.
1. Greybox vertical slice: movement, follow camera, safe checkpoint, correct/incorrect path, one deterministic question, completion. Demonstrate play on mobile-sized browser; identify risks.
2. Complete core: three maths mechanics + Guardian, five encounters, question bank, adaptation, rewards, wardrobe, local parent controls, pause/resume and progression tests.
3. Art/polish: cohesive original geometry/character/robot, environment lighting, motion, HUD and menu hierarchy; compare screenshots to design and profile. Keep runtime assets simple and self-contained.
4. Bounded review loop: collect independent reports, triage P0/P1 first, fix, retest, capture fresh evidence. Default maximum 3 full review/fix cycles per run and no paid services. An iteration is one review+fix+retest pass, not one small commit. Stop at budget/time cap, permission or tooling blocker, unresolved critical safety issue, need to expand scope, or owner approval decision. Never run indefinitely because a model says not good enough.
5. Deliver internal preview (no public deployment without owner approval), commands, test report, screenshots, outstanding gaps and simple real-device testing instructions. Owner family test followed by revised backlog. Public release separate gate.

## Records to create in repository
- ADR.md (decision, alternatives, constraints, date, owner).
- BACKLOG.md (severity, acceptance criteria, owner, status, evidence path).
- DECISIONS.md (notable assumptions, changes, approval needs).
- ASSET_REGISTER.md (provenance, permission, source, licence, attribution).
- QA_REPORT.md (revision, test evidence, score, gate results, missing checks).
- evidence/<revision>/ (actual screenshots, redacted test logs). No child data.
Main session updates records, runs integration tests, commits coherent checkpoints. If isolated workers edit same files, do not overwrite changes; resolve with tests. No destructive resets or push/merge without required permission and no deploy without approval.

## Owner touchpoints
Only ask owner to decide material design/architecture changes, costs/permissions, private preview sharing/deployment, physical-device playtest, public release. Routine fixes and approved-scope implementation should run autonomously. Present concise milestones and clear evidence, not walls of agent chat. Owner remains release decision-maker.
