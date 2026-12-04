// Canvas renderer. Draws in logical 480 x 720 units; the canvas is scaled to fit the screen.
import { radiusFor, type Level } from '../engine/items';
import type { GameView } from '../game';
import { JAR } from '../physics/jar';
import { createSpriteCache, type SpriteCache } from './itemArt';
import type { Effects } from './particles';
import { css, mix, type Palette } from './palette';

export interface Renderer {
  /** Re-fits the canvas to the space available (Req 8.8, 9.4). */
  resize(): void;
  draw(view: GameView, nowMs: number): void;
  /** Viewport clientX -> logical x. */
  toLogicalX(clientX: number): number;
  /** Glow on or off (off in Plain mode, Req 7.2). Rebuilds the sprite cache. */
  setGlow(on: boolean): void;
  /** Current sprites, shared with the HUD preview. */
  sprites(): SpriteCache;
}

/** Device pixel ratio cap (Req 9.4). */
const MAX_DPR = 2;
const ASPECT = JAR.height / JAR.width;

/**
 * @param fitTo element whose width (and space below its top edge) the canvas fits into.
 */
export function createRenderer(
  canvas: HTMLCanvasElement,
  palette: Palette,
  fitTo: HTMLElement,
  effects: Effects,
): Renderer {
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Canvas 2D is not available');
  const p = palette;
  let px = 1; // device pixels per logical unit
  let glow = true;
  let sprites = createSpriteCache(p, px, glow);
  const background = document.createElement('canvas');

  const paintBackground = (): void => {
    background.width = canvas.width;
    background.height = canvas.height;
    const b = background.getContext('2d');
    if (b === null) return;
    b.setTransform(px, 0, 0, px, 0, 0);
    b.fillStyle = css(p.void);
    b.fillRect(0, 0, JAR.width, JAR.height);

    // Faint violet moonlight from above.
    const sky = b.createRadialGradient(JAR.width / 2, -60, 20, JAR.width / 2, -60, JAR.height * 0.9);
    sky.addColorStop(0, css(p.primary, 0.16));
    sky.addColorStop(1, css(p.primary, 0));
    b.fillStyle = sky;
    b.fillRect(0, 0, JAR.width, JAR.height);

    // Jar interior: darker near the rim, candle-warm at the floor.
    const inside = b.createLinearGradient(0, JAR.rimY, 0, JAR.floor);
    inside.addColorStop(0, css(mix(p.deep, p.void, 0.5)));
    inside.addColorStop(1, css(p.deep));
    b.fillStyle = inside;
    b.fillRect(JAR.left, JAR.rimY, JAR.right - JAR.left, JAR.floor - JAR.rimY);
    const candle = b.createRadialGradient(JAR.width / 2, JAR.floor + 40, 10, JAR.width / 2, JAR.floor + 40, 300);
    candle.addColorStop(0, css(p.pumpkin, 0.12));
    candle.addColorStop(1, css(p.pumpkin, 0));
    b.fillStyle = candle;
    b.fillRect(JAR.left, JAR.rimY, JAR.right - JAR.left, JAR.floor - JAR.rimY);

    // Glass walls with a flared lip.
    b.lineJoin = 'round';
    b.lineCap = 'round';
    b.lineWidth = 6;
    b.strokeStyle = css(p.border);
    if (glow) {
      b.shadowColor = css(p.primary, 0.45);
      b.shadowBlur = 14 * px;
    }
    b.beginPath();
    b.moveTo(JAR.left - 14, JAR.rimY - 4);
    b.quadraticCurveTo(JAR.left - 3, JAR.rimY, JAR.left - 3, JAR.rimY + 16);
    b.lineTo(JAR.left - 3, JAR.floor - 10);
    b.quadraticCurveTo(JAR.left - 3, JAR.floor + 3, JAR.left + 10, JAR.floor + 3);
    b.lineTo(JAR.right - 10, JAR.floor + 3);
    b.quadraticCurveTo(JAR.right + 3, JAR.floor + 3, JAR.right + 3, JAR.floor - 10);
    b.lineTo(JAR.right + 3, JAR.rimY + 16);
    b.quadraticCurveTo(JAR.right + 3, JAR.rimY, JAR.right + 14, JAR.rimY - 4);
    b.stroke();
    b.shadowBlur = 0;
  };

  const resize = (): void => {
    const top = fitTo.getBoundingClientRect().top + window.scrollY;
    const availW = Math.max(200, fitTo.clientWidth);
    // Leave room for #app's bottom padding so the page never scrolls.
    const availH = Math.max(300, window.innerHeight - top - 24);
    const cssW = Math.floor(Math.min(availW, availH / ASPECT, JAR.width * 1.5));
    const cssH = Math.floor(cssW * ASPECT);
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    px = canvas.width / JAR.width;
    sprites = createSpriteCache(p, px, glow);
    paintBackground();
  };

  const drawItem = (level: Level, x: number, y: number, angle: number, alpha = 1, scale = 1): void => {
    const s = sprites.get(level);
    const h = s.half * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (angle !== 0) ctx.rotate(angle);
    ctx.drawImage(s.canvas, -h, -h, h * 2, h * 2);
    ctx.restore();
  };

  const drawDoomLine = (view: GameView, nowMs: number): void => {
    // Smooth 1 Hz pulse while in danger, far below the 3 flashes per second limit (Req 6.4, 7.6).
    const pulse = view.warning ? 0.5 + 0.5 * Math.sin((nowMs / 1000) * Math.PI * 2) : 0;
    const danger = view.warning ? 0.45 + 0.35 * view.doomProgress + 0.2 * pulse : 0.35;
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2 + (view.warning ? 2 * view.doomProgress : 0);
    ctx.strokeStyle = css(p.danger, danger);
    if (glow && view.warning) {
      ctx.shadowColor = css(p.danger, 0.6);
      ctx.shadowBlur = 10 * px * view.doomProgress;
    }
    ctx.beginPath();
    ctx.moveTo(JAR.left, JAR.doomY);
    ctx.lineTo(JAR.right, JAR.doomY);
    ctx.stroke();
    ctx.restore();
  };

  const drawDropper = (view: GameView): void => {
    const r = radiusFor(view.current);
    ctx.save();
    ctx.lineCap = 'round';
    // Thread the item hangs from.
    ctx.lineWidth = 2;
    ctx.strokeStyle = css(p.muted, 0.5);
    ctx.beginPath();
    ctx.moveTo(view.dropperX, 0);
    ctx.lineTo(view.dropperX, JAR.dropY - r);
    ctx.stroke();
    // Aim guide down to the floor.
    ctx.setLineDash([4, 10]);
    ctx.strokeStyle = css(p.glow, view.canDrop ? 0.28 : 0.12);
    ctx.beginPath();
    ctx.moveTo(view.dropperX, JAR.dropY + r + 4);
    ctx.lineTo(view.dropperX, JAR.floor);
    ctx.stroke();
    ctx.restore();
    drawItem(view.current, view.dropperX, JAR.dropY, 0, view.canDrop ? 1 : 0.55);
  };

  const draw = (view: GameView, nowMs: number): void => {
    const shake = effects.shakeOffset(nowMs);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = css(p.void);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(background, shake.x * px, shake.y * px);
    ctx.setTransform(px, 0, 0, px, shake.x * px, shake.y * px);
    ctx.save();
    ctx.beginPath();
    ctx.rect(JAR.left, JAR.rimY, JAR.right - JAR.left, JAR.floor - JAR.rimY);
    ctx.clip();
    effects.drawFog(ctx, nowMs);
    ctx.restore();
    drawDoomLine(view, nowMs);
    for (const it of view.items) {
      const pop = effects.pop(it.id, nowMs);
      drawItem(it.level, it.x, it.y, it.angle, pop.alpha, pop.scale);
    }
    effects.drawParticles(ctx, nowMs);
    if (view.state === 'playing') drawDropper(view);
  };

  const toLogicalX = (clientX: number): number => {
    const rect = canvas.getBoundingClientRect();
    return rect.width > 0 ? ((clientX - rect.left) / rect.width) * JAR.width : JAR.width / 2;
  };

  const setGlow = (on: boolean): void => {
    if (on === glow) return;
    glow = on;
    sprites = createSpriteCache(p, px, glow);
    paintBackground();
  };

  resize();
  return { resize, draw, toLogicalX, setGlow, sprites: () => sprites };
}
