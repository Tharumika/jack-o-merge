# Structure

```
src/engine/     pure rules: items.ts, merge.ts, score.ts, gameOver.ts, rng.ts
src/physics/    Matter.js world, jar walls, spawning, collision to merge events
src/render/     Canvas drawing: procedural item art, graveyard scene, effects, renderer
src/audio/      Web Audio synth (voices.ts building blocks, synth.ts soundscape)
src/ui/         HUD, merge guide, settings (Plain mode, mute), dialogs, input, motion helpers
src/icons/      vendored Lucide and game-icons.net path data, icon() helper, LICENSES.md
src/styles/     tokens.css and base styles
tests/          unit and property tests
.kiro/          specs, steering, hooks, settings (COMMITTED, never gitignored)
```
