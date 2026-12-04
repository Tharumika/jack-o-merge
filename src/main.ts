// Entry point: wires engine, physics, rendering, and input.
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/pirata-one/400.css';
import './styles/tokens.css';
import './styles/base.css';

import { parseSeed, randomSeed } from './engine/rng';
import { loadBest, saveBest, type KeyValueStore } from './engine/score';
import { createGame } from './game';
import { createPhysicsWorld } from './physics/world';
import { readPalette } from './render/palette';
import { createRenderer } from './render/renderer';
import { attachInput } from './ui/input';

/** localStorage can throw on access (blocked storage), so read it defensively (Req 5.6). */
function safeStorage(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Ignore start/restart presses this soon after a game over, so a late tap can't skip it. */
const RESTART_GUARD_MS = 600;

function boot(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#game');
  const hud = document.querySelector<HTMLElement>('#hud');
  if (canvas === null || hud === null) return;

  const storage = safeStorage();
  const fixedSeed = parseSeed(new URLSearchParams(window.location.search).get('seed'));
  const palette = readPalette();
  const renderer = createRenderer(canvas, palette);
  let overAt = -Infinity;

  const game = createGame({
    physics: createPhysicsWorld(),
    seedForRun: () => fixedSeed ?? randomSeed(),
    initialBest: loadBest(storage),
    events: {
      onScore: (score, best) => {
        hud.textContent = `Score ${score} · Best ${best}`;
      },
      onStateChange: (state) => {
        if (state === 'over') {
          overAt = performance.now();
          saveBest(storage, game.view().best);
        }
      },
    },
  });

  const isPlaying = (): boolean => game.view().state === 'playing';
  // Input listens first, so the key or tap that starts a Run never also drops an item.
  attachInput({ canvas, toLogicalX: renderer.toLogicalX, target: game, isPlaying });

  const tryStart = (): void => {
    if (isPlaying() || performance.now() - overAt < RESTART_GUARD_MS) return;
    game.start();
  };
  canvas.addEventListener('click', tryStart);
  window.addEventListener('keydown', (e) => {
    if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    if (e.target instanceof Element && e.target.closest('button, a, input, dialog')) return;
    if (isPlaying()) return;
    e.preventDefault();
    tryStart();
  });

  const persist = (): void => saveBest(storage, game.view().best);
  window.addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persist();
  });
  window.addEventListener('resize', () => renderer.resize());

  hud.textContent = `Score 0 · Best ${game.view().best}`;
  const loop = (now: number): void => {
    game.frame(now);
    renderer.draw(game.view(), now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

boot();
