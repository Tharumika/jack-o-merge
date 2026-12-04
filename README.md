![Midnight Jack O’ Merge card](<docs/Midnight Jack O’ Merge Card.png>)

# Jack O’ Merge

> ## OH MY GOURD, IT'S AWAKE!
> *Merge pumpkins until something looks back.*

A haunted drop-and-merge game for the browser. A spider lowers spooky items into a glass jar in a moonlit graveyard. Two of the same kind that touch merge into the next one up the chain. Keep the pile below the dashed doom line: if any item stays above it for 2 seconds, the dead wake up and the run ends.

What you see and hear:

- **A merge guide** beside the jar shows the whole chain and the points for each step. The upper tiers unlock as you reach them, with a "New tier" toast over the jar.
- **Motion that explains the game.** The two merged items flow into a bigger one, a ring spreads from the spot, and the points rise from exactly where they were scored. A dashed ghost shows where the current item will land.
- **Danger you can read.** When the pile crosses the doom line, a warning bell tolls, the warm line heats up, a skull badge counts down the seconds, the items that are too high get dashed outlines, and a heartbeat quickens.
- **A welcome and a soundtrack.** Your first click or key press is greeted with "Halloween is here!", then the generated track *Something Stirs in the Patch* loops under the game. It dips for the game-over bells and fades out when you mute, switch to Light mode, or leave the tab.
- **Synthesized effects.** Wind, a low drone, and distant bells; merge chimes that climb as you chain merges; a whoomph for lanterns, a theremin for ghosts, a choir for the moon; a heartbeat in danger; three bell tolls at game over.

Built with [Kiro](https://kiro.dev) for Kiroween 2026 (Costume Contest).

![Jack O’ Merge mid-game: two wisps and three jack-o'-lanterns fill a glass jar under a full moon, with the score panel on the left and the merge guide on the right](docs/screenshot.png)

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/start-screen.png" alt="Start screen: the Jack O’ Merge title with a glowing pumpkin O’, the how-to-play list, and an orange Start button"></td>
    <td width="50%"><img src="docs/new-tier.png" alt="A Wisp has just been merged: a 'New tier: Wisp' toast over the jar, the Wisp lit up in the merge guide, and a New best badge"></td>
  </tr>
  <tr>
    <td><b>Start screen.</b> How to play, in four lines.</td>
    <td><b>A new tier.</b> The first Wisp of the run unlocks in the merge guide.</td>
  </tr>
  <tr>
    <td><img src="docs/danger.png" alt="The jar is overflowing: the doom line has turned red, a skull badge shows 0.5 seconds left, and the items above the line have dashed red outlines"></td>
    <td><img src="docs/game-over.png" alt="Game over dialog: 'The dead have woken', a final score of 501, a New best badge, and the highest tier reached, Ghost"></td>
  </tr>
  <tr>
    <td><b>Danger.</b> The countdown, the outlines, and a chain of merges trying to save the run.</td>
    <td><b>Game over.</b> Final score, best score, and the highest tier you reached.</td>
  </tr>
  <tr>
    <td><img src="docs/light-mode.png" alt="Light mode: a warm white page with a sleeping pumpkin, the text 'Shh… the pumpkins are sleeping.', and a Wake them up button"></td>
    <td align="center"><img src="docs/phone.png" width="220" alt="The game on a phone: a compact score row, the merge guide as a strip of icons, and a Wisp and two jack-o'-lanterns in the jar"></td>
  </tr>
  <tr>
    <td><b>Light mode.</b> The pumpkins sleep and the run pauses until you wake them.</td>
    <td><b>On a phone.</b> Drag to aim, lift your finger to drop.</td>
  </tr>
</table>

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

- **Light mode** puts the pumpkins to sleep. The game pauses exactly where it is and the page fades to warm white with a sleeping pumpkin. **Wake them up 🌙** (or Esc) fades back to the night, the pumpkins glow, and play continues from the same spot, score, and countdown. The game always opens in Dark mode.
- **Sound** turns the music, the welcome voice, and the effects on or off. Audio also pauses while the tab is hidden.
- If your system asks for **reduced motion**, the game drops shake, fog drift, bats, rings, and floating motion; new items fade in instead of popping, and interface animations become short fades.

The Sound setting and your best score are saved in `localStorage` on your device. Nothing else is stored, nothing is sent anywhere, and the game makes no network requests after it loads.

## Run it

Requires Node.js 20 or newer.

```bash
npm install
npm run dev     # dev server at http://localhost:5173
npm run build   # type-check and build to dist/
npm run preview # serve the production build
npm test        # property-based and unit tests (Vitest + fast-check)
```

The build is a static site in `dist/`. Any static host works. On Vercel, import the repository and choose the Vite preset (build command `npm run build`, output directory `dist`); no environment variables are needed.

URL options:

- `?seed=123` replays the same item sequence (any 32-bit integer).
- `?stress=60` (dev server only) keeps the jar topped up to 60 items, for performance checks. It is stripped from production builds.
- `/dev/gallery.html` (dev server only) shows every item's art with and without glow.

**Supported browsers:** current Chrome, Edge, Firefox, and Safari, desktop and mobile. The game uses Canvas 2D, Pointer Events, `<dialog>`, CSS `color-mix()`, and the Web Audio API.

## How it is built

- **Vite + TypeScript (strict)**, Canvas 2D rendering, **Matter.js** physics, no UI framework.
- `src/engine/`: the rules as pure functions (items, seeded RNG, merging, contact timing, scoring, game over), with no DOM or physics imports.
- `src/physics/`: the Matter.js jar. `src/render/`: procedural item art, the graveyard scene, effects, and the renderer. `src/audio/`: a Web Audio synth with a generated reverb, plus the music and welcome voice player. `src/ui/`: HUD, merge guide, settings, dialogs, input, and Web Animations helpers. `src/icons/`: vendored open-source icons. `src/game.ts` runs the state machine and a fixed 60 Hz physics step.
- Item art and scenery are drawn in code from the design tokens in `src/styles/tokens.css`, and every sound effect is synthesized. The only third-party art is icon path data from Lucide and game-icons.net, copied unmodified into `src/icons/` with its licenses. The game ships no image files; the PNGs in `docs/` are screenshots for this README.
- The only audio files are in `src/audio/`: the generated background music (`something-stirs-in-the-patch.mp3`, 3:45, 2.7 MB) and the welcome voice (`halloween-is-here.mp3`, 5 s, 65 KB), both 96 kbps MP3. The music is fetched only after the first click or key press, so it never slows the first load.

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

- Music: *Something Stirs in the Patch*, generated audio made for Jack O’ Merge.
- Voice: "Halloween Is Here!" by Somnium_Vox, from Pixabay, under the [Pixabay Content License](https://pixabay.com/service/license-summary/) (attribution not required; given with thanks). Loudness-normalized and re-encoded for the game.
- [halloween.js](https://github.com/rogulia/halloween.js) by Iurii Rogulia, MIT License. RIP tombstones and corner-web effects adapted for the game backdrop.
- [Matter.js](https://github.com/liabru/matter-js) by Liam Brummitt, MIT License.
- [Inter](https://rsms.me/inter/) by The Inter Project Authors, SIL Open Font License 1.1, via Fontsource.
- [Pirata One](https://fonts.google.com/specimen/Pirata+One) by Rodrigo Fuenzalida and Nicolas Massi, SIL Open Font License 1.1, via Fontsource.
- [Lucide](https://lucide.dev) icons by Lucide Icons and Contributors, ISC License; the lock icon is derived from [Feather](https://feathericons.com) by Cole Bemis, MIT License.
- [Pumpkin lantern](https://game-icons.net/1x1/lorc/pumpkin-lantern.html), [Spider web](https://game-icons.net/1x1/lorc/spider-web.html), and [Hanging spider](https://game-icons.net/1x1/lorc/hanging-spider.html) by Lorc, from [game-icons.net](https://game-icons.net), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Full icon license texts: [`src/icons/LICENSES.md`](src/icons/LICENSES.md).
- [fast-check](https://github.com/dubzzz/fast-check) by Nicolas Dubien, MIT License.
- [Vite](https://vite.dev) and [Vitest](https://vitest.dev), MIT License. [TypeScript](https://www.typescriptlang.org), Apache License 2.0.

## License

MIT. See [LICENSE](LICENSE).
