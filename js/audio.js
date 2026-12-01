import { ASSET_CONFIG } from './assets.js';

/**
 * Sound Effect Manager.
 *
 * Uses custom MP3 files from assets/audio/ when supplied. When an MP3 slot is
 * empty, falls back to crisp retro 8-bit Web Audio API sound effects.
 * Respects the SFX ON/OFF toggle persisted via StorageManager.
 */

export class AudioManager {
  constructor(storage, audioConfig = ASSET_CONFIG.audio) {
    this.storage = storage;
    this.config = audioConfig;
    this.enabled = this.storage ? this.storage.getSoundEnabled() : true;
    this.audioCtx = null;
    this.slots = {};

    for (const [key, path] of Object.entries(this.config)) {
      this.slots[key] = {
        path,
        available: false,
        template: null,
      };
    }
  }

  /**
   * Probes configured MP3 slots once at startup; missing slots use retro synth fallback.
   */
  async preloadAll() {
    const checks = Object.values(this.slots).map(async (slot) => {
      if (!slot.path) return;
      try {
        const res = await fetch(slot.path, { method: 'HEAD' });
        if (res.ok) {
          const audio = new Audio(slot.path);
          audio.preload = 'auto';
          slot.template = audio;
          slot.available = true;
        }
      } catch {
        slot.available = false;
      }
    });

    await Promise.all(checks);
  }

  isEnabled() {
    return this.enabled;
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
    if (this.storage) {
      this.storage.saveSoundEnabled(this.enabled);
    }
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  #getAudioContext() {
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  #playTone(freq, duration, { type = 'square', volume = 0.12, delay = 0, slideTo = null } = {}) {
    const ctx = this.#getAudioContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), startTime + duration);
    }

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  #playRetroFallback(slotName) {
    switch (slotName) {
      case 'correct':
        this.#playTone(587.33, 0.07, { type: 'square', volume: 0.1 });
        this.#playTone(880, 0.09, { type: 'square', volume: 0.1, delay: 0.055 });
        break;
      case 'answerComplete':
        this.#playTone(523.25, 0.08, { type: 'square', volume: 0.11, delay: 0 });
        this.#playTone(659.25, 0.08, { type: 'square', volume: 0.11, delay: 0.07 });
        this.#playTone(783.99, 0.08, { type: 'square', volume: 0.11, delay: 0.14 });
        this.#playTone(1046.5, 0.16, { type: 'square', volume: 0.12, delay: 0.21 });
        break;
      case 'wrong':
        this.#playTone(220, 0.12, { type: 'sawtooth', volume: 0.11, slideTo: 130 });
        this.#playTone(150, 0.16, { type: 'sawtooth', volume: 0.11, delay: 0.1, slideTo: 85 });
        break;
      case 'gameOver':
        this.#playTone(392.0, 0.14, { type: 'square', volume: 0.11, delay: 0 });
        this.#playTone(349.23, 0.14, { type: 'square', volume: 0.11, delay: 0.15 });
        this.#playTone(311.13, 0.14, { type: 'square', volume: 0.11, delay: 0.3 });
        this.#playTone(261.63, 0.32, { type: 'square', volume: 0.12, delay: 0.45, slideTo: 196 });
        break;
      case 'buttonClick':
        this.#playTone(680, 0.045, { type: 'square', volume: 0.07, slideTo: 520 });
        break;
      default:
        break;
    }
  }

  play(slotName) {
    if (!this.enabled) return;
    const slot = this.slots[slotName];

    if (slot && slot.available && slot.template) {
      try {
        const instance = slot.template.cloneNode();
        instance.volume = 0.85;
        const playPromise = instance.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
        return;
      } catch {
        // Fall through to retro synth fallback
      }
    }

    this.#playRetroFallback(slotName);
  }
}
