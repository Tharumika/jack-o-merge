// RIP tombstones and corner webs adapted from halloween.js v1.0.3.
// Source: https://github.com/rogulia/halloween.js (MIT, Iurii Rogulia).
// The effect is kept behind the game UI and uses this project's color tokens.

const WEB_SVG = `<svg class="halloween-web" viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M60 0 L0 60" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <path d="M60 15 L15 60" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <path d="M60 30 L30 60" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <path d="M60 45 L45 60" stroke="currentColor" stroke-width="1" opacity="0.4"/>
  <path d="M42 0 C44 12 44 12 60 18" stroke="currentColor" fill="none" opacity="0.5"/>
  <path d="M24 0 C30 24 30 24 60 36" stroke="currentColor" fill="none" opacity="0.5"/>
  <path d="M6 0 C18 36 18 36 60 54" stroke="currentColor" fill="none" opacity="0.4"/>
</svg>`;

const TOMBSTONE_SVG = `<svg class="halloween-tombstone-svg" viewBox="0 0 64 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect class="halloween-tombstone-plinth" x="3" y="72" width="58" height="7" rx="2"/>
  <path class="halloween-tombstone-stone" d="M7 76V26C7 10 17 3 32 3s25 7 25 23v50Z" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.45"/>
  <path d="m19 30 6 12-4 11m24-27-4 10" stroke="currentColor" stroke-width="1" fill="none" opacity="0.28"/>
  <text class="halloween-tombstone-cut" x="32" y="45" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="19">RIP</text>
  <text class="halloween-tombstone-label" x="32" y="44" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="19">RIP</text>
</svg>`;

function fromHtml(html: string): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  const node = template.content.firstElementChild;
  if (!(node instanceof HTMLElement)) throw new Error('Halloween backdrop markup is empty');
  return node;
}

function tombstone(className: string): HTMLElement {
  return fromHtml(`<div class="${className}">${TOMBSTONE_SVG}</div>`);
}

/** Adds halloween.js-inspired decoration to the page backdrop. */
export function createHalloweenBackdrop(): void {
  const backdrop = document.querySelector<HTMLElement>('.backdrop');
  if (backdrop === null || backdrop.querySelector('.halloween-backdrop-detail') !== null) return;

  const layer = document.createElement('div');
  layer.className = 'halloween-backdrop-detail';
  layer.setAttribute('aria-hidden', 'true');
  layer.append(
    fromHtml(`<div class="halloween-screen-corner halloween-screen-corner-left">${WEB_SVG}</div>`),
    fromHtml(`<div class="halloween-screen-corner halloween-screen-corner-right">${WEB_SVG}</div>`),
    tombstone('halloween-rip-marker halloween-rip-marker-left'),
    tombstone('halloween-rip-marker halloween-rip-marker-center'),
    tombstone('halloween-rip-marker halloween-rip-marker-right'),
  );
  backdrop.append(layer);

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Set<HTMLElement>();
  let timer: number | undefined;

  const clearActive = (): void => {
    active.forEach((node) => node.remove());
    active.clear();
  };

  const spawn = (): void => {
    if (motion.matches || document.hidden || active.size > 0) return;
    const node = tombstone('halloween-tombstone-item');
    node.style.left = `${4 + Math.random() * 84}%`;
    layer.append(node);
    active.add(node);

    const tilt = -6 + Math.random() * 12;
    const scale = 0.92 + Math.random() * 0.16;
    const rise = 80 + Math.random() * 40;
    const riseMs = 1200 + Math.random() * 600;
    const holdMs = 2400 + Math.random() * 1000;
    const sinkMs = 1200 + Math.random() * 600;
    const total = riseMs + holdMs + sinkMs;
    const hidden = `translateY(100%) rotate(${tilt}deg) scale(${scale})`;
    const shown = `translateY(calc(100% - ${rise}px)) rotate(${tilt}deg) scale(${scale})`;
    const animation = node.animate(
      [
        { transform: hidden, opacity: 0, offset: 0 },
        { transform: shown, opacity: 1, offset: riseMs / total },
        { transform: shown, opacity: 1, offset: (riseMs + holdMs) / total },
        { transform: hidden, opacity: 0, offset: 1 },
      ],
      { duration: total, easing: 'ease-in-out', fill: 'forwards' },
    );
    const remove = (): void => {
      node.remove();
      active.delete(node);
    };
    animation.onfinish = remove;
    animation.oncancel = remove;
  };

  const schedule = (): void => {
    window.clearTimeout(timer);
    if (motion.matches) return;
    spawn();
    // halloween.js's subtle preset stretches its 8–16 second cadence by 2.5x.
    timer = window.setTimeout(schedule, 20_000 + Math.random() * 20_000);
  };

  motion.addEventListener('change', () => {
    if (motion.matches) {
      window.clearTimeout(timer);
      clearActive();
    } else {
      schedule();
    }
  });
  schedule();
}
