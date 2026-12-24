# Rift Runners
A 3D educational adventure for ages 8–11: run, jump and glide through the Sky Ruins, and use maths to rebuild paths, help the Rift Guardian and mend bridges. **Status: internal prototype, not release-ready.** See `QA_REPORT.md` for what has and has not been checked.

## Run it
Needs Node.js 22 or newer.
```
npm ci
npm run dev        # play while developing
npm run build && npm run preview   # the release version
npm run build:single               # one file: dist-single/rift-runners.html
```
To play on an iPhone or iPad on the same Wi-Fi, run the second line and open the "Network" address it prints in Safari. Offline play needs an https address, so it will not work that way.
Controls: left thumb runs, right button jumps (hold to glide), and the orange button chooses. On a computer: W A S D or arrows, Space, E to choose, H for a hint, Esc to pause.

## Check it
```
npm run typecheck && npm test      # rules and maths
npm run build && npm run check:release
npm run test:e2e                   # real browser play; takes several minutes
```
## Records
`ADR.md` technology choice · `DECISIONS.md` · `BACKLOG.md` · `ASSET_REGISTER.md` · `QA_REPORT.md` · `evidence/`

---
# Original starter pack
Version 0.2 | 24 December 2026

This is the product owner's handover, not a working game. It contains original screen references, design requirements, review criteria and reusable Claude Code project agents.

## Start here
1. Create a NEW empty repository called e.g. rift-runners (private for now). Extract this archive's contents into the repository root so CLAUDE.md and .claude/agents/ are at root, not in a nested folder. Preserve hidden .claude files. The owner may do this locally or through an available GitHub workflow. Do not copy into a different game repository.
2. Commit this starter pack as an initial baseline. If using a mobile/cloud workflow, use the available repository creation/import method and verify the files actually exist in the repository before continuing.
3. Open that repository in Claude Code. Paste START_HERE.md, or direct Claude to read it and execute it. Reopen the session if project agent discovery requires it. Keep normal permissions; do not disable protection to enable automation.
4. Ask for implementation and review reports in pull requests or commits. Do not publish, deploy publicly, buy services or submit to Apple without owner approval.

## Files
- CLAUDE.md: persistent project rules.
- START_HERE.md: first-session copy/paste prompt.
- docs/GAME_DESIGN.md: product concept, core loop, learning and safety.
- docs/VISUAL_GUIDE.md: coherent screen/asset guidance, priorities, mock-up interpretation.
- docs/EDUCATION_AND_SAFETY.md: content contract, adaptation, child safety, data/privacy checks.
- docs/QUALITY_AND_TESTING.md: review rubric, hard gates and evidence.
- docs/DEVELOPMENT_WORKFLOW.md: phases, delegation, iteration limits and handover.
- docs/IOS_ROADMAP.md: architecture comparison, TestFlight and App Store gates.
- .claude/agents/: project-specific specialists; main Claude session is product/technical lead.
- design/: image references (not gameplay renders or shipped assets).

## Important
The approved direction is 3D third-person adventure fantasy, balanced maths and action, environmental obstacles plus friendly non-violent robot challenges, one ambitious polished arena, adaptive Years 3–6, mobile first, future App Store. Safety, maths correctness, actual mobile usability and informed owner approval come before polish scores. No live AI interactions for children. No monetisation, network accounts, tracking, multiplayer or public release in the first build.
