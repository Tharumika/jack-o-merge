# Jack-o-Merge

*Drop. Merge. Don't wake the dead.*

A haunted drop-and-merge game for the browser. Drop spooky items into a jar. Two of the same kind that touch merge into the next one up the chain. Keep the pile below the dashed doom line: if any item stays above it for 2 seconds, the dead wake up and the run ends.

Built with [Kiro](https://kiro.dev) for Kiroween 2026 (Costume Contest).

![Jack-o-Merge mid-game: pumpkins, jack-o'-lanterns, and a ghost in a glowing violet jar](docs/screenshot.png)

## The merge chain

Seed → Sprout → Gourd → Pumpkin → Jack-o'-Lantern → Wisp → Ghost → Harvest Moon

Two Harvest Moons that touch vanish for a 100-point bonus. Creating a level L item scores L × (L + 1) / 2 points. Each level has its own shape as well as its own size and color, so you never need color to tell them apart.

## Controls

| Action | Mouse | Touch | Keyboard |
|---|---|---|---|
| Aim | move over the jar | drag | ← → (hold) |
| Drop | click | lift your finger | Space |
| Start / Restart | click the button | tap the button | Enter |

The whole game can be played with only the keyboard or only touch.

## Settings

- **Plain mode** removes glow, particles, screen shake, fog, and sound. Gameplay is identical: the rules code never reads settings.
- **Sound** turns audio on or off.
- If your system asks for **reduced motion**, the game drops shake and fog drift, and new items fade in instead of popping.

Settings and your best score are saved in `localStorage` on your device. Nothing else is stored, nothing is sent anywhere, and the game makes no network requests after it loads.

## Run it

Requires Node.js 20 or newer.

```bash
npm install
npm run dev     # dev server at http://localhost:5173
npm run build   # type-check and build to dist/
npm run preview # serve the production build
npm test        # property-based and unit tests (Vitest + fast-check)
```

The build is a static site in `dist/`. Any static host works.

URL options:

- `?seed=123` replays the same item sequence (any 32-bit integer).
- `?stress=60` (dev server only) keeps the jar topped up to 60 items, for performance checks. It is stripped from production builds.
- `/dev/gallery.html` (dev server only) shows every item's art with and without glow.

**Supported browsers:** current Chrome, Edge, Firefox, and Safari, desktop and mobile. The game uses Canvas 2D, Pointer Events, `<dialog>`, CSS `color-mix()`, and the Web Audio API.

## How it is built

- **Vite + TypeScript (strict)**, Canvas 2D rendering, **Matter.js** physics, no UI framework.
- `src/engine/`: the rules as pure functions (items, seeded RNG, merging, contact timing, scoring, game over), with no DOM or physics imports.
- `src/physics/`: the Matter.js jar. `src/render/`: procedural art, effects, and the renderer. `src/audio/`: a Web Audio synth. `src/ui/`: HUD, settings, dialogs, input. `src/game.ts` runs the state machine and a fixed 60 Hz physics step.
- All art is drawn in code from the design tokens in `src/styles/tokens.css`; all sound is synthesized. There are no image or audio files (`docs/screenshot.png` is a screenshot of the game, for this README).

## Built with Kiro

Everything Kiro used is committed in [`.kiro/`](.kiro):

- **Steering** (`.kiro/steering/`): product rules, the "Violet Void" design system (palette, contrast, motion, accessibility), tech constraints, and folder structure.
- **Spec** (`.kiro/specs/core-gameplay/`): 10 requirements in EARS format, a design with 10 numbered correctness properties, and a 14-task plan. Each property maps to one fast-check test in `tests/engine/`, and each task lists the requirements it covers.
- **Property-based tests**: 10 engine properties, for example "a merge of two level-N items yields exactly one level N+1 item at their midpoint" and "game over fires only after one item stays above the line for 2 continuous seconds".
- **Hooks** (`.kiro/hooks/`): "Engine tests on save" runs the tests when a rules file changes and explains any shrunk counterexample; "No hardcoded colors" flags color literals outside `tokens.css`. Both report only and never edit.
- **MCP** (`.kiro/settings/mcp.json`): the Playwright MCP server, so Kiro can open the running game, take screenshots, and check layout.
- **Custom agent** (`.kiro/agents/violet-void-reviewer.md`): a read-only reviewer that checks a file or screenshot against the design system and lists each violation with the exact token-based fix.

The full development journal, including what Kiro got wrong and how it was fixed, is in [KIRO_NOTES.md](KIRO_NOTES.md).

## Credits

- [Matter.js](https://github.com/liabru/matter-js) by Liam Brummitt, MIT License.
- [Inter](https://rsms.me/inter/) by The Inter Project Authors, SIL Open Font License 1.1, via Fontsource.
- [Pirata One](https://fonts.google.com/specimen/Pirata+One) by Rodrigo Fuenzalida and Nicolas Massi, SIL Open Font License 1.1, via Fontsource.
- [fast-check](https://github.com/dubzzz/fast-check) by Nicolas Dubien, MIT License.
- [Vite](https://vite.dev) and [Vitest](https://vitest.dev), MIT License. [TypeScript](https://www.typescriptlang.org), Apache License 2.0.

## License

MIT. See [LICENSE](LICENSE).
