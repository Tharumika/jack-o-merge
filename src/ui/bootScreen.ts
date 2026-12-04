// The loading skeleton in index.html covers the page from its first paint. This hands the page
// over to the game once it is ready to be seen: first frame drawn, fonts loaded.

/** The fonts the page uses; waiting for them keeps the text from swapping after the reveal. */
const FONTS = ['400 16px Inter', '600 16px Inter', '400 32px "Pirata One"'];
/** Never keep the skeleton up longer than this, even if a font is slow or fails. */
const MAX_WAIT_MS = 2500;
/** A little longer than the fade in boot.css. */
const REMOVE_AFTER_MS = 450;

/** Resolves once the game is ready to be shown (or after MAX_WAIT_MS at the latest). */
export function whenReady(): Promise<void> {
  const fonts = document.fonts
    ? Promise.all(FONTS.map((f) => document.fonts.load(f).catch(() => []))).then(() => document.fonts.ready)
    : Promise.resolve();
  // Two frames: the first runs the game loop, the second means that frame has been painted.
  const painted = new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  const cap = new Promise<void>((resolve) => window.setTimeout(resolve, MAX_WAIT_MS));
  return Promise.race([Promise.all([fonts, painted]).then(() => undefined), cap]);
}

/** Makes the game interactive, fades the skeleton out, and removes it. Safe to call twice. */
export function revealApp(): void {
  const root = document.documentElement;
  if (root.classList.contains('is-ready')) return;
  document.querySelector('#app')?.removeAttribute('inert');
  root.classList.add('is-ready');
  const boot = document.querySelector('#boot');
  window.setTimeout(() => boot?.remove(), REMOVE_AFTER_MS);
}
