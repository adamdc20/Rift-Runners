# ADR 001 — Game engine and the path to iOS
Date: 24 December 2026 · Owner: product/technical lead (Claude Code session) · Status: accepted for the MVP; must be re-tested on a real iPhone before more worlds are built

## The question
Which technology lets us build one polished 3D arena that runs in iPhone/iPad Safari now, and can become an App Store app later without starting again?

## Options compared
Scores are the lead's judgement (1 poor – 5 strong), not measurements.

| | Three.js 0.188 | Babylon.js 9.40 | Godot 4 (native export) |
|---|---|---|---|
| Runs in iPhone Safari today | 5 | 5 | 2 – large WebAssembly download, historically weakest on iOS Safari |
| Download size | 5 – unused parts are left out | 3 – bigger core | 1 – engine is tens of MB |
| Built-in game features | 2 – drawing only; we write movement, input, UI | 4 – physics, camera, GUI included | 5 |
| Control of mobile speed | 5 – small and transparent | 4 | 4 native / 2 web |
| Automated testing here | 5 | 5 | 2 |
| iOS app route | 3 – inside a web view (Capacitor) | 3 – same | 5 – true native |
| Licence | MIT | Apache-2.0 | MIT |

## Decision
**Three.js + TypeScript + Vite**, with our own small movement code and ordinary HTML for menus and maths text.

Why, in plain English:
- We need one short platforming route, not a physics playground. A few hundred lines of purpose-written movement gives better "feel" and is easier to test than a general physics engine.
- The whole game is a 290 KB compressed download (measured), and the web version works with no internet after the first visit (tested in Chromium; not yet on an iPhone).
- Maths text in HTML stays sharp, scales, and can be read by assistive technology. Text inside a 3D engine's own GUI usually cannot.
- Babylon.js would also work. Its extra features are mostly ones we would not use.
- Godot is the best *native* option, but its web export is a poor fit for "try it in Safari this week".

## How we avoid being trapped
| Part | Folder | Depends on Three.js? |
|---|---|---|
| Maths questions | `src/maths` | No |
| Progress, XP, adaptation | `src/progress` | No |
| Movement, level, puzzles | `src/sim` | No |
| Phone/browser services | `src/platform` | No – the only place that touches storage and app lifecycle |
| Drawing | `src/render` | **Yes – the only folder that does** |
| Menus and maths panels | `src/ui` | No |

If the iPhone web view proves too slow, `render`, `ui`, `input` and `platform` are rebuilt. A Godot move would also need maths, rules and progress translated from TypeScript, using today's tests as the specification. So "without starting again" is a **belief until a real iPhone trial**, not a fact.

## iOS path
1. Now: Safari on a real iPhone and iPad.
2. Before any second world: a Capacitor trial app (needs a Mac with Xcode and the owner's approval), checking frame rate, memory, background/resume, rotation, offline and whether saved progress survives.
3. Go/no-go: hold at least 30 frames per second for 60 seconds on the agreed oldest device (**the owner still needs to name it**). If not, first reduce quality, then reconsider native export.

## Known constraints
- Apple may reject apps that are merely a repackaged website (guideline 4.2). This is a self-contained game, but acceptance is **not guaranteed**.
- iOS can evict web storage. Inside the app, `src/platform` should switch to native storage.
- iOS can discard the graphics context in the background. The game must survive this.
- No paid services, no live AI, no analytics, no remote files.

## Dependencies shipped to players
three (MIT), Barlow and Barlow Condensed fonts (SIL OFL 1.1). Everything else is build or test tooling only.
