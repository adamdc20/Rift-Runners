# Visual design & screen acceptance
Version 0.2 | Concept references are inspirational, not final production artwork.

## Art direction
Original explorer with distinct compact energy backpack and teal/mustard jacket. Sky Ruins: sandstone platforms, gardens, teal energy, amber crystals, soft sky, violet Rift accents. Use chunky, readable geometry, low-poly meshes and optimised materials, not a high-detail cinematic scene. No recognisable franchise asset, logo, character or interface. Bold geometric titles, highly legible maths, licensed fonts. Palette: #77C7F2 sky, #E6CE9C sandstone, #173044 ink, #23C7B1 teal, #F6B749 amber, #8D72DA violet, #F8F9FC off-white. Use shapes/icons plus colour, adequate contrast, subtle motion and reduced motion setting.

### Redesign, December 2026 (awaiting owner approval)
Aim: a confident, stylish adventure an 11-year-old would choose, still clear to an 8-year-old. This replaces the paragraph above where they differ.
- **Explorer:** athletic, about six heads tall, scarf, visor, rift pack and glider blades. Big clear poses for run, take-off, fall and landing.
- **World:** low sun from the left, blue shade, deep sky, giant ruins either side and the Rift Gate ahead at all times.
- **Colour code:** teal edge = safe to land; amber edge = moving; slate lane = the way forward; amber button = main action.
- **Interface:** flat ink panels with two cut corners, Barlow Condensed headings, no rims or gradients. Targets 44 px or more.
- **Maths:** on slabs of the same stone as the ruins. Answers share one size, shape and colour until chosen.

## Screen specs
| Screen | Required hierarchy/actions | Acceptance |
|---|---|---|
| Home | Logo, explorer, primary Play, wardrobe, settings/parent area | Play reaches arena selection; no decorative dead controls; readable phone landscape |
| Arena selection | Sky Ruins prominent, mission objectives, year/difficulty controls, start, back | Year selection persists locally; only real playable arena enabled; planned arenas explicitly coming later or omit |
| Gameplay | Camera behind explorer, top progress and crystals, pause, thumbstick left/jump right, contextual interaction | Maths labels large at actual phone size; world objects visibly linked to question; safe approach; pause/exit; no UI covers route or device cutouts |
| Challenge feedback | Clear correct/incorrect, reason and retry, hints/maths scaffolding where useful | Never shame, never lose earned progress, no timer, no guessing exploit |
| Results | Complete, first-try correct of attempted, skills to practise, XP/unlock, play again, exit | Correct metrics match session; no fake scores; no automatic next mission; clear exit |
| Wardrobe | 3D explorer preview, 2–3 recolours, selected state, unlock threshold, equip/back | No random unlocks, paid currency or purchases; selected variant persists |
| Parent settings | Skill practice, adjustments, accessibility, reset progress | Clear local-only data explanation and confirm destructive reset; no external links in child flow |

## Robot direction
Rift Guardian is a friendly autonomous maintenance mechanism: round original casing, softly glowing teal indicator, movable base, no weapon, no intimidating mimicry of a known robot. It can wait, request a mathematical energy correction, then voluntarily move aside. Introduce predictable obstacle movement and safe recovery; no combat or harm. Make its role visually clear and do not require precise aiming.

## Asset strategy
The design/ PNGs are original concept boards, not screenshots of the implemented game. Do not use them as fake gameplay backgrounds. Construct a small coherent library of original geometry/materials; if external assets are genuinely necessary, use explicitly licensed sources and register them. Use one character rig, one robot, reusable platform modules, portal, energy crystals and simple foliage. Adjust fidelity for mobile FPS. Verify every label and button against spec; generated boards may show incidental mismatches, e.g. palette/counts, and mock-up text isn't authoritative.

## Responsive layout
Landscape 16:9 and naturally wider/narrower aspect ratios; safe area insets; minimum comfortable touch target aim ~44 CSS px; use scalable text with stable math UI fallback rather than relying on tiny 3D signs. Preserve large jump/joystick hit areas even when screen aspect changes. Prefer restrained HUD and readable route, not a dense imitation of a shooter. Test phone and tablet screenshots in all core states.

## Specific mock-up corrections before build
- The Guardian image highlights 13 in amber. All answer options MUST have equal emphasis prior to selection; answer position should be randomised and independent of appearance. Only use semantic correctness styling after response.
- The arena board omits a visible year selector. Add it to mission options (or accessible settings flow) and persist the chosen year. Mark unbuilt arenas as future content without interactive dead ends.
- Results board's illustrative values are not fixed rewards; calculate from actual session, include skills to revisit and keep "exit" equally accessible.
- The four original PNGs cover five core screens plus two gameplay variants. Preserve their colour language and clarity while simplifying mesh detail and effects.
