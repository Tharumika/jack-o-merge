// Background music: "Something Stirs in the Patch" (a generated track), looped under the game,
// and the "Halloween is here!" welcome voice on the player's first click, tap, or key press.
// Browsers block sound until that first gesture, so that is the moment the site is "entered".
// The music streams from an <audio> element with preload "none", so the 2.7 MB track never
// delays the page (Req 7.7). Levels go through Web Audio gains, because iOS ignores
// HTMLMediaElement.volume.
import voiceUrl from './halloween-is-here.mp3';
import trackUrl from './something-stirs-in-the-patch.mp3';

export interface Music {
  /**
   * Starts the music, and the first time also the welcome voice. Call from a user-gesture
   * handler; later calls are harmless.
   */
  unlock(): void;
  /** The player's Sound preference (Req 7.3). */
  setEnabled(on: boolean): void;
  /** Light mode: the pumpkins sleep, so the music fades out until they wake. */
  setAsleep(asleep: boolean): void;
  /** Pauses while the tab is hidden. */
  setHidden(hidden: boolean): void;
  /** Dips the music for `ms`, so the game over bells can be heard. */
  duck(ms: number): void;
}

/**
 * Music gain under the sound effects. The track is mastered loud (-14 LUFS); 0.3 puts it near
 * -24 LUFS, a bed rather than a lead.
 */
const VOLUME = 0.3;
const FADE_IN_S = 2.5;
const FADE_OUT_S = 0.5;
/** The track starts and ends at full level, so each loop fades out, restarts, and fades in. */
const LOOP_OUT_S = 2.5;
const LOOP_IN_S = 1.5;
const DUCK_LEVEL = 0.35;
/** The voice is normalized to about -19 LUFS; 0.9 keeps it clear of the effects' peaks. */
const VOICE_VOLUME = 0.9;
/** The voice lasts 5.4 s; the music stays low until it is done. */
const VOICE_MS = 5600;

function hiddenAudio(src: string, preload: '' | 'none' | 'auto'): HTMLAudioElement {
  const el = document.createElement('audio');
  el.src = src;
  el.preload = preload;
  el.hidden = true;
  el.setAttribute('aria-hidden', 'true');
  document.body.append(el);
  return el;
}

export function createMusic(): Music {
  const audio = hiddenAudio(trackUrl, 'none');
  // The voice is small (65 KB), so it loads with the page and plays without delay.
  const voice = hiddenAudio(voiceUrl, 'auto');
  let greeted = false;

  let ctx: AudioContext | null = null;
  let gain: GainNode | null = null;
  let unlocked = false;
  let enabled = true;
  let asleep = false;
  let hidden = false;
  let duckUntil = 0;
  let fade = 0; // on/off fade, 0..1
  let raf = 0;
  let last = 0;

  const wanted = (): boolean => unlocked && enabled && !asleep && !hidden;

  /** Routes the element through a gain node; without Web Audio, falls back to element volume. */
  const connect = (): void => {
    if (ctx !== null) return;
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor === undefined) return;
      ctx = new Ctor();
      gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination);
      audio.volume = 1; // the gain sets the level; browsers may also apply the element's volume
      const voiceGain = ctx.createGain();
      voiceGain.gain.value = VOICE_VOLUME;
      ctx.createMediaElementSource(voice).connect(voiceGain).connect(ctx.destination);
    } catch {
      ctx = null;
      gain = null;
    }
  };

  const setLevel = (v: number): void => {
    if (gain !== null) gain.gain.value = v;
    else audio.volume = Math.min(1, Math.max(0, v));
  };
  if (import.meta.env.DEV) {
    // Dev-only hook for headless checks: the music level actually being applied.
    Object.assign(window, {
      __jomMusic: () => +(gain?.gain.value ?? audio.volume).toFixed(3),
      __jomVoice: () => ({ paused: voice.paused, t: +voice.currentTime.toFixed(2), ready: voice.readyState }),
    });
  }

  /** Per frame: the on/off fade, the loop seam, and the duck, multiplied together. */
  const step = (now: number): void => {
    const dt = last === 0 ? 1 / 60 : Math.min(0.1, (now - last) / 1000);
    last = now;
    const on = wanted();
    fade = on ? Math.min(1, fade + dt / FADE_IN_S) : Math.max(0, fade - dt / FADE_OUT_S);
    const t = audio.currentTime;
    const left = Number.isFinite(audio.duration) ? audio.duration - t : Infinity;
    const seam = Math.min(1, left / LOOP_OUT_S, t / LOOP_IN_S);
    const duck = performance.now() < duckUntil ? DUCK_LEVEL : 1;
    setLevel(VOLUME * fade * Math.max(0, seam) * duck);
    if (!on && fade === 0) {
      audio.pause();
      raf = 0;
      last = 0;
      return;
    }
    raf = requestAnimationFrame(step);
  };

  const update = (): void => {
    // Muting, Light mode, or leaving the tab also silences the voice if it is still speaking.
    if (!wanted() && !voice.paused) voice.pause();
    if (hidden) {
      // Frames stop in a hidden tab, so a fade would never finish: stop at once.
      audio.pause();
      fade = 0;
      setLevel(0);
      return;
    }
    if (wanted()) {
      if (ctx?.state === 'suspended') void ctx.resume();
      if (audio.paused) {
        // play() rejects when the browser still blocks audio; the next gesture tries again.
        audio.play().catch(() => {
          unlocked = false;
        });
      }
    }
    // Nothing to fade before the first gesture: the track has not started.
    if (unlocked && raf === 0) raf = requestAnimationFrame(step);
  };

  audio.addEventListener('ended', () => {
    audio.currentTime = 0;
    if (wanted()) void audio.play().catch(() => {});
  });

  return {
    unlock() {
      if (unlocked) return;
      unlocked = true;
      connect(); // inside the gesture, so the context starts running
      if (!greeted && wanted()) {
        greeted = true; // once per visit, never again after a mute or a hidden tab
        duckUntil = performance.now() + VOICE_MS;
        void voice.play().catch(() => {});
      }
      update();
    },
    setEnabled(on) {
      enabled = on;
      update();
    },
    setAsleep(a) {
      asleep = a;
      update();
    },
    setHidden(h) {
      hidden = h;
      update();
    },
    duck(ms) {
      duckUntil = performance.now() + ms;
    },
  };
}
