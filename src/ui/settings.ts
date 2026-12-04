// Plain mode and sound toggles, plus the system reduced-motion preference (Req 7.1 to 7.4).
import type { KeyValueStore } from '../engine/score';
import { icon, type IconName } from '../icons';

export const SETTINGS_KEY = 'jack-o-merge:settings';

export interface Settings {
  readonly plain: boolean;
  readonly muted: boolean;
  /** From `prefers-reduced-motion: reduce`; not stored. */
  readonly reducedMotion: boolean;
}

interface Stored {
  readonly plain: boolean;
  readonly muted: boolean;
}

/** Parses stored settings; anything unexpected falls back to off (design.md, Data Models). */
export function parseSettings(raw: string | null): Stored {
  const fallback = { plain: false, muted: false };
  if (raw === null) return fallback;
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return fallback;
    const o = v as Record<string, unknown>;
    return { plain: o.plain === true, muted: o.muted === true };
  } catch {
    return fallback;
  }
}

function readStored(store: KeyValueStore | null): Stored {
  try {
    return parseSettings(store?.getItem(SETTINGS_KEY) ?? null);
  } catch {
    return parseSettings(null);
  }
}

function writeStored(store: KeyValueStore | null, s: Stored): void {
  try {
    store?.setItem(SETTINGS_KEY, JSON.stringify({ plain: s.plain, muted: s.muted }));
  } catch {
    // Storage blocked: the setting still applies for this visit.
  }
}

/**
 * A pill toggle: icon, label, and a switch. The state shows as the knob's position and the
 * icon, not only as color, and aria-pressed announces it.
 */
function toggleButton(
  label: string,
  icons: { readonly on: IconName; readonly off: IconName },
  iconClass: string,
  onToggle: () => void,
): { el: HTMLButtonElement; set(on: boolean): void } {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'toggle';
  const text = document.createElement('span');
  text.className = 'toggle-label';
  text.textContent = label;
  const track = document.createElement('span');
  track.className = 'switch';
  track.setAttribute('aria-hidden', 'true');
  const knob = document.createElement('span');
  knob.className = 'switch-knob';
  track.append(knob);
  let glyph = icon(icons.off, `icon ${iconClass}`);
  el.append(glyph, text, track);
  el.addEventListener('click', (e) => {
    onToggle();
    // After a mouse or touch click, give focus back to the page so Space drops again.
    if (e.detail > 0) el.blur();
  });
  return {
    el,
    set(on) {
      el.setAttribute('aria-pressed', String(on));
      const next = icon(on ? icons.on : icons.off, `icon ${iconClass}`);
      glyph.replaceWith(next);
      glyph = next;
    },
  };
}

export function createSettings(
  container: HTMLElement,
  store: KeyValueStore | null,
  onChange: (s: Settings) => void,
): { get(): Settings } {
  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let stored = readStored(store);
  let reducedMotion = motionQuery?.matches ?? false;

  const current = (): Settings => ({ ...stored, reducedMotion });
  const apply = (): void => {
    plainButton.set(stored.plain);
    // Plain mode always silences audio, so show Sound as off and locked while it is on.
    soundButton.set(!stored.muted && !stored.plain);
    soundButton.el.disabled = stored.plain;
    soundButton.el.title = stored.plain ? 'Plain mode turns sound off' : '';
    onChange(current());
  };

  const plainButton = toggleButton('Plain mode', { on: 'contrast', off: 'contrast' }, 'icon-plain', () => {
    stored = { ...stored, plain: !stored.plain };
    writeStored(store, stored);
    apply();
  });
  const soundButton = toggleButton('Sound', { on: 'volume-2', off: 'volume-x' }, 'icon-sound', () => {
    stored = { ...stored, muted: !stored.muted };
    writeStored(store, stored);
    apply();
  });
  container.replaceChildren(plainButton.el, soundButton.el);

  motionQuery?.addEventListener('change', (e) => {
    reducedMotion = e.matches;
    apply();
  });

  apply();
  return { get: current };
}
