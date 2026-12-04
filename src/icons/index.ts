// Builds inline SVG icons from the vendored Lucide and game-icons.net data.
// Icons are decorative (aria-hidden); every control that shows one also has a text label.
import { GAME_ICONS, type GameIconName } from './gameIcons';
import { LUCIDE, type LucideName } from './lucide';

export type IconName = LucideName | GameIconName;

const SVG_NS = 'http://www.w3.org/2000/svg';

function isGameIcon(name: IconName): name is GameIconName {
  return name in GAME_ICONS;
}

export function icon(name: IconName, className = 'icon'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (isGameIcon(name)) {
    svg.setAttribute('viewBox', '0 0 512 512');
    svg.setAttribute('fill', 'currentColor');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', GAME_ICONS[name].d);
    svg.append(path);
    return svg;
  }
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  for (const [tag, attrs] of LUCIDE[name]) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.append(el);
  }
  return svg;
}

/** Replaces every `<i data-icon="name">` placeholder under `root` with its SVG. */
export function hydrateIcons(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>('i[data-icon]')) {
    const name = el.dataset.icon as IconName;
    if (!(name in LUCIDE) && !(name in GAME_ICONS)) continue;
    const svg = icon(name, ['icon', el.className].filter(Boolean).join(' '));
    el.replaceWith(svg);
  }
}
