// Reads the Violet Void tokens from CSS variables, so no color is hardcoded outside tokens.css.

export const TOKEN_NAMES = [
  'void',
  'deep',
  'surface',
  'raised',
  'border',
  'primary',
  'primary-lo',
  'glow',
  'text',
  'muted',
  'pumpkin',
  'ecto',
  'danger',
] as const;

export type TokenName = (typeof TOKEN_NAMES)[number];
export type Rgb = readonly [number, number, number];
export type Palette = Readonly<Record<TokenName, Rgb>>;

const NEUTRAL: Rgb = [128, 128, 128];

function parseHex(value: string): Rgb | null {
  const m = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (m === null) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Reads every token once. A missing or unreadable token falls back to a neutral gray. */
export function readPalette(root: Element = document.documentElement): Palette {
  const style = getComputedStyle(root);
  const entries = TOKEN_NAMES.map((name) => [name, parseHex(style.getPropertyValue(`--${name}`)) ?? NEUTRAL]);
  return Object.freeze(Object.fromEntries(entries)) as Palette;
}

/** Linear mix of two colors; t = 0 gives `a`, t = 1 gives `b`. */
export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const k = Math.min(1, Math.max(0, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

/** CSS color string for canvas fill and stroke styles. */
export function css(c: Rgb, alpha = 1): string {
  return alpha >= 1 ? `rgb(${c[0]} ${c[1]} ${c[2]})` : `rgb(${c[0]} ${c[1]} ${c[2]} / ${alpha})`;
}
