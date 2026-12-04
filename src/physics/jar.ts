// Jar layout in logical units. The Play_Area is always 480 x 720; the canvas scales it.

export const JAR = {
  /** Logical Play_Area size. */
  width: 480,
  height: 720,
  /** Inner faces of the walls. */
  left: 65,
  right: 415,
  /** Inner face of the floor. */
  floor: 650,
  /** Top of the drawn jar. Physics walls go higher so items never escape. */
  rimY: 215,
  /** Doom line (Req 6.1). */
  doomY: 265,
  /** Height where the Dropper holds the current item (Req 2.1). */
  dropY: 70,
  wallThickness: 60,
  /** Physics walls extend up to here, well above the rim. */
  wallTop: -400,
} as const;

/** Clamps an item's x so the whole circle stays between the walls (Req 2.1, 2.2). */
export function clampX(x: number, radius: number): number {
  const min = JAR.left + radius;
  const max = JAR.right - radius;
  if (!Number.isFinite(x)) return (JAR.left + JAR.right) / 2;
  return Math.min(max, Math.max(min, x));
}
