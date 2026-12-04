// Light mode: the page fades to warm white and a pumpkin sleeps, with floating Zzz bubbles,
// until the player wakes them up. It is a modal dialog, so while it is open nothing behind it
// (the jar, the start screen, the header) can take a click, a tap, or a key.
import { paintSleepingPumpkin } from '../render/itemArt';
import type { Palette } from '../render/palette';
import { isCalm } from './motion';

export interface SleepScreen {
  /** Fades the page to warm white. */
  show(): void;
  /** Fades back to the night, then calls `done`. Ignored if not open or already fading out. */
  hide(done: () => void): void;
  readonly open: boolean;
}

/** Fade length; reduced motion keeps it a quick fade (design-system.md, Motion). */
export const SLEEP_FADE_MS = 600;
const CALM_FADE_MS = 150;
const PUMPKIN_PX = 120;

export function createSleepScreen(palette: Palette, onWake: () => void): SleepScreen {
  const dialog = document.querySelector<HTMLDialogElement>('#sleep');
  const art = document.querySelector<HTMLCanvasElement>('#sleep-pumpkin');
  const wake = document.querySelector<HTMLButtonElement>('#wake-button');
  let fade: Animation | null = null;
  let waking = false;

  wake?.addEventListener('click', onWake);
  // Esc is the usual way out of a dialog: here it wakes them up too.
  dialog?.addEventListener('cancel', (e) => {
    e.preventDefault();
    onWake();
  });

  /** Fades the dialog from wherever it is now, so a quick reversal never jumps. */
  const fadeTo = (to: number, onDone?: () => void): void => {
    if (dialog === null) return;
    const from = Number(getComputedStyle(dialog).opacity);
    fade?.cancel();
    if (typeof dialog.animate !== 'function') {
      onDone?.();
      return;
    }
    const ms = (isCalm() ? CALM_FADE_MS : SLEEP_FADE_MS) * Math.abs(to - from);
    const anim = dialog.animate([{ opacity: from }, { opacity: to }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
    fade = anim;
    anim.addEventListener('finish', () => {
      if (fade === anim) onDone?.();
    });
  };

  return {
    show() {
      if (dialog === null) return;
      waking = false;
      dialog.classList.remove('is-waking');
      if (art !== null) paintSleepingPumpkin(art, palette, PUMPKIN_PX);
      if (!dialog.open) {
        dialog.style.opacity = '0';
        dialog.showModal();
      }
      fadeTo(1);
    },
    hide(done) {
      if (dialog === null || !dialog.open || waking) return;
      waking = true;
      // The pumpkin's face lights up as the night comes back.
      dialog.classList.add('is-waking');
      fadeTo(0, () => {
        dialog.close();
        dialog.classList.remove('is-waking');
        fade?.cancel();
        fade = null;
        waking = false;
        done();
      });
    },
    get open() {
      return dialog?.open === true;
    },
  };
}
