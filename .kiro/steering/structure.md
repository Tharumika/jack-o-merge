# Structure

```
src/engine/     pure rules: items.ts, merge.ts, score.ts, gameOver.ts, rng.ts
src/physics/    Matter.js world, jar walls, spawning, collision to merge events
src/render/     Canvas drawing: procedural item art, graveyard scene, effects, renderer
src/audio/      Web Audio synth (voices.ts building blocks, synth.ts soundscape)
src/ui/         HUD, merge guide, settings (Light mode, sound), sleep screen, dialogs, input, motion helpers
src/icons/      vendored Lucide and game-icons.net path data, icon() helper, LICENSES.md
src/styles/     tokens.css, base styles, boot.css (loading skeleton); all linked from index.html
tests/          unit and property tests
.kiro/          specs, steering, hooks, settings (COMMITTED, never gitignored)
```
