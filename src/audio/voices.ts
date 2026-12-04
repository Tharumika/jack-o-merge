// Building blocks for procedural sound: enveloped oscillators, FM bells, filtered noise, reverb.
// Everything is synthesized with the Web Audio API; there are no audio files (Req 10.3).

/** A short-lived voice bus with stereo position and a reverb send. */
export interface Route {
  /** Connect the voice's sources here. */
  readonly input: GainNode;
}

export interface Graph {
  readonly ctx: AudioContext;
  /** Two seconds of white noise, shared by every noise voice. */
  readonly noise: AudioBuffer;
  /**
   * Opens a voice bus panned to `pan` (-1 left .. 1 right) that sends `wet` (0..1) to the reverb.
   * It disconnects itself after `until` (context time), so finished voices are released.
   */
  route(pan: number, wet: number, until: number): Route;
}

const SILENT = 0.0001;

/** Attack-decay envelope: up to `peak` in `attack` seconds, then down to silence at `end`. */
export function envelope(param: AudioParam, t: number, attack: number, peak: number, end: number): void {
  param.setValueAtTime(SILENT, t);
  param.exponentialRampToValueAtTime(Math.max(peak, SILENT * 2), t + attack);
  param.exponentialRampToValueAtTime(SILENT, Math.max(end, t + attack + 0.01));
}

export interface ToneOptions {
  readonly type?: OscillatorType;
  readonly freq: number;
  /** Exponential glide to this frequency over the whole duration. */
  readonly glide?: number;
  /** Pitch path after the start: [seconds after t, frequency], joined by linear ramps. */
  readonly path?: ReadonlyArray<readonly [number, number]>;
  readonly t: number;
  readonly dur: number;
  readonly peak: number;
  readonly attack?: number;
  /** Detune in cents, for chorus between stacked voices. */
  readonly detune?: number;
  /** Vibrato as [rate in Hz, depth as a fraction of `freq`]. */
  readonly vibrato?: readonly [number, number];
}

export function tone(g: Graph, dest: AudioNode, o: ToneOptions): void {
  const { ctx } = g;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const end = o.t + o.dur;
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, o.t);
  if (o.glide !== undefined) osc.frequency.exponentialRampToValueAtTime(o.glide, end);
  for (const [dt, f] of o.path ?? []) osc.frequency.linearRampToValueAtTime(f, o.t + dt);
  if (o.detune !== undefined) osc.detune.setValueAtTime(o.detune, o.t);
  if (o.vibrato !== undefined) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.setValueAtTime(o.vibrato[0], o.t);
    depth.gain.setValueAtTime(o.freq * o.vibrato[1], o.t);
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(o.t);
    lfo.stop(end + 0.05);
  }
  envelope(amp.gain, o.t, o.attack ?? 0.005, o.peak, end);
  osc.connect(amp).connect(dest);
  osc.start(o.t);
  osc.stop(end + 0.05);
}

/**
 * FM bell. `ratio` sets the overtone color: around 3.5 gives a glassy chime, an inharmonic
 * ratio such as 1.41 gives a church bell. `index` sets how bright the strike is.
 */
export function bell(
  g: Graph,
  dest: AudioNode,
  freq: number,
  t: number,
  dur: number,
  peak: number,
  ratio = 3.5,
  index = 2,
): void {
  const { ctx } = g;
  const carrier = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modDepth = ctx.createGain();
  const amp = ctx.createGain();
  carrier.frequency.setValueAtTime(freq, t);
  mod.frequency.setValueAtTime(freq * ratio, t);
  modDepth.gain.setValueAtTime(freq * index, t);
  modDepth.gain.exponentialRampToValueAtTime(freq * 0.05, t + dur * 0.7);
  mod.connect(modDepth).connect(carrier.frequency);
  envelope(amp.gain, t, 0.004, peak, t + dur);
  carrier.connect(amp).connect(dest);
  for (const o of [carrier, mod]) {
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}

export interface NoiseOptions {
  readonly t: number;
  readonly dur: number;
  readonly peak: number;
  readonly filter?: BiquadFilterType;
  /** Filter frequency at the start, and optionally an exponential sweep to `to`. */
  readonly from: number;
  readonly to?: number;
  readonly q?: number;
  readonly attack?: number;
}

/** Filtered noise: whooshes, wind, fire, and shimmer. */
export function noise(g: Graph, dest: AudioNode, o: NoiseOptions): void {
  const { ctx } = g;
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  const end = o.t + o.dur;
  src.buffer = g.noise;
  src.loop = true;
  filter.type = o.filter ?? 'bandpass';
  filter.Q.setValueAtTime(o.q ?? 1, o.t);
  filter.frequency.setValueAtTime(o.from, o.t);
  if (o.to !== undefined) filter.frequency.exponentialRampToValueAtTime(o.to, end);
  envelope(amp.gain, o.t, o.attack ?? 0.01, o.peak, end);
  src.connect(filter).connect(amp).connect(dest);
  // A random start point, so repeated whooshes never sound identical.
  src.start(o.t, Math.random() * Math.max(0, g.noise.duration - 0.1));
  src.stop(end + 0.05);
}

export function whiteNoise(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A generated reverb tail: decaying stereo noise, so the reverb needs no recorded impulse file. */
export function impulse(ctx: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      // A one-pole low-pass darkens the tail, like a stone crypt rather than a tin can.
      smooth = smooth * 0.55 + (Math.random() * 2 - 1) * 0.45;
      data[i] = smooth * (1 - i / length) ** decay;
    }
  }
  return buffer;
}
