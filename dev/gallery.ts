// Dev-only page that draws every item level, with and without glow, for visual review.
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/pirata-one/400.css';
import '../src/styles/tokens.css';
import '../src/styles/base.css';
import { ITEMS, MAX_LEVEL, type Level } from '../src/engine/items';
import { createSpriteCache } from '../src/render/itemArt';
import { css, readPalette } from '../src/render/palette';

const canvas = document.querySelector<HTMLCanvasElement>('#gallery');
const ctx = canvas?.getContext('2d');
if (canvas && ctx) {
  const p = readPalette();
  const px = Math.min(window.devicePixelRatio || 1, 2);
  const cell = 250;
  const width = cell * 4;
  const height = cell * 4 + 40;
  canvas.width = width * px;
  canvas.height = height * px;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(px, 0, 0, px, 0, 0);
  ctx.fillStyle = css(p.deep);
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.font = '600 16px Inter, system-ui, sans-serif';

  [true, false].forEach((glow, row) => {
    const sprites = createSpriteCache(p, px, glow);
    for (let i = 1; i <= MAX_LEVEL; i++) {
      const level = i as Level;
      const s = sprites.get(level);
      const col = (i - 1) % 4;
      const line = row * 2 + Math.floor((i - 1) / 4);
      const cx = col * cell + cell / 2;
      const cy = line * cell + cell / 2 + 10;
      ctx.drawImage(s.canvas, cx - s.half, cy - s.half, s.half * 2, s.half * 2);
      ctx.fillStyle = css(p.text);
      ctx.fillText(`${level}. ${ITEMS[i - 1].name}`, cx, line * cell + cell - 4);
    }
  });
}
