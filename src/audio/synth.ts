// Procedural soundscape with the Web Audio API (Req 10.3): no audio files.
// One-shot effects go through a stereo bus with a generated crypt reverb; a quiet ambient bed
// (wind, a low drone, and distant bells and owls) plays underneath while sound is on.
import type { Level } from '../engine/items';
import { JAR } from '../physics/jar';
import { bell, impulse, noise, tone, whiteNoise, type Graph } from './voices';

export interface Synth {
  /** Creates or resumes the AudioContext. Call only from a user-gesture handler (Req 7.7). */
  unlock(): void;
  /** The player's Sound preference (Req 7.3). */
  setEnabled(on: boolean): void;
  /**
   * Light mode: the pumpkins sleep, so gameplay sounds and the night ambience go quiet.
   * Button ticks still play, and the Sound preference is not changed.
   */
  setAsleep(asleep: boolean): void;
  /** Pauses everything while the tab is hidden. */
  setHidden(hidden: boolean): void;
  /** A Run starts. */
  start(): void;
  /** `x` is the logical drop position, used for stereo panning. */
  drop(level: Level, x: number): void;
  /** `level` is the level just created; `chain` counts merges in quick succession. */
  merge(level: Level, x: number, chain: number): void;
  /** Two Harvest Moons vanish. */
  vanish(x: number): void;
  /** First time this Run that a tier of 5 or more appears. */
  milestone(level: Level): void;
  newBest(): void;
  /**
   * 0 when safe, else 0..1 doom progress. Call once per frame; drives the heartbeat.
   * `reachedLine` is true on the first frame of danger: a one-shot warning toll plays, and the
   * heartbeat follows it.
   */
  danger(progress: number, reachedLine?: boolean): void;
  gameOver(): void;
  /** Soft tick for buttons and toggles. */
  click(): void;
}

// D harmonic minor arpeggio, low to high. Index is the created level minus 2, plus the chain.
const ARP = [293.66, 349.23, 440, 554.37, 587.33, 698.46, 880, 1108.73, 1174.66, 1396.91] as const;

const pan = (x: number): number => Math.max(-0.7, Math.min(0.7, (x / JAR.width) * 1.4 - 0.7));

export function createSynth(): Synth {
  let ctx: AudioContext | null = null;
  let graph: Graph | null = null;
  let master: GainNode | null = null;
  let sfx: GainNode | null = null;
  let reverb: ConvolverNode | null = null;
  let ambience: GainNode | null = null;
  let enabled = true;
  let hidden = false;
  let asleep = false;
  let nextBeat = 0;
  let ambientTimer: number | undefined;

  /** The graph, when sound may play right now. */
  const live = (): Graph | null => (enabled && !hidden && graph !== null && graph.ctx.state === 'running' ? graph : null);
  /** The graph, when a gameplay sound may play: never while the pumpkins sleep. */
  const awake = (): Graph | null => (asleep ? null : live());

  /** The night ambience fades out while the pumpkins sleep and back in when they wake. */
  const setAmbience = (): void => {
    if (ctx === null || ambience === null) return;
    const t = ctx.currentTime;
    ambience.gain.cancelScheduledValues(t);
    ambience.gain.setTargetAtTime(asleep ? 0 : 1, t, asleep ? 0.15 : 0.4);
  };

  const build = (c: AudioContext): void => {
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.connect(c.destination);
    master = c.createGain();
    master.gain.value = enabled ? 0.8 : 0;
    master.connect(comp);
    sfx = c.createGain();
    sfx.connect(master);
    reverb = c.createConvolver();
    reverb.buffer = impulse(c, 3.2, 3);
    const wet = c.createGain();
    wet.gain.value = 0.55;
    reverb.connect(wet).connect(master);
    const noiseBuffer = whiteNoise(c, 2);
    graph = {
      ctx: c,
      noise: noiseBuffer,
      route(p, wetAmount, until) {
        const input = c.createGain();
        const panner = c.createStereoPanner();
        const send = c.createGain();
        panner.pan.value = p;
        send.gain.value = wetAmount;
        input.connect(panner).connect(sfx as GainNode);
        input.connect(send).connect(reverb as ConvolverNode);
        const ms = Math.max(0, until - c.currentTime) * 1000 + 300;
        window.setTimeout(() => {
          input.disconnect();
          panner.disconnect();
          send.disconnect();
        }, ms);
        return { input };
      },
    };
    startAmbience(c, noiseBuffer);
  };

  /** Wind, a low drone, and occasional distant sounds. Quiet on purpose: it sits under the game. */
  const startAmbience = (c: AudioContext, noiseBuffer: AudioBuffer): void => {
    if (master === null || reverb === null) return;
    ambience = c.createGain();
    ambience.gain.setValueAtTime(0.0001, c.currentTime);
    if (!asleep) ambience.gain.exponentialRampToValueAtTime(1, c.currentTime + 3);
    ambience.connect(master);

    const lfo = (rate: number, depth: number, target: AudioParam): void => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = rate;
      g.gain.value = depth;
      o.connect(g).connect(target);
      o.start();
    };

    // Wind: looping noise through a slowly wandering band-pass, panned slowly side to side.
    const wind = c.createBufferSource();
    wind.buffer = noiseBuffer;
    wind.loop = true;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 520;
    band.Q.value = 0.9;
    const windGain = c.createGain();
    windGain.gain.value = 0.05;
    const windPan = c.createStereoPanner();
    wind.connect(band).connect(windGain).connect(windPan).connect(ambience);
    windGain.connect(reverb);
    lfo(0.07, 260, band.frequency);
    lfo(0.13, 0.03, windGain.gain);
    lfo(0.05, 0.6, windPan.pan);
    wind.start();

    // Drone: D2 and A2, softened by a low-pass, breathing slowly.
    const droneFilter = c.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 260;
    const droneGain = c.createGain();
    droneGain.gain.value = 0.035;
    droneFilter.connect(droneGain).connect(ambience);
    for (const [f, type, detune] of [[73.42, 'triangle', -6], [110, 'sine', 5], [146.83, 'sine', 0]] as const) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(droneFilter);
      o.start();
    }
    lfo(0.09, 0.015, droneGain.gain);
    scheduleAmbientEvent();
  };

  /** Every 9 to 21 s: a distant bell, an owl, or a gust of wind. */
  const scheduleAmbientEvent = (): void => {
    window.clearTimeout(ambientTimer);
    ambientTimer = window.setTimeout(() => {
      const g = awake();
      if (g !== null && ambience !== null) {
        const t = g.ctx.currentTime + 0.05;
        const kind = Math.floor(Math.random() * 3);
        const r = g.route(Math.random() * 1.6 - 0.8, 0.9, t + 4);
        if (kind === 0) {
          bell(g, r.input, 146.83, t, 4, 0.035, 1.41, 3);
        } else if (kind === 1) {
          for (const [dt, f] of [[0, 392], [0.42, 370], [0.62, 370]] as const) {
            tone(g, r.input, { freq: f, glide: f * 0.93, t: t + dt, dur: 0.32, peak: 0.03, attack: 0.08 });
          }
        } else {
          noise(g, r.input, { t, dur: 2.6, peak: 0.05, from: 300, to: 1200, q: 0.7, attack: 1.1 });
        }
      }
      scheduleAmbientEvent();
    }, 9000 + Math.random() * 12000);
  };

  const setMasterGain = (): void => {
    if (ctx === null || master === null) return;
    const on = enabled && !hidden;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(on ? 0.8 : 0, t, 0.06);
    if (on && ctx.state === 'suspended') void ctx.resume();
    if (!on) {
      // Suspend once the fade is done, so a muted game uses no audio CPU.
      window.setTimeout(() => {
        if (ctx !== null && !(enabled && !hidden) && ctx.state === 'running') void ctx.suspend();
      }, 400);
    }
  };

  return {
    unlock() {
      try {
        if (ctx === null) {
          const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (Ctor === undefined) return;
          ctx = new Ctor();
          build(ctx);
          setMasterGain(); // suspends again at once if sound is off
        }
        if (enabled && !hidden && ctx.state === 'suspended') void ctx.resume();
      } catch {
        ctx = null; // audio unavailable: every sound becomes a no-op
        graph = null;
      }
    },

    setEnabled(on) {
      enabled = on;
      setMasterGain();
    },

    setHidden(h) {
      hidden = h;
      setMasterGain();
    },

    setAsleep(a) {
      if (a === asleep) return;
      asleep = a;
      nextBeat = 0;
      setAmbience();
    },

    start() {
      const g = awake();
      if (g === null) return;
      const t = g.ctx.currentTime + 0.02;
      const r = g.route(0, 0.6, t + 3);
      noise(g, r.input, { t, dur: 0.7, peak: 0.07, from: 400, to: 3000, q: 1.2, attack: 0.4 });
      bell(g, r.input, 293.66, t + 0.35, 2.4, 0.09, 3.5, 1.4);
      bell(g, r.input, 440, t + 0.45, 2, 0.05, 3.5, 1.2);
    },

    drop(level, x) {
      const g = awake();
      if (g === null) return;
      const t = g.ctx.currentTime + 0.005;
      const r = g.route(pan(x), 0.12, t + 0.5);
      // Bigger items whoosh lower and pluck deeper.
      const f = 640 / 1.16 ** (level - 1);
      noise(g, r.input, { t, dur: 0.2, peak: 0.07, from: 2200, to: 600, q: 1.4 });
      tone(g, r.input, { type: 'triangle', freq: f, glide: f * 0.55, t, dur: 0.16, peak: 0.12 });
    },

    merge(level, x, chain) {
      const g = awake();
      if (g === null) return;
      const t = g.ctx.currentTime + 0.005;
      const f = ARP[Math.min(level - 2 + Math.min(chain, 3), ARP.length - 1)];
      const tail = 0.7 + level * 0.12;
      const r = g.route(pan(x), 0.28 + level * 0.04, t + tail + 2);
      // A juicy pop: a quick upward chirp with a click of noise.
      tone(g, r.input, { freq: f * 0.5, glide: f, t, dur: 0.09, peak: 0.22 });
      noise(g, r.input, { t, dur: 0.04, peak: 0.05, from: 3000, filter: 'highpass' });
      // The note itself: a glassy FM chime, with an octave shimmer from Pumpkin up.
      bell(g, r.input, f, t + 0.02, tail, 0.14, 3.5, 1.6);
      if (level >= 4) bell(g, r.input, f * 2, t + 0.05, tail * 0.6, 0.04, 3.5, 1);

      if (level === 5) {
        // The lantern lights: a soft whoomph of flame.
        noise(g, r.input, { t: t + 0.03, dur: 0.6, peak: 0.12, filter: 'lowpass', from: 180, to: 2400, attack: 0.08 });
      } else if (level === 6) {
        // Wisp: an airy rising shimmer.
        noise(g, r.input, { t, dur: 0.9, peak: 0.06, from: 1500, to: 7000, q: 3, attack: 0.2 });
        tone(g, r.input, { freq: f * 2, glide: f * 3, t: t + 0.05, dur: 0.8, peak: 0.03, vibrato: [7, 0.01], attack: 0.2 });
      } else if (level === 7) {
        // Ghost: a theremin "wooOOooo" that swells and sags.
        tone(g, r.input, {
          freq: f * 0.75, path: [[0.35, f], [1.2, f * 0.84]], t, dur: 1.4, peak: 0.09, attack: 0.18, vibrato: [5.5, 0.015],
        });
      } else if (level === 8) {
        // Harvest Moon: a slow choir pad of detuned voices on D minor.
        for (const fr of [146.83, 220, 293.66, 349.23]) {
          for (const d of [-9, 9]) {
            tone(g, r.input, { type: 'triangle', freq: fr, t, dur: 2.6, peak: 0.022, attack: 0.5, detune: d });
          }
        }
      }
    },

    vanish(x) {
      const g = awake();
      if (g === null) return;
      const t = g.ctx.currentTime + 0.01;
      const r = g.route(pan(x), 0.7, t + 6);
      bell(g, r.input, 73.42, t, 4.5, 0.16, 1.41, 3);
      noise(g, r.input, { t, dur: 2, peak: 0.07, from: 2000, to: 9000, q: 2, attack: 0.6 });
      [587.33, 698.46, 880, 1174.66, 1396.91, 1760].forEach((f, i) => bell(g, r.input, f, t + 0.08 + i * 0.09, 1.6, 0.07, 3.5, 1.2));
    },

    milestone(level) {
      const g = awake();
      if (g === null) return;
      const t = g.ctx.currentTime + 0.2;
      const r = g.route(0, 0.6, t + 3);
      const root = ARP[Math.min(level - 2, ARP.length - 1)];
      [1, 1.25, 1.5, 2].forEach((k, i) => bell(g, r.input, root * k, t + i * 0.07, 1.4, 0.05, 3.5, 1));
    },

    newBest() {
      const g = awake();
      if (g === null) return;
      const t = g.ctx.currentTime + 0.05;
      const r = g.route(0.2, 0.5, t + 3);
      [880, 1108.73, 1318.51, 1760].forEach((f, i) => bell(g, r.input, f, t + i * 0.06, 1, 0.04, 3.5, 0.8));
    },

    danger(progress, reachedLine = false) {
      const g = awake();
      if (g === null || progress <= 0) {
        nextBeat = 0;
        return;
      }
      const now = g.ctx.currentTime;
      if (reachedLine) {
        // A descending warning toll sounds once as the pile reaches the line.
        const t = now + 0.02;
        const r = g.route(0, 0.38, t + 1.4);
        bell(g, r.input, 329.63, t, 0.75, 0.1, 1.41, 2.4);
        bell(g, r.input, 220, t + 0.16, 0.95, 0.09, 1.41, 2.8);
        noise(g, r.input, { t, dur: 0.3, peak: 0.035, from: 1800, to: 450, q: 2 });
        nextBeat = t + 0.55; // the heartbeat starts once the toll has rung
        return;
      }
      if (nextBeat === 0) nextBeat = now + 0.05;
      if (now < nextBeat - 0.1) return;
      // A heartbeat that quickens as the doom timer runs out: 0.9 s down to 0.33 s apart.
      const t = Math.max(now + 0.01, nextBeat);
      const r = g.route(0, 0.08, t + 0.6);
      tone(g, r.input, { freq: 62, glide: 38, t, dur: 0.16, peak: 0.42 });
      tone(g, r.input, { freq: 55, glide: 34, t: t + 0.17, dur: 0.14, peak: 0.28 });
      nextBeat = t + 0.9 - 0.57 * Math.min(1, progress);
    },

    gameOver() {
      const g = awake();
      if (g === null) return;
      nextBeat = 0;
      const t = g.ctx.currentTime + 0.05;
      const r = g.route(0, 0.75, t + 8);
      // Three tolls of a church bell, a sinking drone, and a ghost's wail.
      for (let i = 0; i < 3; i++) bell(g, r.input, 146.83, t + i * 0.95, 3.6, 0.2, 1.41, 3.2);
      tone(g, r.input, { type: 'sawtooth', freq: 73.42, glide: 49, t, dur: 3.4, peak: 0.035, attack: 0.4 });
      tone(g, r.input, {
        freq: 880, path: [[0.6, 1046.5], [2.4, 523.25]], t: t + 0.4, dur: 2.6, peak: 0.05, attack: 0.3, vibrato: [5, 0.02],
      });
    },

    click() {
      const g = live();
      if (g === null) return;
      const t = g.ctx.currentTime + 0.005;
      const r = g.route(0, 0.1, t + 0.3);
      tone(g, r.input, { freq: 1320, glide: 990, t, dur: 0.05, peak: 0.05 });
    },
  };
}
