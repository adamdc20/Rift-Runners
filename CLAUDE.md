# Rift Runners — project instructions

## Product owner priorities
- Original 3D educational adventure game, ages 8–11 / English Years 3–6. Adventure fantasy art, balanced action and maths, environment and nonviolent robot encounters. One polished Sky Ruins arena first, not an expansive demo.
- Mobile landscape (iPhone/iPad Safari), desktop fallback; preserve realistic future iOS packaging and offline potential. No runtime LLM, accounts, chat, advertising, tracking, purchases, public leaderboard, weapons or external links in child flow.
- Read docs/GAME_DESIGN.md, VISUAL_GUIDE.md, EDUCATION_AND_SAFETY.md, QUALITY_AND_TESTING.md, DEVELOPMENT_WORKFLOW.md and IOS_ROADMAP.md before changing scope. Design references are concepts only.
- Never reproduce specific proprietary game assets, music, characters, branding, maps or UI. Only create original or appropriately licensed assets; track provenance, file, source/creator, licence, modification and attribution in ASSET_REGISTER.md. No original music generated directly through code; only use authorised assets; audio optional.
- Use plain British English in owner reports and child-facing content. Be truthful about what has/has not been run or verified.

## Engineering principles
- Separate game simulation/renderer, input, educational question engine, local persistence, reward logic and platform adapter. Prefer established packages with documented licences, pinned lockfile and justifiable size. No credentials or tracking.
- Maths templates deterministic and exhaustively/property tested across supported ranges. Exact answer equivalence, unique options, no hidden assumptions; safe fallback on invalid item.
- Controls must support multi-touch, pointer cancel, loss of focus, resize, safe area and orientation changes. Camera/obstacle assist independent of maths level. No timer pressure in maths and no reward penalty for accessibility.
- Keep local anonymised skill/progress records minimal; no names, birthdates, location or outbound telemetry. Provide reset and local-only settings; prevent duplicate awards and corrupted storage crashes.
- No default external CDNs for game assets; release build should be self-contained after install/load where feasible. Evaluate device constraints, not just desktop FPS.
- Test the application using real rendered browser interactions. A screenshot is evidence of layout, not proof of gameplay or real-device performance.

## Workflow
Main session is accountable lead. Use specialist agents for independent review; never let the author self-certify gates. Limit autonomous improvement to three re-review cycles per run; owner can extend. Keep one backlog, prioritise P0 safety/correctness then P1 completion/mobile, P2 learning/visual polish and P3 nice-to-have. Run tests before and after changes; retain evidence, commits and decision log. Do not expand scope, purchase, deploy publicly, submit to stores or disable permission protections. Ask only for meaningful decisions or blockers. See docs/DEVELOPMENT_WORKFLOW.md.
