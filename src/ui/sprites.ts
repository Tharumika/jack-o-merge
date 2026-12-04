// Draws an item sprite into a small DOM canvas (HUD preview, merge guide, toasts, dialog).
import { radiusFor, type Level } from '../engine/items';
import type { SpriteCache } from '../render/itemArt';

/**
 * Paints `level` into `canvas`, sized `cssPx` square. `fill` is the logical radius that fills
 * the canvas, so a smaller level can be drawn smaller than a larger one.
 */
export function paintSprite(canvas: HTMLCanvasElement, sprites: SpriteCache, level: Level, cssPx: number, fill = radiusFor(level) * 1.1): void {
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // The stylesheet sets the canvas size (it changes on phones); `cssPx` is the fallback.
  const size = Math.round((canvas.clientWidth || cssPx) * dpr);
  if (canvas.width !== size) canvas.width = canvas.height = size;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const s = sprites.get(level);
  const k = size / 2 / fill; // device px per logical unit
  const half = s.half * k;
  ctx.drawImage(s.canvas, size / 2 - half, size / 2 - half, half * 2, half * 2);
}
