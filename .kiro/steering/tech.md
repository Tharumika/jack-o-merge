# Tech

- Vite + TypeScript (strict), plain Canvas 2D for rendering, Matter.js (MIT) for physics. No UI framework.
- Vitest for unit tests, fast-check for property-based tests.
- Static site only. No backend. No runtime network calls. No analytics.
- Keep dependencies minimal; add a package only if you explain why in the PR/commit message.
- Fonts via @fontsource (local). Audio via Web Audio API, created inside a user-gesture handler.
- UI motion via the Web Animations API, through `src/ui/motion.ts` (one place to honor Plain mode and reduced motion, and one place to swap in an animation library later).
- Icons are vendored path data in `src/icons/` (no icon package), so the bundle carries only the icons in use.
- Commands: `npm run dev`, `npm run build`, `npm test`.
- Keep pure game rules (merge, scoring, game over) in `src/engine/` with NO DOM or Matter.js imports, so they can be tested fast.
