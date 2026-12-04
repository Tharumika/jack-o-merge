// Entry point: wires engine, physics, rendering, audio, UI, and input.
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/pirata-one/400.css';
import './styles/tokens.css';
import './styles/base.css';

import { radiusFor } from './engine/items';
import { createRng, parseSeed, randomSeed, rollSpawnLevel } from './engine/rng';
import { loadBest, saveBest, type KeyValueStore } from './engine/score';
import { DANGER_FROM, createGame } from './game';
import { hydrateIcons } from './icons';
import { JAR } from './physics/jar';
import { createPhysicsWorld } from './physics/world';
import { createSpriteCache } from './render/itemArt';
import { readPalette, type Palette } from './render/palette';
import { createEffects } from './render/particles';
import { createRenderer, type Renderer } from './render/renderer';
import { createSynth } from './audio/synth';
import { createSettings } from './ui/settings';
import { createGameOverDialog } from './ui/gameOverDialog';
import { createGuide } from './ui/guide';
import { createHud } from './ui/hud';
import { attachInput } from './ui/input';
import { enterAll, setCalm } from './ui/motion';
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

/** The favicon is the Jack-o'-Lantern art (also in Plain mode), drawn from the tokens. */
function setFavicon(palette: Palette): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  const icon = document.createElement('canvas');
  const ctx = icon.getContext('2d');
  if (link === null || ctx === null) return;
  icon.width = icon.height = 64;
  const s = createSpriteCache(palette, 1, false).get(5);
  const k = 64 / (2 * radiusFor(5) * 1.04); // fill the icon with the lantern itself, not its glow
  const half = s.half * k;
  ctx.drawImage(s.canvas, 32 - half, 32 - half, half * 2, half * 2);
  link.href = icon.toDataURL('image/png');
}

function boot(): void {
  hydrateIcons();
  const canvas = document.querySelector<HTMLCanvasElement>('#game');
  const stage = document.querySelector<HTMLElement>('#stage');
  if (canvas === null || stage === null) return;

  const storage = safeStorage();
  const fixedSeed = parseSeed(new URLSearchParams(window.location.search).get('seed'));
  const palette = readPalette();
  const effects = createEffects(palette);
  const synth = createSynth();
  let renderer: Renderer;
  try {
    renderer = createRenderer(canvas, palette, stage, effects);
  } catch {
    showFatal('Jack-o-Merge needs a browser with canvas support.');
    return;
  }
  const r = renderer;
  const hud = createHud(r.sprites);
  const guide = createGuide(
    document.querySelector<HTMLOListElement>('#guide-list'),
    document.querySelector<HTMLElement>('#toasts'),
    document.querySelector<HTMLElement>('#announcer'),
    r.sprites,
  );
  let bestAtRunStart = loadBest(storage);

  // Effects, sound, and UI motion only: the game itself never sees settings (Req 7.5).
  const settingsEl = document.querySelector<HTMLElement>('#settings');
  if (settingsEl !== null) {
    createSettings(settingsEl, storage, (s) => {
      // Plain mode includes every reduced-motion change, then also drops glow, art, and audio.
      const calm = s.plain || s.reducedMotion;
      r.setMode({ glow: !s.plain, plain: s.plain, decor: !calm });
      effects.setMode({ particles: !s.plain, shake: !calm, fog: !calm, gentle: calm, glow: !s.plain });
      synth.setEnabled(!s.plain && !s.muted);
      setCalm(calm);
      document.documentElement.classList.toggle('plain', s.plain);
      hud.refresh();
      guide.refresh();
    });
  }

  // The audio context may only start inside a user gesture (Req 7.7).
  const unlockAudio = (): void => synth.unlock();
  window.addEventListener('pointerdown', unlockAudio, { capture: true });
  window.addEventListener('keydown', unlockAudio, { capture: true });
  // A soft tick for every button press (the synth stays silent when sound is off).
  document.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('button')) synth.click();
  });

  // Merges less than CHAIN_MS apart form a chain; each link raises the chime by one step.
  const CHAIN_MS = 1200;
  let chain = 0;
  let lastMergeAt = -Infinity;
  let bestCelebrated = false;

  const startRun = (): void => {
    dialog.hide();
    startScreen.hide();
    effects.clear();
    guide.reset();
    chain = 0;
    lastMergeAt = -Infinity;
    bestCelebrated = false;
    game.start();
    synth.start();
    hud.setNext(game.view().next);
  };

  // Dev-only stress test (Req 9.1): `?stress=60` keeps topping the jar up to 60 items, since
  // merges keep shrinking the pile. `import.meta.env.DEV` is false in production builds,
  // so this code is removed there.
  let stress = (_now: number): void => {};
  if (import.meta.env.DEV) {
    const raw = new URLSearchParams(window.location.search).get('stress');
    const target = raw !== null && /^\d{1,3}$/.test(raw) ? Math.min(Number(raw), 200) : 0;
    const rng = createRng(target);
    let lastAdd = 0;
    stress = (now) => {
      if (target === 0 || game.view().state !== 'playing' || now - lastAdd < 60) return;
      if (physics.count >= target) return;
      lastAdd = now;
      physics.addItem(rollSpawnLevel(rng), JAR.left + 40 + rng() * (JAR.right - JAR.left - 80), JAR.rimY);
    };
  }
  const startScreen = createStartScreen(startRun);
  const dialog = createGameOverDialog(startRun, r.sprites);

  const physics = createPhysicsWorld();
  const game = createGame({
    physics,
    seedForRun: () => fixedSeed ?? randomSeed(),
    initialBest: bestAtRunStart,
    events: {
      onScore: (score, best) => {
        const isNewBest = score > bestAtRunStart;
        hud.setScore(score, best, isNewBest);
        // Celebrate beating a real earlier best once per Run, not every first Run's first merge.
        if (isNewBest && bestAtRunStart > 0 && !bestCelebrated) {
          bestCelebrated = true;
          synth.newBest();
        }
      },
      onDrop: (level, x) => {
        hud.setNext(game.view().next);
        synth.drop(level, x);
      },
      onMerge: (m, spawnedId, at, parts) => {
        const now = performance.now();
        chain = now - lastMergeAt < CHAIN_MS ? chain + 1 : 0;
        lastMergeAt = now;
        if (m.kind === 'merge') {
          effects.merge(m.spawn.x, m.spawn.y, m.spawn.level, spawnedId, now, parts, m.points);
          synth.merge(m.spawn.level, m.spawn.x, chain);
          if (guide.reach(m.spawn.level)) synth.milestone(m.spawn.level);
        } else {
          effects.vanish(at.x, at.y, now, parts, m.points);
          synth.vanish(at.x);
        }
      },
      onStateChange: (state) => {
        const v = game.view();
        if (state === 'playing') {
          bestAtRunStart = v.best;
        } else if (state === 'over') {
          saveBest(storage, v.best);
          synth.gameOver();
          dialog.show(v.score, v.best, v.score > bestAtRunStart, guide.top());
        }
      },
    },
  });

  const isPlaying = (): boolean => game.view().state === 'playing';
  // Input listens first, so the key that starts a Run never also drops an item.
  attachInput({ canvas, toLogicalX: r.toLogicalX, target: game, isPlaying });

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
    const isHidden = document.visibilityState === 'hidden';
    synth.setHidden(isHidden);
    if (isHidden) persist();
  });

  const refit = (): void => {
    r.resize();
    hud.refresh();
    guide.refresh();
  };
  window.addEventListener('resize', refit);
  // Fonts change the header height, which changes the space left for the jar.
  void document.fonts?.ready.then(refit);

  setFavicon(palette);
  if (import.meta.env.DEV) {
    // Dev-only hook for headless checks (item count during the stress test).
    Object.assign(window, { __jom: { count: () => physics.count } });
  }

  hud.setScore(0, bestAtRunStart, false);
  hud.setNext(game.view().next);
  startScreen.show(bestAtRunStart);
  enterAll(document.querySelectorAll('.topbar, .hud, .guide'), 90);
  guide.intro();

  const loop = (now: number): void => {
    stress(now);
    game.frame(now);
    const view = game.view();
    // Every new drop passes the line for a moment; the heartbeat waits for real danger.
    synth.danger(view.state === 'playing' && view.doomProgress >= DANGER_FROM ? view.doomProgress : 0);
    r.draw(view, now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

boot();
