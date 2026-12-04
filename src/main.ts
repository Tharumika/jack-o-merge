// Entry point: wires engine, physics, rendering, UI, and input.
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/pirata-one/400.css';
import './styles/tokens.css';
import './styles/base.css';

import { createRng, parseSeed, randomSeed, rollSpawnLevel } from './engine/rng';
import { loadBest, saveBest, type KeyValueStore } from './engine/score';
import { createGame } from './game';
import { JAR } from './physics/jar';
import { createPhysicsWorld } from './physics/world';
import { readPalette } from './render/palette';
import { createRenderer, type Renderer } from './render/renderer';
import { createGameOverDialog } from './ui/gameOverDialog';
import { createHud } from './ui/hud';
import { attachInput } from './ui/input';
import { createStartScreen } from './ui/startScreen';

/** localStorage can throw on access (blocked storage), so read it defensively (Req 5.6). */
function safeStorage(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function showFatal(message: string): void {
  const app = document.querySelector('#app');
  const p = document.createElement('p');
  p.className = 'fatal';
  p.textContent = message;
  app?.replaceChildren(p);
}

function boot(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#game');
  const stage = document.querySelector<HTMLElement>('#stage');
  if (canvas === null || stage === null) return;

  const storage = safeStorage();
  const fixedSeed = parseSeed(new URLSearchParams(window.location.search).get('seed'));
  const palette = readPalette();
  let renderer: Renderer;
  try {
    renderer = createRenderer(canvas, palette, stage);
  } catch {
    showFatal('Jack-o-Merge needs a browser with canvas support.');
    return;
  }
  const hud = createHud(renderer.sprites);
  let bestAtRunStart = loadBest(storage);

  const startRun = (): void => {
    dialog.hide();
    startScreen.hide();
    game.start();
    hud.setNext(game.view().next);
    // Dev-only stress test (Req 9.1): `?stress=60` drops 60 extra items at the start.
    // `import.meta.env.DEV` is false in production builds, so this code is removed there.
    if (import.meta.env.DEV) {
      const raw = new URLSearchParams(window.location.search).get('stress');
      const count = raw !== null && /^\d{1,3}$/.test(raw) ? Math.min(Number(raw), 200) : 0;
      const rng = createRng(count);
      for (let i = 0; i < count; i++) {
        const level = rollSpawnLevel(rng);
        const x = JAR.left + 40 + rng() * (JAR.right - JAR.left - 80);
        physics.addItem(level, x, -380 + (i % 12) * 30);
      }
    }
  };
  const startScreen = createStartScreen(startRun);
  const dialog = createGameOverDialog(startRun);

  const physics = createPhysicsWorld();
  const game = createGame({
    physics,
    seedForRun: () => fixedSeed ?? randomSeed(),
    initialBest: bestAtRunStart,
    events: {
      onScore: (score, best) => hud.setScore(score, best, score > bestAtRunStart),
      onDrop: () => hud.setNext(game.view().next),
      onStateChange: (state) => {
        const v = game.view();
        if (state === 'playing') {
          bestAtRunStart = v.best;
        } else if (state === 'over') {
          saveBest(storage, v.best);
          dialog.show(v.score, v.best, v.score > bestAtRunStart);
        }
      },
    },
  });

  const isPlaying = (): boolean => game.view().state === 'playing';
  // Input listens first, so the key that starts a Run never also drops an item.
  attachInput({ canvas, toLogicalX: renderer.toLogicalX, target: game, isPlaying });

  // Enter or Space starts from the title screen even if the Start button lost focus.
  window.addEventListener('keydown', (e) => {
    if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    if (e.target instanceof Element && e.target.closest('button, a, input, dialog')) return;
    if (game.view().state !== 'title') return;
    e.preventDefault();
    startRun();
  });

  const persist = (): void => saveBest(storage, game.view().best);
  window.addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persist();
  });

  const r = renderer;
  window.addEventListener('resize', () => {
    r.resize();
    hud.refresh();
  });
  // Fonts change the header height, which changes the space left for the jar.
  void document.fonts?.ready.then(() => {
    r.resize();
    hud.refresh();
  });

  hud.setScore(0, bestAtRunStart, false);
  hud.setNext(game.view().next);
  startScreen.show();

  const loop = (now: number): void => {
    game.frame(now);
    r.draw(game.view(), now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

boot();
