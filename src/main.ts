// Entry point: wires engine, physics, rendering, audio, UI, and input.
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/pirata-one/400.css';
// tokens.css, base.css, and boot.css are linked from index.html, so they apply before first paint.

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
import { createMusic } from './audio/music';
import { createSynth } from './audio/synth';
import { createSettings, type SettingsControls } from './ui/settings';
import { SLEEP_FADE_MS, createSleepScreen } from './ui/sleepScreen';
import { createGameOverDialog } from './ui/gameOverDialog';
import { createHalloweenBackdrop } from './ui/halloweenBackdrop';
import { createGuide } from './ui/guide';
import { createHud } from './ui/hud';
import { attachInput } from './ui/input';
import { enterAll, isCalm, setCalm } from './ui/motion';
import { createStartScreen } from './ui/startScreen';
import { revealApp, whenReady } from './ui/bootScreen';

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
  revealApp(); // never leave the loading skeleton up over an error
}

/** The favicon is the Jack-o'-Lantern art, drawn from the tokens. */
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
  if (canvas === null || stage === null) {
    revealApp();
    return;
  }

  const storage = safeStorage();
  const fixedSeed = parseSeed(new URLSearchParams(window.location.search).get('seed'));
  const palette = readPalette();
  createHalloweenBackdrop();
  const effects = createEffects(palette);
  const synth = createSynth();
  const music = createMusic();
  let renderer: Renderer;
  try {
    renderer = createRenderer(canvas, palette, stage, effects);
  } catch {
    showFatal('Jack O’ Merge needs a browser with canvas support.');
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
  // Light mode only pauses and resumes the Run (see sleep and wake below).
  const settingsEl = document.querySelector<HTMLElement>('#settings');
  let settings: SettingsControls | null = null;
  if (settingsEl !== null) {
    settings = createSettings(
      settingsEl,
      storage,
      (s) => {
        const calm = s.reducedMotion;
        r.setMode({ decor: !calm });
        effects.setMode({ particles: true, shake: !calm, fog: !calm, gentle: calm, glow: true });
        synth.setEnabled(!s.muted);
        music.setEnabled(!s.muted);
        setCalm(calm);
      },
      (light) => (light ? sleep() : wake()),
    );
  }

  // The audio context may only start inside a user gesture (Req 7.7).
  const unlockAudio = (): void => {
    synth.unlock();
    music.unlock();
  };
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
  /** False while the loading skeleton still covers the page. */
  let ready = false;

  const startRun = (): void => {
    if (asleep || !ready) return;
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
      if (target === 0 || game.view().state !== 'playing' || game.view().paused || now - lastAdd < 60) return;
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
          music.duck(4500); // the three bell tolls take about 4 s
          dialog.show(v.score, v.best, v.score > bestAtRunStart, guide.top());
        }
      },
    },
  });

  // Light mode: the pumpkins sleep. Everything about the Run is kept exactly as it was (items,
  // velocities, score, next item, doom countdown) because the game simply stops stepping.
  let asleep = false;
  const announcer = document.querySelector<HTMLElement>('#announcer');
  const sleepScreen = createSleepScreen(palette, () => wake());

  const isPlaying = (): boolean => game.view().state === 'playing' && !asleep;
  // Input listens first, so the key that starts a Run never also drops an item.
  const input = attachInput({ canvas, toLogicalX: r.toLogicalX, target: game, isPlaying });

  function sleep(): void {
    if (asleep) return;
    asleep = true;
    game.setPaused(true);
    input.release(); // a held key or a finger on the jar must not drop once they wake
    synth.setAsleep(true);
    music.setAsleep(true);
    settings?.setLight(true);
    sleepScreen.show();
  }

  function wake(): void {
    if (!asleep || !sleepScreen.open) return;
    settings?.setLight(false);
    // The pumpkins glow from within as the page clears.
    r.lightUp(performance.now() + (isCalm() ? 0 : SLEEP_FADE_MS * 0.5));
    sleepScreen.hide(() => {
      asleep = false;
      synth.setAsleep(false);
      music.setAsleep(false);
      game.setPaused(false);
      const state = game.view().state;
      if (state === 'playing') {
        // Focus would return to the Light mode toggle; give it to the page so Space drops.
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        if (announcer !== null) announcer.textContent = 'The pumpkins are awake. The game continues.';
      } else if (state === 'title') {
        // The round has not started: back to the Start screen, ready to play.
        document.querySelector<HTMLButtonElement>('#start-button')?.focus({ preventScroll: true });
      }
    });
  }

  // Enter or Space starts from the title screen even if the Start button lost focus.
  window.addEventListener('keydown', (e) => {
    if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    if (e.target instanceof Element && e.target.closest('button, a, input, dialog')) return;
    if (game.view().state !== 'title' || asleep || !ready) return;
    e.preventDefault();
    startRun();
  });

  const persist = (): void => saveBest(storage, game.view().best);
  window.addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => {
    const isHidden = document.visibilityState === 'hidden';
    synth.setHidden(isHidden);
    music.setHidden(isHidden);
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
    Object.assign(window, { __jom: { count: () => physics.count, view: () => game.view() } });
  }

  hud.setScore(0, bestAtRunStart, false);
  hud.setNext(game.view().next);

  let lineWasReached = false;
  const loop = (now: number): void => {
    stress(now);
    game.frame(now);
    const view = game.view();
    const lineReached = view.state === 'playing' && !view.paused && view.warning;
    const dangerProgress = lineReached && view.doomProgress >= DANGER_FROM ? view.doomProgress : 0;
    // The warning toll starts at the line; the heartbeat waits so ordinary drops do not drive it.
    synth.danger(dangerProgress, lineReached && !lineWasReached);
    lineWasReached = lineReached;
    r.draw(view, now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  // Hand over from the loading skeleton once the first frame is on screen and the fonts are in,
  // then play the entrances, so they are seen rather than hidden under the skeleton.
  void whenReady().then(() => {
    refit(); // the fonts may have changed the header height
    revealApp();
    ready = true;
    if (game.view().state === 'title') startScreen.show(bestAtRunStart);
    enterAll(document.querySelectorAll('.topbar, .hud, .guide'), 90);
    guide.intro();
  });
}

try {
  boot();
} catch (err) {
  showFatal('Jack O’ Merge could not start. Please reload the page.');
  throw err;
}
