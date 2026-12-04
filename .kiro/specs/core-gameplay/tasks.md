# Implementation Plan

Tasks marked `*` are optional. Property tests for `src/engine/` are required. Finish each task with `npm test` and `npm run build` passing, then commit.

- [x] 1. Engine: items and seeded RNG
  - [x] 1.1 Implement `src/engine/items.ts`
    - `Level` type, `MAX_LEVEL`, `ITEMS` table (names and radii from design.md), `radiusFor`, `nameFor`, `nextLevel`, `isLevel`
    - _Requirements: 1.6, 4.7_
  - [x] 1.2 Implement `src/engine/rng.ts`
    - mulberry32 `createRng`, `SPAWN_WEIGHTS` 4:3:2:1, `rollSpawnLevel`, strict `parseSeed`, `randomSeed`
    - _Requirements: 3.1, 3.3, 3.4_
  - [x] 1.3 Write property tests for the RNG
    - **Property 7: Spawn levels stay in range and all appear**
    - **Property 8: Determinism**
    - **Property 10: Seed parsing**
    - **Validates: Requirements 3.1, 3.3, 3.4**

- [x] 2. Engine: merge rules and contact timing
  - [x] 2.1 Implement `src/engine/merge.ts`
    - `mergePoints`, `mergePair`, `ContactTracker` (`begin`, `end`, `forget`, `ready`), `planMerges`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_
  - [x] 2.2 Write property tests for merging
    - **Property 1: A merge yields exactly one next-level item at the midpoint**
    - **Property 2: Level 8 never becomes level 9**
    - **Property 3: Planned merges are valid and disjoint**
    - **Property 4: Contact timing**
    - **Validates: Requirements 4.1 to 4.7**

- [x] 3. Engine: score and game over
  - [x] 3.1 Implement `src/engine/score.ts`
    - `startRun`, `addPoints` (positive safe integers only), `loadBest`, `saveBest`, `BEST_KEY`, `KeyValueStore`
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6_
  - [x] 3.2 Write property tests for scoring
    - **Property 5: Score never decreases**
    - **Property 6: Best score loading is safe**
    - **Validates: Requirements 5.3, 5.4, 5.6**
  - [x] 3.3 Implement `src/engine/gameOver.ts`
    - `DOOM_HOLD_MS`, `isAboveDoom`, per-item `updateDoom`
    - _Requirements: 6.2, 6.3, 6.4_
  - [x] 3.4 Write property test for game over timing
    - **Property 9: Game over timing**
    - **Validates: Requirements 6.2, 6.3**

- [x] 4. Checkpoint: engine complete
  - All property tests pass, `npm run build` passes. Commit `feat(engine): merge, score, game over with property tests`. Ask the user if anything is unclear.

- [x] 5. Physics jar, game loop, and dropper
  - [x] 5.1 Create `src/physics/jar.ts` and `src/physics/world.ts`
    - Layout constants, Matter.js engine, walls extending above the rim, `addItem`, `removeItem`, `clear`, `step`, `snapshot`, same-level `setContactHandler`; delete `src/physics/index.ts`
    - _Requirements: 1.1, 1.2, 1.3, 1.6_
  - [x] 5.2 Create `src/game.ts`
    - State machine (Title, Playing, Over), fixed 1000/60 ms steps, 100 ms frame clamp, Game_Time, current and next item, 500 ms release cooldown
    - _Requirements: 1.4, 1.5, 2.1, 2.5, 2.6_
  - [x] 5.3 Create `src/ui/input.ts`
    - Pointer follow and release, held arrow keys at 480 units/s, Space to drop with `preventDefault`, skip keys on buttons and dialogs, screen-to-logical conversion
    - _Requirements: 2.2, 2.3, 2.4, 2.7, 8.6_
  - [x] 5.4 Create a first `src/render/renderer.ts`
    - Fit canvas at 2:3 with DPR capped at 2; draw jar, doom line, dropper guide, and items as token-colored circles labeled with their level (temporary); delete `src/render/index.ts`
    - _Requirements: 1.1, 6.1, 9.4_
  - [ ]* 5.5 Unit tests for dropper clamping and coordinate conversion
    - _Requirements: 2.1, 2.2_

- [x] 6. Wire merging and game over into the loop
  - [x] 6.1 Forward physics contacts to `ContactTracker`; each step run `planMerges`, apply results to physics and score, and call `forget` for removed ids
    - _Requirements: 4.1, 4.3, 4.4, 4.5_
  - [x] 6.2 Each step compute ids above the doom line, run `updateDoom`, and end the Run when `over` is true
    - _Requirements: 6.2, 6.3, 6.5_
  - [x]* 6.3 Unit test for one game step with a fake physics world
    - _Requirements: 4.1, 6.2_

- [x] 7. Checkpoint: playable with placeholder circles
  - Play a full run in the browser with mouse and keyboard. Commit `feat: physics jar and dropper`.

- [x] 8. Procedural item art
  - [x] 8.1 Create `src/render/palette.ts`: read tokens from CSS variables once; `mix()` for derived colors; no hex literals
    - _Requirements: 10.3_
  - [x] 8.2 Create `src/render/itemArt.ts`: one draw function per level with distinct shapes; `createSpriteCache` per DPR
    - _Requirements: 8.7, 9.2, 10.3_
  - [x] 8.3 Switch the renderer to rotated sprites; doom line warning pulse at 1 Hz
    - _Requirements: 6.4, 7.6, 9.2_
  - Commit `feat: procedural item art`.

- [x] 9. HUD, start screen, best score, and game over dialog
  - [x] 9.1 Create `src/ui/hud.ts`: score and best with tabular numerals; Next_Item preview canvas plus name text
    - _Requirements: 3.2, 5.1, 5.4_
  - [x] 9.2 Create `src/ui/startScreen.ts`: title, tagline, controls hint, Start button
    - _Requirements: 8.1, 8.2, 8.4_
  - [x] 9.3 Create `src/ui/gameOverDialog.ts`: `<dialog>` with final and best score, focused Restart, polite live region
    - _Requirements: 6.5, 6.6, 8.5_
  - [x] 9.4 Load best score at startup; save on game over, `pagehide`, and `visibilitychange`; delete `src/ui/index.ts`
    - _Requirements: 5.5, 5.6_

- [x] 10. Audio and effects
  - [x] 10.1 Create `src/audio/synth.ts`: unlock on first gesture; drop, merge (pitch rises by level), vanish, and game over sounds; no-op fallback; delete `src/audio/index.ts`
    - _Requirements: 7.7, 10.3_
  - [x] 10.2 Create `src/render/particles.ts`: merge burst (pool capped at 200), merge pop, shake on level 7 and 8 merges, fog drift
    - _Requirements: 9.3, 7.6_

- [x] 11. Plain mode, mute, and reduced motion
  - [x] 11.1 Create `src/ui/settings.ts`: Plain mode and Mute buttons with `aria-pressed`, saved under `jack-o-merge:settings` with safe parsing; live `matchMedia` for reduced motion
    - _Requirements: 7.1, 7.3, 8.4_
  - [x] 11.2 Apply settings to renderer, particles, and synth only; confirm nothing in `src/engine/` or `src/physics/` imports settings
    - _Requirements: 7.2, 7.4, 7.5_
  - Commit `feat: audio, plain mode, reduced motion`.

- [ ] 12. Accessibility and responsive pass
  - Full run with keyboard only and with touch only; focus rings on every control; 44 px targets; no horizontal scroll from 320 to 1920 px
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.6, 8.8_

- [ ] 13. Performance and polish
  - [ ] 13.1 Add the dev-only `?stress=60` flag and measure frame time with 60 items
    - _Requirements: 9.1_
  - [ ] 13.2 Confirm no runtime network requests in the browser Network panel
    - _Requirements: 10.1, 10.2_
  - [ ] 13.3 Update README: controls, Plain mode, supported browsers, credits (Matter.js MIT, Inter OFL, Pirata One OFL, fast-check MIT)

- [ ] 14. Final checkpoint
  - `npm test` and `npm run build` pass, the live build works on desktop and phone. Ask the user to review before submission.
