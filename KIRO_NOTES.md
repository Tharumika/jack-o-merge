# Kiro usage journal: Jack O’ Merge

Notes kept while building, for the Kiroween 2026 write-up. One or two lines per item.

## Surfaces
- Kiro IDE, chat in Autopilot mode, for everything so far. Kiro also used one built-in sub-agent (custom-agent-creator) to write the reviewer agent.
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
- `.kiro/hooks/engine-tests-on-save.json`: on save of `src/engine/**/*.ts`, an agent runs `npm test`, names each failing property, quotes the shrunk fast-check counterexample, and proposes a fix without editing files.
- `.kiro/hooks/no-hardcoded-colors.json`: on save of a `.ts` or `.css` file under `src/` (except `tokens.css`), an agent lists hex or numeric `rgb()`/`hsl()` colors and suggests the matching token. Builders like `css()` in `palette.ts` are allowed.
- Both are agent actions, not plain commands, because a PostFileSave command's output is not passed back to the agent; an agent action can read the test output and explain it.
- Dry run of the color rule over all of `src/`: no hex values, no numeric color literals; the only `rgb()` is the token-driven builder in `palette.ts`.
- _To fill in: a time a hook fired in the IDE and what it caught (hooks load once the repo is opened as the workspace)._

## MCP
- `.kiro/settings/mcp.json` adds the official Playwright MCP server (`npx @playwright/mcp@latest`, the config documented at playwright.dev).
- Until it was connected, Kiro did the same job with a hand-written Chrome DevTools Protocol script (see "Verification without a mouse"). Playwright MCP replaces that script with tools Kiro can call directly from chat.
- _To fill in: results of the guide's C8 prompt (screenshots at start and mid-game, no horizontal scroll at 390 and 1280 px, contrast report)._

## Property-based tests
- 10 properties, all in `src/engine/`: merge to next level at midpoint, no level 9, disjoint merges per step, contact timer model, score never decreases, safe best-score loading, spawn range and coverage, determinism, game over timing, seed parsing.
- **A property that catches a bug a unit test would likely miss:** I swapped the per-item doom timer for one shared "any item above the line" timer. Property 9 failed immediately. Shrunk counterexample: `[5]` (five items, each above the line for 600 ms in turn, ended the game, though no single item stayed 2 s). The model-based P9 test also failed with a 6-sample trace. A typical unit test (one item sits above the line for 2 s) passes with both versions.

## Custom agents / powers
- `.kiro/agents/violet-void-reviewer.md`: a read-only reviewer (only the `read` tool; `fs_write` and `shell` denied) that checks a file or screenshot against `design-system.md` for tokens, contrast, typography, motion, Plain mode, accessibility, and the 8px grid, and reports violations as tables with exact fixes.
- Its prompt includes a contrast table computed from `tokens.css`. That table showed two pairs the design system does not mention: `--primary` on `--deep` is 4.48:1 (fails for small text) and `--text` on a `--primary` fill is 3.73:1. The game uses neither as small text.
- Powers: not used. The project needed no external service integrations.
- _To fill in: one review the agent ran and what it found._

## Where Kiro was wrong
- The first draft of Property 4 in `design.md` said the contact timer uses the *latest* `begin`, but the design (and code) keep the *first* `begin` of a contact, so re-sent collision events cannot restart the 100 ms timer. Caught while writing the model-based test; the spec was corrected first, then the test written against it.
- The first P7 test called `expect` 2,000 times per case and took 1.8 s; rewritten to one assertion per case (0.3 s).
- Kiro was opened on the parent folder, not the repo, so steering files were not auto-loaded and hooks would land in the wrong `.kiro/`. Fix: open `jack-o-merge/` as the workspace.
- The first real-physics test asserted items never cross a wall face at all. It failed: Matter.js resolves contacts softly, and a heavy pile pressed one item 2.4 units into the right wall. The walls are 60 units thick, so nothing escapes; the test now bounds the overlap below the 6-unit drawn wall stroke instead.
- The first headless check found the page was 16 px taller than the window (a vertical scrollbar), because the canvas fit ignored `#app` padding. Fixed in `render/renderer.ts`.
- The custom-agent-creator sub-agent guessed the agent `permissions` syntax (`tool`, `paths`, `commands`) and flagged the guess itself. Checked against the kiro.dev configuration reference and corrected to `capability`, `match`, `effect`.
- `createHook` writes to the workspace root's `.kiro/hooks/`, which was the parent folder, not the repo. The two hook files were moved into the repo's `.kiro/hooks/`.
- The first stress test (`?stress=60` dropping 60 items at once) measured the wrong thing: merges collapsed 90 dropped items to about 25 within seconds. Changed it to keep topping the jar up to the target. A later 5-second measurement also overlapped a game over (physics stops), so the final measurement starts as soon as the jar holds 58 or more items and lasts 2.5 s.
- The how-to list on the start screen used a CSS grid, but the `<kbd>` keys became separate grid cells and broke the layout at 320 px. Caught on a headless 320x568 screenshot; fixed by wrapping each description.
- Sound stayed shown as "On" while Plain mode silenced it. Now Sound shows Off and is disabled while Plain mode is on.
- The first danger cues (countdown, heartbeat) would have fired on every drop: each new item passes the doom line while it falls. A throwaway test measured the peak doom progress of a falling item at 0.23 (about 470 ms), so the cues start at 0.35. (When the line was later lowered, this went wrong again; see the tuning session below.)
- Plain mode's numbered discs rolled with the physics, so the numbers were often upside down. They are now drawn upright; physics is unchanged.
- The first phone layout wrapped the title onto two lines and pushed the Start button out of the board at 390x844. Caught on a headless screenshot; phones now get an icon-only header and a one-line hint instead of the how-to list.
- In a heavy chain the floating "+N" chips beside the score stacked into an unreadable pile. Gains within 350 ms now share one chip that counts up.
- The first music loop check seemed to show the track restarting 3 s too early. The headless test server ignored HTTP range requests, so Chrome could not seek near the end. With range support added (as on any real host), the check showed the intended fade-out, restart at 0:00, and fade-in.

## UI and sound redesign (vibe session, after the spec was done)
- Asked for a "modern, interactive, spooky" UI with open-source parts and better sound. Kiro used web search to check licenses and sources (Lucide ISC, game-icons.net CC BY 3.0 per icon author, Kenney Graveyard Kit is 3D so not used), then updated `product.md`, `design-system.md`, `structure.md`, and `tech.md` so the new rules are written down.
- The sandbox had no network, so `npm install animejs lucide` was impossible. Lucide icon nodes were vendored from a local copy of the published package; the three Lorc icons came through the Iconify JSON API with `web_fetch`. UI motion uses the Web Animations API behind `src/ui/motion.ts`, so a library can replace it in one file.
- Each icon author was checked on its game-icons.net page before use; "bat" turned out to be by Delapouite, not Lorc, so the bats are drawn in code instead.
- Five commits, each building and passing tests: audio, icons, board scene and merge motion, interface, docs.
- Music and welcome voice: two MP3s supplied by the user. Kiro measured them first: the music at -14.2 LUFS, the voice at -31.7 LUFS (about 17 dB quieter, so it would have vanished under the music), and a chroma scan put the music in D, the synth's key. The voice was loudness-normalized, both were re-encoded to 96 kbps (music 5.4 MB to 2.7 MB), and the music streams only after the first gesture.
- Two Kiro sessions worked in the same working tree at once (the other one built Light mode). To keep each commit honest, Kiro staged the other session's version of the three shared files by reverse-applying its own edits into git blobs (`git hash-object -w` plus `git update-index --cacheinfo`, so no working file changed), built and played that staged snapshot in a separate folder, and only then committed the two pieces separately.

## Verification without a mouse
- Kiro drove headless Chrome through the Chrome DevTools Protocol (a ~100-line Node script, no extra packages): Enter to start, held arrow keys, Space to drop, 70 to 220 drops per run, screenshots, console errors, and every network request. Results: merges score, no exceptions, only same-origin asset requests, no horizontal scroll at 1280 px.
- The same script later checked: phone touch play at 390x844 (tap Start, tap to drop); game over with `?stress=200` (dialog opens, Restart is focused after its 700 ms guard, Esc does not close it, Enter restarts, the live region says "Game over. Score 1362. New best!", the best score is saved); Plain mode persisting across a reload; play under emulated `prefers-reduced-motion`; a viewport sweep (320x568 to 1920x1080: no scrolling, smallest button 44 px); and tab order with a 3 px focus ring.
- Contrast: a small Node script computed WCAG ratios for the 14 text/background token pairs the CSS actually uses. Lowest is `--text` on `--primary-lo` (buttons) at 6.25:1; all pass AA.
- Performance (Req 9.1): with 58 to 60 items in the jar and the Run still live, three 2.5 s windows each gave 151 frames (60 fps), p95 16.7 ms, worst frame 16.8 ms. Measured in headless Chrome with GPU disabled on an Intel Core i3-1115G4 laptop, so real browsers with GPU compositing should do at least as well.
- Balance observation: random headless play survived 220 drops without a game over, and reached a Harvest Moon in about 70 drops. The game may be too forgiving; worth tuning (spawn weights or jar width) after human playtesting.

## Playtest tuning (last session before submitting)
- The game felt too easy, as the balance note above predicted. First the rim moved from y 120 to 215 and the doom line from 150 to 265. That alone did not read as a smaller jar (see below), so the walls then moved in from 30/450 to 65/415 and the floor up from 690 to 650. The playing space below the line went from 420 × 540 to 350 × 385 units, 41% smaller. With a fixed aiming pattern over five seeds, a run now ends after 75 to 87 drops; random play on the original jar survived 220. A warning bell now tolls when the pile crosses the line, before the heartbeat.
- The title became "Jack O’ Merge", with the O’ in pumpkin orange, so it reads as a name and not a repo slug. Package name and `localStorage` keys stayed `jack-o-merge`, so saved best scores survive.
- The README screenshots were taken with the same headless Chrome script. Mouse events sent over CDP did not reach the canvas, so the script switched to held arrow keys and Space. The final shots come from one seeded run on the smaller jar, which reached a Wisp and ended after about 70 drops.

## Where Kiro was wrong (tuning session)
- **The jar change you couldn't see.** Kiro shortened the jar by moving the rim and the doom line down and leaving the floor and the board frame where they were. After five edits (30, 25, 20, 15, then 5 units, 95 in all) the user said the height had not changed: the outer frame was the same size, so the jar looked the same. Kiro should have shown a before/after screenshot after the first edit instead of repeating it. The fix that worked: narrow the walls and raise the floor, so the glass visibly shrinks inside the board.
- **2.5× items.** Asked for every object at 2.5× size, Kiro pointed out the Ghost and Harvest Moon would be wider than the 420-unit jar and capped those two. The user found them far too large (a headless run ended at 56 points), and the sizes were reverted.
- **The warning bell, three tries.** First version: the bell rang only after 700 ms above the line, because the caller filtered by the danger threshold. Kiro's validation sub-agent caught that. Second version: the bell rang on the first frame any item was above the line, which meant every single drop, since each falling item crosses it. Kiro then measured it with real physics: on the lowered line a falling Pumpkin stays above it for 700 ms (doom progress 0.35), exactly the old threshold, so even the heartbeat could tick on a normal drop. Final version: bell and heartbeat both start at progress 0.45 (900 ms), and a new physics test checks that a falling Seed, Sprout, Gourd, or Pumpkin never reaches it.

## Still to do
- Open `jack-o-merge/` as the Kiro workspace so the hooks, the Playwright MCP server, and the reviewer agent load; then run the C8 prompt and one review, and fill in the placeholders above.

## Credits
- _To fill in: rough credits spent and on what._
