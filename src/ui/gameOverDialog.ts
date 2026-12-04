// Game over dialog: final score, best score, Restart (Req 6.5, 6.6, 8.5).

export interface GameOverDialog {
  show(score: number, best: number, isNewBest: boolean): void;
  hide(): void;
}

/**
 * Restart stays disabled this long after the dialog opens, so a Space or tap meant as a
 * drop at the moment the Run ends cannot restart it by accident.
 */
const RESTART_GUARD_MS = 700;

export function createGameOverDialog(onRestart: () => void): GameOverDialog {
  const dialog = document.querySelector<HTMLDialogElement>('#game-over');
  const scoreEl = document.querySelector<HTMLElement>('#final-score');
  const bestEl = document.querySelector<HTMLElement>('#final-best');
  const newBestEl = document.querySelector<HTMLElement>('#new-best');
  const restart = document.querySelector<HTMLButtonElement>('#restart-button');
  const announcer = document.querySelector<HTMLElement>('#announcer');
  let guard: number | undefined;

  restart?.addEventListener('click', onRestart);
  // Esc would close the dialog and leave the player with no visible way to restart.
  dialog?.addEventListener('cancel', (e) => e.preventDefault());

  return {
    show(score, best, isNewBest) {
      if (dialog === null) return;
      if (scoreEl !== null) scoreEl.textContent = String(score);
      if (bestEl !== null) bestEl.textContent = String(best);
      if (newBestEl !== null) newBestEl.hidden = !isNewBest;
      if (announcer !== null) {
        announcer.textContent = `Game over. Score ${score}.${isNewBest ? ' New best!' : ` Best ${best}.`}`;
      }
      if (restart !== null) restart.disabled = true;
      if (!dialog.open) dialog.showModal();
      window.clearTimeout(guard);
      guard = window.setTimeout(() => {
        if (restart === null) return;
        restart.disabled = false;
        restart.focus();
      }, RESTART_GUARD_MS);
    },
    hide() {
      window.clearTimeout(guard);
      if (dialog?.open) dialog.close();
      if (announcer !== null) announcer.textContent = '';
    },
  };
}
