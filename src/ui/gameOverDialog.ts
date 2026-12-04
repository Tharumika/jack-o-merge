// Game over dialog: final score, best score, highest tier, and Restart (Req 6.5, 6.6, 8.5).
import { nameFor, type Level } from '../engine/items';
import type { SpriteCache } from '../render/itemArt';
import { countUp, enter, enterAll, play, popIn } from './motion';
import { paintSprite } from './sprites';

export interface GameOverDialog {
  show(score: number, best: number, isNewBest: boolean, top: Level): void;
  hide(): void;
}

/**
 * Restart stays disabled this long after the dialog opens, so a Space or tap meant as a
 * drop at the moment the Run ends cannot restart it by accident.
 */
const RESTART_GUARD_MS = 700;

export function createGameOverDialog(onRestart: () => void, sprites: () => SpriteCache): GameOverDialog {
  const dialog = document.querySelector<HTMLDialogElement>('#game-over');
  const scoreEl = document.querySelector<HTMLElement>('#final-score');
  const bestEl = document.querySelector<HTMLElement>('#final-best');
  const newBestEl = document.querySelector<HTMLElement>('#new-best');
  const tierArt = document.querySelector<HTMLCanvasElement>('#final-tier-art');
  const tierName = document.querySelector<HTMLElement>('#final-tier-name');
  const restart = document.querySelector<HTMLButtonElement>('#restart-button');
  const announcer = document.querySelector<HTMLElement>('#announcer');
  let guard: number | undefined;

  restart?.addEventListener('click', onRestart);
  // Esc would close the dialog and leave the player with no visible way to restart.
  dialog?.addEventListener('cancel', (e) => e.preventDefault());

  return {
    show(score, best, isNewBest, top) {
      if (dialog === null) return;
      if (bestEl !== null) bestEl.textContent = String(best);
      if (newBestEl !== null) newBestEl.hidden = !isNewBest;
      if (tierName !== null) tierName.textContent = nameFor(top);
      if (announcer !== null) {
        announcer.textContent = `Game over. Score ${score}.${isNewBest ? ' New best!' : ` Best ${best}.`}`;
      }
      if (restart !== null) restart.disabled = true;
      if (!dialog.open) dialog.showModal();
      if (tierArt !== null) paintSprite(tierArt, sprites(), top, 40);
      play(
        dialog,
        [
          { opacity: 0, transform: 'translateY(24px) scale(0.92)', filter: 'blur(6px)' },
          { opacity: 1, transform: 'none', filter: 'blur(0)' },
        ],
        { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
      enterAll(dialog.children, 60, 120);
      if (scoreEl !== null) {
        scoreEl.textContent = '0';
        window.setTimeout(() => countUp(scoreEl, 0, score, Math.min(1200, 300 + score * 3)), 260);
      }
      if (isNewBest && newBestEl !== null) popIn(newBestEl, 900);
      if (tierArt !== null) enter(tierArt, 500);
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
