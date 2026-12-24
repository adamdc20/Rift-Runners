# Future Apple App Store distribution
Planning notes, not legal advice; verify current rules and SDK requirements at submission.

## Architecture decision
Compare TypeScript browser 3D (Babylon.js or Three.js) + later Capacitor packaging against a game engine with native iOS export (e.g. Godot, if tooling and mobile/browser support fit). In ADR, score developer simplicity, actual mobile graphics/input performance, asset workflow/licences, offline bundle, storage migration, accessibility, CI/build, platform lock-in and likely rebuild effort. Start with the best fit for browser MVP. A local Capacitor iOS package uses a WKWebView; it is a possible path, not native performance or approval guarantee. Run an early iOS spike after vertical slice if Mac/Xcode/signing/device available; otherwise explicitly schedule it before scaling content.
Keep math engine, progression/save schema and assets decoupled from renderer and OS. Use platform adapters for storage, lifecycle, safe areas and future native integrations. Bundle assets locally; test offline/initial load, low-memory and interruption handling. No push notifications/purchases/analytics added merely to appear native.

## Milestones
1. Browser private MVP and real-device Safari testing.
2. Validate self-contained iOS package and quality on iPhone/iPad, including background/resume and orientation, offline, loading, memory, FPS, storage policy. If fails, revise renderer or choose native export before content expansion.
3. Prepare owner-controlled Apple Developer enrolment/signing/Xcode or approved build infrastructure, App Store Connect record and bundle ID. Do not create account/pay/upload until approved.
4. TestFlight beta with permitted testers and required metadata/review. External testing may need beta review; keep accounts/privacy child-safe. Collect parent-mediated feedback, not personal children data.
5. Pre-submission: current SDK/toolchain, age rating + decide Kids Category age band (8–11 spans Apple's 6–8 and 9–11 bands; don't assume one), content rights, asset register, app privacy disclosures/policy, appropriate regional child privacy and safety/legal assessment, actual platform testing, accessibility evaluation, legitimate parental gates where applicable, review notes and support URL, original app icon, actual implemented screenshots. Do not claim approval or complete legal compliance based on automated review.
6. Owner approves submission; resolve review issues; monitor crashes and updates without disallowed tracking. No launch solely because developer agent declared done.

## Key references (checked 24 Dec 2026; re-check before launch)
- Apple review guidelines, including Kids Category 1.3, privacy 5.1.4, completeness 2.1, copycats 4.1 and minimum functionality 4.2: https://developer.apple.com/app-store/review/guidelines/
- Apple child-appropriate app design and age bands: https://developer.apple.com/kids/
- TestFlight: https://developer.apple.com/testflight/
- Capacitor iOS runtime: https://capacitorjs.com/docs/ios
Apple expects app-like, useful or entertaining functionality beyond a repackaged site. A standalone genuine game may be viable, but review is not guaranteed. Kids Category restricts outbound links and purchases (parental gates as applicable) and generally disallows third-party advertising/analytics; our initial design avoids both. No unnecessary data collection or linking; obtain qualified review if public distribution.
