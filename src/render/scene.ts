// The moonlit graveyard behind and around the jar. Painted once per resize into an offscreen
// canvas; only the bats move. Scenery sits at the edges and low in contrast, so the drop path
// and the items stay the clearest things on screen. Colors come from the token palette.
import { GAME_ICONS } from '../icons/gameIcons';
import { JAR } from '../physics/jar';
import { css, mix, type Palette } from './palette';

/** Moon position and size in logical units (top left, clear of the drop path's center). */
export const MOON = { x: 74, y: 54, r: 30 } as const;

/** Deterministic pseudo-random numbers, so the stars and graves never jump between resizes. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Rounded-top headstone with an optional cross on top. */
function headstone(b: CanvasRenderingContext2D, x: number, base: number, w: number, h: number, tilt: number, cross: boolean): void {
  b.save();
  b.translate(x, base);
  b.rotate(tilt);
  b.beginPath();
  if (cross) {
    const t = w * 0.28;
    b.rect(-t / 2, -h, t, h);
    b.rect(-w / 2, -h * 0.72, w, t);
  } else {
    b.moveTo(-w / 2, 0);
    b.lineTo(-w / 2, -h + w / 2);
    b.arc(0, -h + w / 2, w / 2, Math.PI, 0);
    b.lineTo(w / 2, 0);
    b.closePath();
  }
  b.fill();
  b.restore();
}

/** A bare, crooked tree: each branch splits in two until it is a twig. */
function branch(b: CanvasRenderingContext2D, x: number, y: number, angle: number, len: number, width: number, rand: () => number): void {
  if (len < 6 || width < 0.6) return;
  const x2 = x + Math.cos(angle) * len;
  const y2 = y + Math.sin(angle) * len;
  b.lineWidth = width;
  b.beginPath();
  b.moveTo(x, y);
  b.quadraticCurveTo(x + Math.cos(angle + 0.3) * len * 0.5, y + Math.sin(angle + 0.3) * len * 0.5, x2, y2);
  b.stroke();
  const spread = 0.42 + rand() * 0.3;
  branch(b, x2, y2, angle - spread, len * (0.62 + rand() * 0.14), width * 0.66, rand);
  branch(b, x2, y2, angle + spread * 0.8, len * (0.55 + rand() * 0.14), width * 0.62, rand);
}

/**
 * Paints the static scene: sky, stars, moon, graveyard, the glass jar, and a corner cobweb.
 * `glow` adds light halos (off in Plain mode). `b` is already scaled to logical units.
 */
export function paintScene(b: CanvasRenderingContext2D, p: Palette, glow: boolean, px: number): void {
  const W = JAR.width;
  const H = JAR.height;
  const rand = lcg(1031);

  // Sky: a violet night that deepens toward the ground.
  const sky = b.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, css(mix(p.surface, p.primary, 0.18)));
  sky.addColorStop(0.45, css(p.deep));
  sky.addColorStop(1, css(p.void));
  b.fillStyle = sky;
  b.fillRect(0, 0, W, H);

  // Stars: tiny and faint, thinning out lower down.
  for (let i = 0; i < 90; i++) {
    const x = rand() * W;
    const y = rand() ** 1.6 * H * 0.75;
    const r = 0.4 + rand() * 1.1;
    b.fillStyle = css(mix(p.text, p.glow, rand()), 0.25 + rand() * 0.5);
    b.beginPath();
    b.arc(x, y, r, 0, Math.PI * 2);
    b.fill();
  }

  // Moon with a soft halo and a few craters.
  const pale = mix(p.text, p.pumpkin, 0.16);
  if (glow) {
    const halo = b.createRadialGradient(MOON.x, MOON.y, MOON.r * 0.8, MOON.x, MOON.y, MOON.r * 4.2);
    halo.addColorStop(0, css(mix(pale, p.glow, 0.3), 0.32));
    halo.addColorStop(1, css(p.glow, 0));
    b.fillStyle = halo;
    b.fillRect(0, 0, W, MOON.y + MOON.r * 4.2);
  }
  const disc = b.createRadialGradient(MOON.x - MOON.r * 0.35, MOON.y - MOON.r * 0.35, 2, MOON.x, MOON.y, MOON.r);
  disc.addColorStop(0, css(mix(pale, p.text, 0.5)));
  disc.addColorStop(1, css(mix(pale, p.glow, 0.35)));
  b.fillStyle = disc;
  b.beginPath();
  b.arc(MOON.x, MOON.y, MOON.r, 0, Math.PI * 2);
  b.fill();
  b.fillStyle = css(mix(pale, p.glow, 0.55), 0.4);
  for (const [dx, dy, cr] of [[0.3, -0.25, 0.2], [-0.35, 0.3, 0.14], [0.25, 0.42, 0.1], [-0.2, -0.45, 0.08]] as const) {
    b.beginPath();
    b.arc(MOON.x + dx * MOON.r, MOON.y + dy * MOON.r, cr * MOON.r, 0, Math.PI * 2);
    b.fill();
  }
  // Thin wisps of cloud drifting across the moon's lower half.
  for (const [dx, dy, rx, ry, a] of [[16, 18, 50, 4.5, 0.45], [-20, 25, 36, 3.5, 0.35], [34, 29, 26, 2.5, 0.3]] as const) {
    const cloud = b.createRadialGradient(MOON.x + dx, MOON.y + dy, 0, MOON.x + dx, MOON.y + dy, rx);
    cloud.addColorStop(0, css(p.deep, a));
    cloud.addColorStop(1, css(p.deep, 0));
    b.fillStyle = cloud;
    b.beginPath();
    b.ellipse(MOON.x + dx, MOON.y + dy, rx, ry * 2, 0, 0, Math.PI * 2);
    b.fill();
  }

  // Graveyard: two hills of silhouettes, the far one lighter, seen through the glass.
  const far = mix(p.deep, p.border, 0.45);
  const near = mix(p.void, p.deep, 0.4);
  b.fillStyle = css(far);
  b.beginPath();
  b.moveTo(0, H);
  b.lineTo(0, 560);
  b.bezierCurveTo(120, 520, 210, 575, 300, 548);
  b.bezierCurveTo(380, 525, 440, 540, W, 530);
  b.lineTo(W, H);
  b.closePath();
  b.fill();
  for (let i = 0; i < 9; i++) {
    const x = 20 + i * 52 + rand() * 18;
    const hill = 548 - Math.sin((x / W) * Math.PI) * 10;
    headstone(b, x, hill + 6, 12 + rand() * 8, 18 + rand() * 16, (rand() - 0.5) * 0.25, rand() < 0.3);
  }
  // A crooked tree on the far hill, behind the right side of the jar.
  b.strokeStyle = css(far);
  b.lineCap = 'round';
  branch(b, 392, 545, -Math.PI / 2 - 0.08, 62, 9, lcg(77));

  b.fillStyle = css(near);
  b.beginPath();
  b.moveTo(0, H);
  b.lineTo(0, 618);
  b.bezierCurveTo(90, 596, 170, 640, 260, 622);
  b.bezierCurveTo(340, 606, 420, 628, W, 610);
  b.lineTo(W, H);
  b.closePath();
  b.fill();
  for (let i = 0; i < 7; i++) {
    const x = 34 + i * 68 + rand() * 20;
    headstone(b, x, 628 + rand() * 6, 18 + rand() * 10, 26 + rand() * 20, (rand() - 0.5) * 0.3, rand() < 0.35);
  }
  // Iron fence along the front.
  b.strokeStyle = css(near);
  b.lineWidth = 2;
  b.beginPath();
  b.moveTo(0, 668);
  b.lineTo(W, 668);
  for (let x = 6; x < W; x += 14) {
    b.moveTo(x, H);
    b.lineTo(x, 652);
  }
  b.stroke();
  b.fillStyle = css(near);
  for (let x = 6; x < W; x += 14) {
    b.beginPath();
    b.moveTo(x - 3, 653);
    b.lineTo(x, 645);
    b.lineTo(x + 3, 653);
    b.fill();
  }

  // Jar glass: tints the scene behind it so the items read clearly on top.
  const inside = b.createLinearGradient(0, JAR.rimY, 0, JAR.floor);
  inside.addColorStop(0, css(p.deep, 0.62));
  inside.addColorStop(1, css(mix(p.deep, p.void, 0.3), 0.5));
  b.fillStyle = inside;
  b.fillRect(JAR.left, JAR.rimY, JAR.right - JAR.left, JAR.floor - JAR.rimY);
  const candle = b.createRadialGradient(W / 2, JAR.floor + 40, 10, W / 2, JAR.floor + 40, 300);
  candle.addColorStop(0, css(p.pumpkin, 0.14));
  candle.addColorStop(1, css(p.pumpkin, 0));
  b.fillStyle = candle;
  b.fillRect(JAR.left, JAR.rimY, JAR.right - JAR.left, JAR.floor - JAR.rimY);
  // Moonlight catches the left inside of the glass.
  const sheen = b.createLinearGradient(JAR.left, 0, JAR.left + 46, 0);
  sheen.addColorStop(0, css(p.text, 0.07));
  sheen.addColorStop(1, css(p.text, 0));
  b.fillStyle = sheen;
  b.fillRect(JAR.left, JAR.rimY + 20, 46, JAR.floor - JAR.rimY - 40);

  // Glass walls with a flared lip.
  b.lineJoin = 'round';
  b.lineCap = 'round';
  b.lineWidth = 6;
  b.strokeStyle = css(mix(p.border, p.glow, 0.25));
  if (glow) {
    b.shadowColor = css(p.primary, 0.5);
    b.shadowBlur = 16 * px;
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
  // A thin highlight inside the wall stroke, so the edge reads as glass, not as a line.
  b.lineWidth = 1.5;
  b.strokeStyle = css(p.text, 0.16);
  b.beginPath();
  b.moveTo(JAR.left - 1, JAR.rimY + 24);
  b.lineTo(JAR.left - 1, JAR.floor - 24);
  b.stroke();

  // Cobweb in the top right corner ("Spider web" by Lorc, CC BY 3.0), mirrored to hug it.
  b.save();
  b.translate(W + 2, -2);
  b.scale(-0.2, 0.2);
  b.fillStyle = css(p.muted, 0.2);
  b.fill(new Path2D(GAME_ICONS['spider-web'].d));
  b.restore();
}

interface Bat {
  born: number;
  y: number;
  speed: number;
  dir: 1 | -1;
  size: number;
  phase: number;
}

/** Bats that cross the sky now and then. Decorative: off in Plain mode and for reduced motion. */
export function createBats(p: Palette): { draw(ctx: CanvasRenderingContext2D, now: number, on: boolean): void } {
  const bats: Bat[] = [];
  let nextFlock = 4000;
  const rand = lcg(4242);
  const color = css(mix(p.void, p.border, 0.3));

  const drawBat = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flap: number): void => {
    // Wings swing between up and down; the body stays put. About 4 beats per second: a shape
    // change on a small dark silhouette, not a change in brightness, so it is not a flash.
    const lift = Math.sin(flap) * 0.9;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 5, -6 * lift - 2, side * 11, -8 * lift);
      ctx.quadraticCurveTo(side * 8, -3 * lift + 1, side * 7, 1);
      ctx.quadraticCurveTo(side * 4, -1, side * 2.5, 2);
      ctx.closePath();
    }
    ctx.ellipse(0, 0.5, 2, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  return {
    draw(ctx, now, on) {
      if (!on) {
        bats.length = 0;
        nextFlock = now + 6000;
        return;
      }
      if (now >= nextFlock) {
        const dir = rand() < 0.5 ? 1 : -1;
        const count = 1 + Math.floor(rand() * 3);
        const y = 24 + rand() * 60;
        for (let i = 0; i < count; i++) {
          bats.push({ born: now + i * 260, y: y + (rand() - 0.5) * 26, speed: 0.07 + rand() * 0.03, dir, size: 0.8 + rand() * 0.5, phase: rand() * 6 });
        }
        nextFlock = now + 14000 + rand() * 12000;
      }
      ctx.save();
      ctx.fillStyle = color;
      for (let i = bats.length - 1; i >= 0; i--) {
        const bat = bats[i];
        const t = now - bat.born;
        if (t < 0) continue;
        const travel = t * bat.speed;
        if (travel > JAR.width + 60) {
          bats.splice(i, 1);
          continue;
        }
        const x = bat.dir === 1 ? -30 + travel : JAR.width + 30 - travel;
        const y = bat.y + Math.sin(t / 380 + bat.phase) * 6;
        drawBat(ctx, x, y, bat.size, t / 40 + bat.phase);
      }
      ctx.restore();
    },
  };
}
