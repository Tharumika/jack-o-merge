// The merge guide: the whole chain from Seed to Harvest Moon, with the points each merge
// scores. Tiers above the droppable four start locked each Run and light up the first time
// they are made, with a toast over the jar and an announcement for screen readers.
import { ITEMS, MAX_LEVEL, type Level } from '../engine/items';
import { mergePoints } from '../engine/merge';
import { icon } from '../icons';
import type { SpriteCache } from '../render/itemArt';
import { enter, enterAll, play, popIn } from './motion';
import { paintSprite } from './sprites';

/** Levels 1 to 4 come from the dropper, so they are known from the start (Req 3.1). */
const DROPPABLE = 4;
const TOAST_MS = 2400;

export interface Guide {
  /** A new Run: lock the upper tiers again. */
  reset(): void;
  /**
   * Marks `level` as made this Run. Returns true the first time an upper tier is reached,
   * which also lights up its entry and shows a toast.
   */
  reach(level: Level): boolean;
  /** Highest level made or dropped this Run. */
  top(): Level;
  /** Redraws the art, e.g. after the sprite cache was rebuilt. */
  refresh(): void;
  /** Staggered entrance for the guide rows. */
  intro(): void;
}

interface Row {
  readonly li: HTMLLIElement;
  readonly art: HTMLCanvasElement;
  readonly state: HTMLElement;
  readonly status: HTMLElement;
}

export function createGuide(
  list: HTMLOListElement | null,
  toasts: HTMLElement | null,
  announcer: HTMLElement | null,
  sprites: () => SpriteCache,
): Guide {
  const rows: Row[] = [];
  let top: Level = DROPPABLE;

  // Smaller tiers are drawn smaller, so the guide shows the growth too.
  const fillFor = (level: Level): number => ITEMS[level - 1].radius * 1.1 / (0.55 + (0.45 * (level - 1)) / (MAX_LEVEL - 1));

  for (const item of ITEMS) {
    const li = document.createElement('li');
    li.className = 'guide-item';
    const art = document.createElement('canvas');
    art.className = 'guide-art';
    art.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.className = 'guide-text';
    const name = document.createElement('span');
    name.className = 'guide-name';
    name.textContent = item.name;
    const sub = document.createElement('span');
    sub.className = 'guide-sub';
    sub.textContent = item.level === 1 ? 'Where it starts' : `+${mergePoints(item.level)} points`;
    const status = document.createElement('span');
    status.className = 'visually-hidden';
    text.append(name, sub, status);
    const state = document.createElement('span');
    state.className = 'guide-state';
    li.append(art, text, state);
    list?.append(li);
    rows.push({ li, art, state, status });
  }

  const setRow = (level: Level, reached: boolean): void => {
    const row = rows[level - 1];
    row.li.classList.toggle('is-locked', !reached);
    row.li.classList.toggle('is-reached', reached && level > DROPPABLE);
    if (level <= DROPPABLE) {
      row.status.textContent = 'Drops from the spider.';
      row.state.replaceChildren();
    } else {
      // A lock or a sparkle, plus status text: the state never depends on color alone.
      row.status.textContent = reached ? 'Reached this run.' : 'Not reached yet.';
      row.state.replaceChildren(icon(reached ? 'sparkles' : 'lock'));
    }
  };

  const markTop = (): void => {
    rows.forEach((row, i) => row.li.classList.toggle('is-top', i + 1 === top && top > DROPPABLE));
  };

  const draw = (): void => {
    const cache = sprites();
    rows.forEach((row, i) => paintSprite(row.art, cache, (i + 1) as Level, 40, fillFor((i + 1) as Level)));
  };

  const toast = (level: Level): void => {
    if (toasts === null) return;
    const el = document.createElement('div');
    el.className = 'toast';
    const art = document.createElement('canvas');
    art.setAttribute('aria-hidden', 'true');
    const words = document.createElement('span');
    const kicker = document.createElement('span');
    kicker.className = 'toast-kicker';
    kicker.textContent = 'New tier';
    const name = document.createElement('span');
    name.className = 'toast-name';
    name.textContent = ITEMS[level - 1].name;
    words.append(kicker, name);
    el.append(art, words);
    toasts.replaceChildren(el);
    paintSprite(art, sprites(), level, 48);
    play(
      el,
      [
        { opacity: 0, transform: 'translateY(-16px) scale(0.85)' },
        { opacity: 1, transform: 'translateY(0) scale(1.04)', offset: 0.55 },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    popIn(art, 120);
    window.setTimeout(() => {
      const out = play(el, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 320, fill: 'forwards' });
      if (out === null) el.remove();
      else out.addEventListener('finish', () => el.remove());
    }, TOAST_MS);
  };

  const reset = (): void => {
    top = DROPPABLE;
    for (let level = 1; level <= MAX_LEVEL; level++) setRow(level as Level, level <= DROPPABLE);
    markTop();
    toasts?.replaceChildren();
  };

  reset();
  draw();

  return {
    reset,
    reach(level) {
      if (level <= top) return false;
      // A merge creates one level at a time, so every tier between is reached too.
      for (let l = top + 1; l <= level; l++) setRow(l as Level, true);
      top = level;
      markTop();
      const row = rows[level - 1].li;
      row.classList.remove('just-reached');
      void row.offsetWidth; // restart the burst animation
      row.classList.add('just-reached');
      popIn(rows[level - 1].art);
      toast(level);
      if (announcer !== null) announcer.textContent = `New tier: ${ITEMS[level - 1].name}.`;
      return true;
    },
    top: () => top,
    refresh: draw,
    intro() {
      enterAll(rows.map((r) => r.li), 45, 120);
      const foot = list?.parentElement?.querySelector('.guide-foot');
      if (foot) enter(foot, 120 + 45 * rows.length);
    },
  };
}
