// Score, best score, and the Next_Item preview (Req 3.2, 5.1, 5.4).
import { nameFor, radiusFor, type Level } from '../engine/items';
import type { SpriteCache } from '../render/itemArt';

export interface Hud {
  setScore(score: number, best: number, isNewBest: boolean): void;
  setNext(level: Level): void;
  /** Redraws the preview, e.g. after the sprite cache was rebuilt. */
  refresh(): void;
}

/** CSS size of the preview canvas. */
const PREVIEW_PX = 48;
/** Level 4 (the largest possible next item) fills the preview; smaller items look smaller. */
const PREVIEW_FILL_RADIUS = radiusFor(4) * 1.12;

export function createHud(sprites: () => SpriteCache): Hud {
  const scoreEl = document.querySelector<HTMLElement>('#score');
  const bestEl = document.querySelector<HTMLElement>('#best');
  const nameEl = document.querySelector<HTMLElement>('#next-name');
  const preview = document.querySelector<HTMLCanvasElement>('#next-preview');
  const ctx = preview?.getContext('2d') ?? null;
  let next: Level = 1;
  let lastScore = -1;

  const drawPreview = (): void => {
    if (preview === null || ctx === null) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.round(PREVIEW_PX * dpr);
    if (preview.width !== size) {
      preview.width = preview.height = size;
      preview.style.width = preview.style.height = `${PREVIEW_PX}px`;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const s = sprites().get(next);
    const k = size / 2 / PREVIEW_FILL_RADIUS; // device px per logical unit
    const half = s.half * k;
    ctx.drawImage(s.canvas, size / 2 - half, size / 2 - half, half * 2, half * 2);
  };

  return {
    setScore(score, best, isNewBest) {
      if (scoreEl !== null && score !== lastScore) {
        scoreEl.textContent = String(score);
        // Restart the bump animation (CSS disables it for reduced motion and Plain mode).
        scoreEl.classList.remove('bump');
        if (score > 0) {
          void scoreEl.offsetWidth;
          scoreEl.classList.add('bump');
        }
      }
      lastScore = score;
      if (bestEl !== null) {
        bestEl.textContent = String(best);
        bestEl.classList.toggle('is-new-best', isNewBest);
      }
    },
    setNext(level) {
      next = level;
      if (nameEl !== null) nameEl.textContent = nameFor(level);
      drawPreview();
    },
    refresh: drawPreview,
  };
}
