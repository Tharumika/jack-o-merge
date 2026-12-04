// UI motion with the Web Animations API: entrances, pops, and counting numbers.
// "Calm" (Plain mode or reduced motion) turns every movement into a fade of at most 150 ms,
// or skips it (Req 7.2, 7.4).

let calm = false;

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_BACK = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const CALM_MS = 150;

export function setCalm(on: boolean): void {
  calm = on;
  document.documentElement.classList.toggle('calm', on);
}

export function isCalm(): boolean {
  return calm;
}

/** Runs keyframes, or in calm mode only their opacity, quickly. Returns null if skipped. */
export function play(el: Element, frames: Keyframe[], options: KeyframeAnimationOptions): Animation | null {
  if (typeof el.animate !== 'function') return null;
  if (!calm) return el.animate(frames, options);
  if (!frames.some((f) => f.opacity !== undefined)) return null;
  const fades = frames.map((f) => ({ opacity: f.opacity ?? 1, offset: f.offset }));
  return el.animate(fades, { duration: CALM_MS, fill: options.fill, easing: 'linear' });
}

/** Rises and fades in. `delay` lets a group arrive one after another. */
export function enter(el: Element, delay = 0, distance = 16): Animation | null {
  return play(
    el,
    [
      { opacity: 0, transform: `translateY(${distance}px) scale(0.97)` },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 520, delay: calm ? 0 : delay, easing: EASE_OUT, fill: 'backwards' },
  );
}

/** Staggered entrance for a list of elements. */
export function enterAll(els: Iterable<Element>, step = 70, start = 0): void {
  let i = 0;
  for (const el of els) enter(el, start + step * i++);
}

/** A quick springy pop, for values that just changed. */
export function pop(el: Element, scale = 1.18): Animation | null {
  return play(el, [{ transform: 'scale(1)' }, { transform: `scale(${scale})`, offset: 0.35 }, { transform: 'scale(1)' }], {
    duration: 320,
    easing: EASE_BACK,
  });
}

/** Grows in from small with an overshoot. */
export function popIn(el: Element, delay = 0): Animation | null {
  return play(
    el,
    [
      { opacity: 0, transform: 'scale(0.4) rotate(-12deg)' },
      { opacity: 1, transform: 'scale(1.08) rotate(2deg)', offset: 0.6 },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 480, delay: calm ? 0 : delay, easing: EASE_OUT, fill: 'backwards' },
  );
}

const counting = new WeakMap<Element, number>();

/** Counts the element's number from `from` up to `to`. Calm mode sets it at once. */
export function countUp(el: HTMLElement, from: number, to: number, ms = 450): void {
  const pending = counting.get(el);
  if (pending !== undefined) cancelAnimationFrame(pending);
  if (calm || to <= from || typeof requestAnimationFrame !== 'function') {
    el.textContent = String(to);
    counting.delete(el);
    return;
  }
  const start = performance.now();
  const tick = (now: number): void => {
    const k = Math.min(1, (now - start) / ms);
    const eased = 1 - (1 - k) ** 3;
    el.textContent = String(Math.round(from + (to - from) * eased));
    if (k < 1) counting.set(el, requestAnimationFrame(tick));
    else counting.delete(el);
  };
  counting.set(el, requestAnimationFrame(tick));
}
