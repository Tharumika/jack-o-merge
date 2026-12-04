# Tech

- Vite + TypeScript (strict), plain Canvas 2D for rendering, Matter.js (MIT) for physics. No UI framework.
- Vitest for unit tests, fast-check for property-based tests.
- Static site only. No backend. No runtime network calls. No analytics.
- Keep dependencies minimal; add a package only if you explain why in the PR/commit message.
- Fonts via @fontsource (local). Audio via Web Audio API, created inside a user-gesture handler.
- Commands: `npm run dev`, `npm run build`, `npm test`.
- Keep pure game rules (merge, scoring, game over) in `src/engine/` with NO DOM or Matter.js imports, so they can be tested fast.
