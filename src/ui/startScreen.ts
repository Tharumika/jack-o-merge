// Start screen over the jar: title, tagline, controls, Start button (Req 8.1, 8.2, 8.4).

export interface StartScreen {
  show(): void;
  hide(): void;
}

export function createStartScreen(onStart: () => void): StartScreen {
  const el = document.querySelector<HTMLElement>('#start-screen');
  const button = document.querySelector<HTMLButtonElement>('#start-button');
  button?.addEventListener('click', onStart);

  return {
    show() {
      if (el === null) return;
      el.hidden = false;
      button?.focus({ preventScroll: true });
    },
    hide() {
      if (el !== null) el.hidden = true;
    },
  };
}
