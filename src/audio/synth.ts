// Procedural sound with the Web Audio API: oscillators and gain envelopes only (Req 10.3).
import type { Level } from '../engine/items';

export interface Synth {
  /** Creates or resumes the AudioContext. Call only from a user-gesture handler (Req 7.7). */
  unlock(): void;
  /** Off in Plain mode or when muted (Req 7.2, 7.3). */
  setEnabled(on: boolean): void;
  drop(): void;
  /** `level` is the level just created; the chime rises with it. */
  merge(level: Level): void;
  vanish(): void;
  gameOver(): void;
}

/** A minor pentatonic, low to high: one note per created level (2..8). */
const MERGE_NOTES = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33] as const;

type Wave = OscillatorType;

export function createSynth(): Synth {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let enabled = true;

  const ready = (): AudioContext | null => {
    if (!enabled || ctx === null || master === null || ctx.state !== 'running') return null;
    return ctx;
  };

  /** One enveloped tone. `glide` slides the pitch to that frequency. */
  const tone = (freq: number, at: number, dur: number, gain: number, wave: Wave = 'sine', glide?: number): void => {
    const c = ready();
    if (c === null || master === null) return;
    const t = c.currentTime + at;
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);
    if (glide !== undefined) osc.frequency.exponentialRampToValueAtTime(glide, t + dur);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(env).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  };

  return {
    unlock() {
      try {
        if (ctx === null) {
          const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (Ctor === undefined) return;
          ctx = new Ctor();
          master = ctx.createGain();
          master.gain.value = 0.5;
          master.connect(ctx.destination);
        }
        if (ctx.state === 'suspended') void ctx.resume();
      } catch {
        ctx = null; // audio unavailable: every sound becomes a no-op
        master = null;
      }
    },
    setEnabled(on) {
      enabled = on;
    },
    drop() {
      tone(330, 0, 0.14, 0.18, 'sine', 140);
    },
    merge(level) {
      const f = MERGE_NOTES[level - 1];
      tone(f, 0, 0.5, 0.22, 'triangle');
      tone(f * 2, 0.02, 0.35, 0.08, 'sine');
      if (level >= 6) tone(f * 1.5, 0.08, 0.6, 0.08, 'sine');
    },
    vanish() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.09, 0.6, 0.14, 'triangle'));
    },
    gameOver() {
      [220, 174.61, 146.83].forEach((f, i) => tone(f, i * 0.28, 0.9, 0.2, 'sine', f * 0.94));
    },
  };
}
