// Start screen over the jar: title, tagline, controls, Start button (Req 8.1, 8.2, 8.4).
import { enter, enterAll } from './motion';

export interface StartScreen {
  /** `best` is shown under the button once there is one. */
  show(best: number): void;
  hide(): void;
}

export function createStartScreen(onStart: () => void): StartScreen {
  const el = document.querySelector<HTMLElement>('#start-screen');
  const card = el?.querySelector('.start-card') ?? null;
  const button = document.querySelector<HTMLButtonElement>('#start-button');
  const bestRow = document.querySelector<HTMLElement>('#start-best');
  const bestValue = document.querySelector<HTMLElement>('#start-best-value');
  button?.addEventListener('click', onStart);

  return {
    show(best) {
      if (el === null) return;
      if (bestRow !== null) bestRow.hidden = best <= 0;
      if (bestValue !== null) bestValue.textContent = String(best);
      el.hidden = false;
      if (card !== null) {
        enter(card, 0, 24);
        enterAll(card.children, 70, 140);
      }
      button?.focus({ preventScroll: true });
    },
    hide() {
      if (el !== null) el.hidden = true;
    },
  };
}
