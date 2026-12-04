// Pointer and keyboard input (Req 2.2, 2.3, 2.4, 2.7, 8.1, 8.2).

export interface InputTarget {
  setDropperTarget(x: number | null): void;
  setKeyDirection(dir: -1 | 0 | 1): void;
  requestDrop(): void;
}

export interface InputOptions {
  readonly canvas: HTMLCanvasElement;
  /** Converts a viewport clientX to a logical x in the Play_Area. */
  readonly toLogicalX: (clientX: number) => number;
  readonly target: InputTarget;
  /** Input only drives the game while this returns true. */
  readonly isPlaying: () => boolean;
}

const INTERACTIVE = 'button, a, input, select, textarea, dialog, [contenteditable="true"]';

/** True when a key event belongs to a control (so Space still presses a focused button). */
function isFromControl(e: KeyboardEvent): boolean {
  return e.target instanceof Element && e.target.closest(INTERACTIVE) !== null;
}

export interface InputHandle {
  /** Forgets held keys and any press in progress, so nothing from before a pause becomes a drop. */
  release(): void;
  /** Removes every listener. */
  detach(): void;
}

/** Attaches listeners. */
export function attachInput({ canvas, toLogicalX, target, isPlaying }: InputOptions): InputHandle {
  const held = { left: false, right: false };
  let activePointer: number | null = null;

  const updateDirection = (): void => {
    target.setKeyDirection(held.left === held.right ? 0 : held.left ? -1 : 1);
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (!isPlaying()) return;
    if (e.pointerType !== 'mouse' && activePointer !== e.pointerId) return;
    target.setDropperTarget(toLogicalX(e.clientX));
  };

  const onPointerDown = (e: PointerEvent): void => {
    if (!isPlaying() || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    activePointer = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    target.setDropperTarget(toLogicalX(e.clientX));
    e.preventDefault();
  };

  const onPointerUp = (e: PointerEvent): void => {
    if (activePointer !== e.pointerId) return;
    activePointer = null;
    if (isPlaying()) target.requestDrop();
  };

  const onPointerCancel = (e: PointerEvent): void => {
    if (activePointer === e.pointerId) activePointer = null;
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (isFromControl(e) || !isPlaying()) return;
    switch (e.key) {
      case 'ArrowLeft':
        held.left = true;
        updateDirection();
        e.preventDefault();
        break;
      case 'ArrowRight':
        held.right = true;
        updateDirection();
        e.preventDefault();
        break;
      case ' ':
        e.preventDefault(); // never scroll the page during a Run (Req 2.7)
        if (!e.repeat) target.requestDrop();
        break;
    }
  };

  const onKeyUp = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowLeft') held.left = false;
    else if (e.key === 'ArrowRight') held.right = false;
    else return;
    updateDirection();
  };

  // Releasing keys while the window is unfocused would otherwise leave them "stuck".
  const onBlur = (): void => {
    held.left = held.right = false;
    updateDirection();
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  const release = (): void => {
    if (activePointer !== null && canvas.hasPointerCapture(activePointer)) canvas.releasePointerCapture(activePointer);
    activePointer = null;
    onBlur();
  };

  const detach = (): void => {
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
  };

  return { release, detach };
}
