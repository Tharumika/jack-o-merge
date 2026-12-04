# Kiro usage journal: Jack-o-Merge

Notes kept while building, for the Kiroween 2026 write-up. One or two lines per item.

## Surfaces
- Kiro IDE (chat, Autopilot mode) for everything so far.
- _To fill in: CLI / Web / Crew, if used, and how they differed._

## Specs
- One spec, `.kiro/specs/core-gameplay/`: 10 EARS requirements, a design with 10 numbered correctness properties, and a 14-task plan.
- Each property in `design.md` maps to exactly one fast-check test (`tests/engine/*.property.test.ts`), and each task lists the requirement numbers it covers.
- Compared with vibe coding: the spec fixed the numbers up front (radii, 100 ms contact, 2 s doom timer, 500 ms cooldown, scoring), so engine code needed no back-and-forth.

## Steering
- `product.md`, `design-system.md` (Violet Void palette), `tech.md`, `structure.md`.
- `tech.md` rule "engine has no DOM or Matter.js imports" shaped the whole design: all rules are pure functions, so 15 property tests run in under 1 second.
- `design-system.md` rule "never hardcode hex" led to `render/palette.ts` reading CSS variables at runtime.

## Hooks
- _To fill in after creating "Engine tests on save" and "No hardcoded colors" (guide step C7)._

## MCP
- _To fill in after Playwright MCP (guide step C8)._

## Property-based tests
- 10 properties, all in `src/engine/`: merge to next level at midpoint, no level 9, disjoint merges per step, contact timer model, score never decreases, safe best-score loading, spawn range and coverage, determinism, game over timing, seed parsing.
- **A property that catches a bug a unit test would likely miss:** I swapped the per-item doom timer for one shared "any item above the line" timer. Property 9 failed immediately. Shrunk counterexample: `[5]` (five items, each above the line for 600 ms in turn, ended the game, though no single item stayed 2 s). The model-based P9 test also failed with a 6-sample trace. A typical unit test (one item sits above the line for 2 s) passes with both versions.

## Custom agents / powers
- _To fill in (guide step C10: "violet-void-reviewer")._

## Where Kiro was wrong
- The first draft of Property 4 in `design.md` said the contact timer uses the *latest* `begin`, but the design (and code) keep the *first* `begin` of a contact, so re-sent collision events cannot restart the 100 ms timer. Caught while writing the model-based test; the spec was corrected first, then the test written against it.
- The first P7 test called `expect` 2,000 times per case and took 1.8 s; rewritten to one assertion per case (0.3 s).
- Kiro was opened on the parent folder, not the repo, so steering files were not auto-loaded and hooks would land in the wrong `.kiro/`. Fix: open `jack-o-merge/` as the workspace.
- The first real-physics test asserted items never cross a wall face at all. It failed: Matter.js resolves contacts softly, and a heavy pile pressed one item 2.4 units into the right wall. The walls are 60 units thick, so nothing escapes; the test now bounds the overlap below the 6-unit drawn wall stroke instead.
- The first headless check found the page was 16 px taller than the window (a vertical scrollbar), because the canvas fit ignored `#app` padding. Fixed in `render/renderer.ts`.

## Verification without a mouse
- Kiro drove headless Chrome through the Chrome DevTools Protocol (a ~100-line Node script, no extra packages): Enter to start, held arrow keys, Space to drop, 70 to 220 drops per run, screenshots, console errors, and every network request. Results: merges score, no exceptions, only same-origin asset requests, no horizontal scroll at 1280 px.

## Credits
- _To fill in: rough credits spent and on what._
