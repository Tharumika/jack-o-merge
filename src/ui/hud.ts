// Score, best score, and the Next_Item preview (Req 3.2, 5.1, 5.4).
import { nameFor, radiusFor, type Level } from '../engine/items';
import type { SpriteCache } from '../render/itemArt';
import { countUp, isCalm, pop, popIn } from './motion';
import { paintSprite } from './sprites';

export interface Hud {
  setScore(score: number, best: number, isNewBest: boolean): void;
  setNext(level: Level): void;
  /** Redraws the preview, e.g. after the sprite cache was rebuilt. */
  refresh(): void;
}

/** CSS size of the preview canvas on wide screens. */
const PREVIEW_PX = 64;
/** Level 4 (the largest possible next item) fills the preview; smaller items look smaller. */
const PREVIEW_FILL_RADIUS = radiusFor(4) * 1.12;

export function createHud(sprites: () => SpriteCache): Hud {
  const scoreEl = document.querySelector<HTMLElement>('#score');
  const scoreStat = scoreEl?.closest('.stat') ?? null;
  const bestEl = document.querySelector<HTMLElement>('#best');
  const badge = document.querySelector<HTMLElement>('#best-badge');
  const nameEl = document.querySelector<HTMLElement>('#next-name');
  const preview = document.querySelector<HTMLCanvasElement>('#next-preview');
  let next: Level = 1;
  let shown = 0;
  let lastBest = -1;
  let wasNewBest = false;

  const drawPreview = (): void => {
    if (preview !== null) paintSprite(preview, sprites(), next, PREVIEW_PX, PREVIEW_FILL_RADIUS);
  };

  /** Gains this close together share one chip, so a merge chain shows one growing total. */
  const GAIN_JOIN_MS = 350;
  let chip: HTMLElement | null = null;
  let chipSum = 0;
  let chipAt = -Infinity;

  /** "+N" that floats up beside the score. CSS hides it in calm mode and on phones. */
  const floatGain = (gain: number): void => {
    if (scoreStat === null || isCalm()) return;
    const now = performance.now();
    if (chip !== null && now - chipAt < GAIN_JOIN_MS) {
      chipSum += gain;
      chip.textContent = `+${chipSum}`;
      return;
    }
    chip?.remove();
    const el = document.createElement('span');
    el.className = 'score-gain';
    el.setAttribute('aria-hidden', 'true');
    el.textContent = `+${gain}`;
    const drop = (): void => {
      el.remove();
      if (chip === el) chip = null;
    };
    el.addEventListener('animationend', drop);
    window.setTimeout(drop, 1200); // in case animationend never fires
    scoreStat.append(el);
    chip = el;
    chipSum = gain;
    chipAt = now;
  };

  return {
    setScore(score, best, isNewBest) {
      if (scoreEl !== null && score !== shown) {
        if (score > shown) {
          floatGain(score - shown);
          countUp(scoreEl, shown, score);
          pop(scoreEl, 1.12);
        } else {
          countUp(scoreEl, score, score); // a new Run: jump straight to 0
        }
        shown = score;
      }
      if (bestEl !== null && best !== lastBest) {
        bestEl.textContent = String(best);
        lastBest = best;
      }
      bestEl?.classList.toggle('is-new-best', isNewBest);
      if (badge !== null) {
        badge.hidden = !isNewBest;
        if (isNewBest && !wasNewBest) popIn(badge);
      }
      wasNewBest = isNewBest;
    },
    setNext(level) {
      const changed = level !== next;
      next = level;
      if (nameEl !== null) nameEl.textContent = nameFor(level);
      drawPreview();
      if (changed && preview !== null) popIn(preview);
    },
    refresh: drawPreview,
  };
}
