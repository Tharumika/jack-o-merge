# Structure

```
src/engine/     pure rules: items.ts, merge.ts, score.ts, gameOver.ts, rng.ts
src/physics/    Matter.js world, jar walls, spawning, collision to merge events
src/render/     Canvas drawing, procedural item art, particles
src/audio/      Web Audio synth (pop, merge chimes rising by level)
src/ui/         HUD, buttons, settings (Plain mode, mute), game over dialog
src/styles/     tokens.css and base styles
tests/          unit and property tests
.kiro/          specs, steering, hooks, settings (COMMITTED, never gitignored)
```
