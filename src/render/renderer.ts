// Canvas renderer. Draws in logical 480 x 720 units; the canvas is scaled to fit the screen.
import type { Level } from '../engine/items';
import { radiusFor } from '../engine/items';
import type { GameView } from '../game';
import { JAR } from '../physics/jar';
import { css, mix, type Palette, type Rgb } from './palette';

export interface Renderer {
  /** Re-fits the canvas to the space available (Req 8.8, 9.4). */
  resize(): void;
  draw(view: GameView, nowMs: number): void;
  /** Viewport clientX -> logical x. */
  toLogicalX(clientX: number): number;
}

/** Device pixel ratio cap (Req 9.4). */
const MAX_DPR = 2;
const ASPECT = JAR.height / JAR.width;

/** Temporary flat colors per level; replaced by procedural art in task 8. */
function levelColor(p: Palette, level: Level): Rgb {
  switch (level) {
    case 1: return mix(p.pumpkin, p.void, 0.45);
    case 2: return mix(p.ecto, p.primary, 0.5);
    case 3: return mix(p.pumpkin, p.text, 0.45);
    case 4: return p.pumpkin;
    case 5: return mix(p.pumpkin, p.danger, 0.3);
    case 6: return p.ecto;
    case 7: return mix(p.text, p.glow, 0.25);
    case 8: return mix(p.text, p.pumpkin, 0.2);
  }
}

export function createRenderer(canvas: HTMLCanvasElement, palette: Palette): Renderer {
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Canvas 2D is not available');
  let scale = 1;

  const resize = (): void => {
    const parent = canvas.parentElement ?? document.body;
    const top = canvas.getBoundingClientRect().top + window.scrollY;
    const availW = Math.max(200, parent.clientWidth);
    // Leave room for #app's bottom padding so the page never scrolls.
    const availH = Math.max(300, window.innerHeight - top - 40);
    const cssW = Math.floor(Math.min(availW, availH / ASPECT, JAR.width * 1.5));
    const cssH = Math.floor(cssW * ASPECT);
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    scale = canvas.width / JAR.width;
  };

  const drawJar = (): void => {
    ctx.fillStyle = css(palette.deep);
    ctx.fillRect(JAR.left, JAR.rimY, JAR.right - JAR.left, JAR.floor - JAR.rimY);
    ctx.strokeStyle = css(palette.border);
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(JAR.left - 3, JAR.rimY);
    ctx.lineTo(JAR.left - 3, JAR.floor + 3);
    ctx.lineTo(JAR.right + 3, JAR.floor + 3);
    ctx.lineTo(JAR.right + 3, JAR.rimY);
    ctx.stroke();
  };

  const drawDoomLine = (view: GameView, nowMs: number): void => {
    // Smooth 1 Hz pulse while in danger: well under the 3 flashes per second limit (Req 6.4, 7.6).
    const pulse = view.warning ? 0.55 + 0.45 * Math.sin((nowMs / 1000) * Math.PI * 2) : 0;
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = view.warning ? 3 : 2;
    ctx.strokeStyle = css(palette.danger, view.warning ? 0.5 + 0.5 * pulse : 0.45);
    ctx.beginPath();
    ctx.moveTo(JAR.left, JAR.doomY);
    ctx.lineTo(JAR.right, JAR.doomY);
    ctx.stroke();
    ctx.restore();
  };

  const drawCircleItem = (level: Level, x: number, y: number, alpha = 1): void => {
    const r = radiusFor(level);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = css(levelColor(palette, level));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = css(palette.void, 0.6);
    ctx.stroke();
    ctx.fillStyle = css(palette.void);
    ctx.font = `600 ${Math.max(12, r * 0.8)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(level), x, y + 1);
    ctx.globalAlpha = 1;
  };

  const drawDropper = (view: GameView): void => {
    ctx.save();
    ctx.setLineDash([4, 10]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = css(palette.glow, 0.25);
    ctx.beginPath();
    ctx.moveTo(view.dropperX, JAR.dropY + radiusFor(view.current));
    ctx.lineTo(view.dropperX, JAR.floor);
    ctx.stroke();
    ctx.restore();
    drawCircleItem(view.current, view.dropperX, JAR.dropY, view.canDrop ? 1 : 0.5);
  };

  const drawOverlayText = (title: string, hint: string): void => {
    ctx.fillStyle = css(palette.void, 0.72);
    ctx.fillRect(0, 0, JAR.width, JAR.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = css(palette.glow);
    ctx.font = `64px 'Pirata One', serif`;
    ctx.fillText(title, JAR.width / 2, JAR.height / 2 - 30);
    ctx.fillStyle = css(palette.text);
    ctx.font = `600 18px Inter, system-ui, sans-serif`;
    ctx.fillText(hint, JAR.width / 2, JAR.height / 2 + 30);
  };

  const draw = (view: GameView, nowMs: number): void => {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = css(palette.void);
    ctx.fillRect(0, 0, JAR.width, JAR.height);
    drawJar();
    drawDoomLine(view, nowMs);
    for (const it of view.items) drawCircleItem(it.level, it.x, it.y);
    if (view.state === 'playing') drawDropper(view);
    // Temporary overlays; replaced by the DOM start screen and dialog in task 9.
    if (view.state === 'title') drawOverlayText('Jack-o-Merge', 'Click, tap, or press Enter to start');
    if (view.state === 'over') drawOverlayText('Game over', `Score ${view.score}. Click or press Enter`);
  };

  const toLogicalX = (clientX: number): number => {
    const rect = canvas.getBoundingClientRect();
    return rect.width > 0 ? ((clientX - rect.left) / rect.width) * JAR.width : JAR.width / 2;
  };

  resize();
  return { resize, draw, toLogicalX };
}
