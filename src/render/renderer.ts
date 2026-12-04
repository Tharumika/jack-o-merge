// Canvas renderer. Draws in logical 480 x 720 units; the canvas is scaled to fit the screen.
import { radiusFor, type Level } from '../engine/items';
import { DOOM_HOLD_MS } from '../engine/gameOver';
import { DANGER_FROM, type GameView } from '../game';
import { GAME_ICONS } from '../icons/gameIcons';
import { LUCIDE } from '../icons/lucide';
import { JAR } from '../physics/jar';
import { createSpriteCache, type SpriteCache } from './itemArt';
import type { Effects } from './particles';
import { css, mix, type Palette, type Rgb } from './palette';
import { createBats, paintScene } from './scene';

export interface RenderMode {
  /** Bats, candle flicker, marching danger dashes, and the wake-up glow (off for reduced motion). */
  readonly decor: boolean;
}

export interface Renderer {
  /** Re-fits the canvas to the space available (Req 8.8, 9.4). */
  resize(): void;
  draw(view: GameView, nowMs: number): void;
  /** Viewport clientX -> logical x. */
  toLogicalX(clientX: number): number;
  setMode(mode: RenderMode): void;
  /** The pumpkins wake up: each one glows from within once, like a candle catching. */
  lightUp(nowMs: number): void;
  /** Current sprites, shared with the HUD preview and the merge guide. */
  sprites(): SpriteCache;
}

/** Device pixel ratio cap (Req 9.4). */
const MAX_DPR = 2;
const ASPECT = JAR.height / JAR.width;
/** The spider that lowers each item: "Hanging spider" by Lorc (CC BY 3.0), 32 units tall. */
const SPIDER = new Path2D(GAME_ICONS['hanging-spider'].d);
const SPIDER_SCALE = 32 / 512;
/** Outline of Lucide's skull (24 x 24 grid), for the doom-line badge. */
const SKULL = new Path2D(LUCIDE.skull[1][1].d);
/** The wake-up glow: it swells for WAKE_RISE_MS, then fades out by WAKE_MS. */
const WAKE_MS = 1500;
const WAKE_RISE_MS = 350;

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
  let mode: RenderMode = { decor: true };
  let sprites = createSpriteCache(p, px, true);
  let wokeAt = -Infinity;
  const background = document.createElement('canvas');
  const bats = createBats(p);

  const paintBackground = (): void => {
    background.width = canvas.width;
    background.height = canvas.height;
    const b = background.getContext('2d');
    if (b === null) return;
    b.setTransform(px, 0, 0, px, 0, 0);
    paintScene(b, p, true, px);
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
    sprites = createSpriteCache(p, px, true);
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

  /** 0 when safe, else how far the danger cues have progressed, 0..1. */
  const dangerOf = (view: GameView): number =>
    view.state === 'playing' && view.doomProgress >= DANGER_FROM ? (view.doomProgress - DANGER_FROM) / (1 - DANGER_FROM) : 0;

  /** Smooth 1 Hz pulse, far below the 3 flashes per second limit (Req 6.4, 7.6). */
  const pulseAt = (nowMs: number): number => (mode.decor ? 0.5 + 0.5 * Math.sin((nowMs / 1000) * Math.PI * 2) : 0.5);

  const drawDoomLine = (view: GameView, nowMs: number): void => {
    const d = dangerOf(view);
    const pulse = pulseAt(nowMs);
    // Warm pumpkin when calm; it heats toward the danger color as the timer runs.
    const color = d > 0 ? mix(p.pumpkin, p.danger, 0.4 + 0.6 * d) : p.pumpkin;
    ctx.save();
    ctx.setLineDash([12, 9]);
    if (d > 0 && mode.decor) ctx.lineDashOffset = -(nowMs / 1000) * 24;
    ctx.lineWidth = 2.5 + 2 * d;
    ctx.strokeStyle = css(color, d > 0 ? 0.7 + 0.3 * pulse : view.warning ? 0.8 : 0.6);
    ctx.shadowColor = css(color, 0.6);
    ctx.shadowBlur = (4 + 12 * d) * px;
    ctx.beginPath();
    ctx.moveTo(JAR.left + 30, JAR.doomY);
    ctx.lineTo(JAR.right - 4, JAR.doomY);
    ctx.stroke();
    ctx.restore();
  };

  /** A skull badge at the left end of the line; it grows a countdown while in danger. */
  const drawDoomBadge = (view: GameView, nowMs: number): void => {
    const d = dangerOf(view);
    const x = JAR.left + 16;
    const y = JAR.doomY;
    ctx.save();
    if (d > 0) {
      const left = Math.max(0, (1 - view.doomProgress) * (DOOM_HOLD_MS / 1000));
      const label = `${left.toFixed(1)}s`;
      ctx.font = '600 17px Inter, system-ui, sans-serif';
      const w = 30 + ctx.measureText(label).width + 12;
      const grow = mode.decor ? 1 + 0.06 * pulseAt(nowMs) : 1;
      ctx.translate(x, y);
      ctx.scale(grow, grow);
      ctx.shadowColor = css(p.danger, 0.7);
      ctx.shadowBlur = 14 * px;
      ctx.fillStyle = css(p.danger);
      ctx.beginPath();
      ctx.roundRect(-14, -14, w, 28, 14);
      ctx.fill();
      ctx.shadowBlur = 0;
      // --void on --danger is 7.3:1.
      ctx.fillStyle = css(p.void);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 16, 1);
      drawSkull(0, 0, p.void);
    } else {
      ctx.translate(x, y);
      ctx.fillStyle = css(p.deep);
      ctx.strokeStyle = css(p.pumpkin, view.warning ? 0.9 : 0.6);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSkull(0, 0, p.pumpkin);
    }
    ctx.restore();
  };

  /** A small skull centered at (x, y), 16 units wide: Lucide's skull outline, with solid eyes. */
  const drawSkull = (x: number, y: number, color: Rgb): void => {
    ctx.save();
    ctx.translate(x - 8, y - 8.5);
    ctx.scale(16 / 24, 16 / 24);
    ctx.strokeStyle = css(color);
    ctx.fillStyle = css(color);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(SKULL);
    for (const cx of [9, 15]) {
      ctx.beginPath();
      ctx.arc(cx, 12, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  /** Dashed outlines on the items that are above the line while the danger cues run. */
  const drawCulprits = (view: GameView, nowMs: number): void => {
    const d = dangerOf(view);
    if (d === 0) return;
    ctx.save();
    ctx.setLineDash([6, 6]);
    if (mode.decor) ctx.lineDashOffset = (nowMs / 1000) * 18;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = css(p.danger, 0.65 + 0.35 * pulseAt(nowMs));
    for (const it of view.items) {
      if (it.y - it.radius >= JAR.doomY) continue;
      ctx.beginPath();
      ctx.arc(it.x, it.y, it.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  /** Red edges that deepen as the doom timer runs out. */
  const drawVignette = (view: GameView, nowMs: number): void => {
    const d = dangerOf(view);
    if (d === 0) return;
    const a = (0.12 + 0.28 * d) * (0.75 + 0.25 * pulseAt(nowMs));
    const g = ctx.createRadialGradient(JAR.width / 2, JAR.height / 2, JAR.height * 0.3, JAR.width / 2, JAR.height / 2, JAR.height * 0.75);
    g.addColorStop(0, css(p.danger, 0));
    g.addColorStop(1, css(p.danger, a));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, JAR.width, JAR.height);
  };

  /** Where the current item would come to rest if dropped straight down now. */
  const landingY = (view: GameView, r: number): number => {
    let y = JAR.floor - r;
    for (const it of view.items) {
      const reach = it.radius + r;
      const dx = Math.abs(it.x - view.dropperX);
      if (dx < reach) y = Math.min(y, it.y - Math.sqrt(reach * reach - dx * dx));
    }
    return Math.max(JAR.dropY, y);
  };

  const drawDropper = (view: GameView): void => {
    const r = radiusFor(view.current);
    const x = view.dropperX;
    const land = landingY(view, r);
    ctx.save();
    // A soft beam down to the landing spot.
    const beam = ctx.createLinearGradient(0, JAR.dropY, 0, land);
    beam.addColorStop(0, css(p.glow, view.canDrop ? 0.12 : 0.05));
    beam.addColorStop(1, css(p.glow, 0.02));
    ctx.fillStyle = beam;
    ctx.fillRect(x - r * 0.55, JAR.dropY, r * 1.1, Math.max(0, land - JAR.dropY));
    ctx.lineCap = 'round';
    ctx.setLineDash([4, 10]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = css(p.glow, view.canDrop ? 0.3 : 0.12);
    ctx.beginPath();
    ctx.moveTo(x, JAR.dropY + r + 4);
    ctx.lineTo(x, land - r);
    ctx.stroke();
    // The landing ghost: a dashed outline of the item where it will settle.
    if (land - JAR.dropY > r * 2) {
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = css(p.glow, view.canDrop ? 0.45 : 0.18);
      ctx.beginPath();
      ctx.arc(x, land, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Silk from the spider to the item.
    ctx.setLineDash([]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = css(p.muted, 0.6);
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.lineTo(x, JAR.dropY - r);
    ctx.stroke();
    ctx.restore();
    // The spider itself, pale against the night.
    ctx.save();
    ctx.translate(x - 16, -1);
    ctx.scale(SPIDER_SCALE, SPIDER_SCALE);
    ctx.fillStyle = css(mix(p.muted, p.text, 0.3), 0.9);
    ctx.fill(SPIDER);
    ctx.restore();
    drawItem(view.current, x, JAR.dropY, 0, view.canDrop ? 1 : 0.55);
  };

  const drawHalos = (view: GameView, nowMs: number): void => {
    if (!sprites.glow) return;
    const t = nowMs / 1000;
    for (const it of view.items) {
      const halo = sprites.halo(it.level);
      if (halo === null) continue;
      // Candle flicker: two slow, small waves (under 2 Hz, a few percent of brightness).
      const flicker = mode.decor ? 0.82 + 0.1 * Math.sin(t * 4 + it.id) + 0.06 * Math.sin(t * 11 + it.id * 1.7) : 0.85;
      ctx.globalAlpha = flicker;
      ctx.drawImage(halo.canvas, it.x - halo.half, it.y - halo.half, halo.half * 2, halo.half * 2);
    }
    ctx.globalAlpha = 1;
  };

  /**
   * Warm candlelight inside every item, and the waiting one, for a moment after waking. One
   * swell and a slow fade, so it reads as a glow catching, never as a flash.
   */
  const drawWakeGlow = (view: GameView, nowMs: number): void => {
    const t = nowMs - wokeAt;
    if (!mode.decor || t < 0 || t > WAKE_MS) return;
    const k = t < WAKE_RISE_MS ? 1 - (1 - t / WAKE_RISE_MS) ** 2 : (1 - (t - WAKE_RISE_MS) / (WAKE_MS - WAKE_RISE_MS)) ** 2;
    const flame = mix(p.pumpkin, p.text, 0.35);
    const glowAt = (x: number, y: number, r: number): void => {
      const g = ctx.createRadialGradient(x, y + r * 0.15, 0, x, y, r * 2);
      g.addColorStop(0, css(flame, 0.8 * k));
      g.addColorStop(0.4, css(p.pumpkin, 0.45 * k));
      g.addColorStop(1, css(p.pumpkin, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 2, 0, Math.PI * 2);
      ctx.fill();
    };
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const it of view.items) glowAt(it.x, it.y, it.radius);
    if (view.state === 'playing') glowAt(view.dropperX, JAR.dropY, radiusFor(view.current));
    ctx.restore();
  };

  const draw = (view: GameView, nowMs: number): void => {
    const shake = effects.shakeOffset(nowMs);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = css(p.void);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(background, shake.x * px, shake.y * px);
    ctx.setTransform(px, 0, 0, px, shake.x * px, shake.y * px);
    bats.draw(ctx, nowMs, mode.decor);
    ctx.save();
    ctx.beginPath();
    ctx.rect(JAR.left, JAR.rimY, JAR.right - JAR.left, JAR.floor - JAR.rimY);
    ctx.clip();
    effects.drawFog(ctx, nowMs);
    ctx.restore();
    drawHalos(view, nowMs);
    drawDoomLine(view, nowMs);
    for (const it of view.items) {
      const pop = effects.pop(it.id, nowMs);
      drawItem(it.level, it.x, it.y, it.angle, pop.alpha, pop.scale);
    }
    drawCulprits(view, nowMs);
    effects.drawOver(ctx, nowMs, drawItem);
    if (view.state === 'playing') drawDropper(view);
    drawWakeGlow(view, nowMs);
    drawDoomBadge(view, nowMs);
    ctx.setTransform(px, 0, 0, px, 0, 0);
    drawVignette(view, nowMs);
  };

  const toLogicalX = (clientX: number): number => {
    const rect = canvas.getBoundingClientRect();
    return rect.width > 0 ? ((clientX - rect.left) / rect.width) * JAR.width : JAR.width / 2;
  };

  const setMode = (m: RenderMode): void => {
    mode = m;
  };

  const lightUp = (nowMs: number): void => {
    wokeAt = nowMs;
  };

  resize();
  return { resize, draw, toLogicalX, setMode, lightUp, sprites: () => sprites };
}
