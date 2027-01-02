import {
  getBlockSoundCategory,
  type SoundCategory,
} from "../registry/gameRegistry";

type SoundAction = "step" | "hit" | "break" | "place";
type GrainSpec = readonly [
  useWarm: boolean,
  delay: number,
  duration: number,
  filterType: BiquadFilterType,
  freq: number,
  q: number,
  gainVal: number,
];

const SOUND_PROFILES: Record<
  SoundAction,
  Record<SoundCategory, GrainSpec[]>
> = {
  step: {
    grass: [
      [true, 0, 0.055, "lowpass", 340, 0.7, 0.24],
      [false, 0, 0.024, "bandpass", 2300, 1.8, 0.09],
      [false, 0.022, 0.028, "bandpass", 3100, 1.6, 0.08],
    ],
    dirt: [
      [true, 0, 0.06, "lowpass", 270, 0.8, 0.25],
      [true, 0.005, 0.028, "bandpass", 920, 1.4, 0.15],
      [false, 0.026, 0.025, "bandpass", 1450, 1.5, 0.09],
    ],
    wood: [
      [true, 0, 0.05, "bandpass", 250, 5.5, 0.28],
      [true, 0, 0.038, "bandpass", 560, 4.5, 0.18],
      [false, 0, 0.016, "bandpass", 1500, 2.0, 0.07],
    ],
    leaves: [
      [false, 0, 0.028, "bandpass", 2700, 1.2, 0.08],
      [false, 0.02, 0.032, "bandpass", 3600, 1.1, 0.09],
      [false, 0.044, 0.025, "bandpass", 2200, 1.3, 0.06],
    ],
    stone: [
      [true, 0, 0.035, "bandpass", 350, 2.4, 0.22],
      [false, 0, 0.02, "bandpass", 1750, 3.0, 0.16],
      [false, 0.018, 0.016, "bandpass", 2600, 2.6, 0.08],
    ],
  },
  hit: {
    grass: [
      [true, 0, 0.045, "lowpass", 420, 0.8, 0.22],
      [false, 0, 0.03, "bandpass", 2100, 1.6, 0.13],
    ],
    dirt: [
      [true, 0, 0.045, "lowpass", 320, 0.9, 0.24],
      [true, 0.008, 0.03, "bandpass", 950, 1.5, 0.16],
    ],
    wood: [
      [true, 0, 0.055, "bandpass", 280, 6.5, 0.36],
      [true, 0, 0.04, "bandpass", 640, 5.5, 0.24],
      [false, 0, 0.015, "bandpass", 1700, 2.2, 0.09],
    ],
    leaves: [
      [false, 0, 0.025, "bandpass", 2900, 1.2, 0.11],
      [false, 0.018, 0.025, "bandpass", 3900, 1.2, 0.09],
    ],
    stone: [
      [true, 0, 0.035, "bandpass", 460, 4.2, 0.24],
      [false, 0, 0.022, "bandpass", 1950, 3.6, 0.2],
    ],
  },
  break: {
    grass: [
      [true, 0, 0.1, "lowpass", 300, 0.7, 0.38],
      [false, 0, 0.04, "bandpass", 1700, 1.4, 0.2],
      [false, 0.03, 0.045, "bandpass", 2500, 1.4, 0.18],
      [false, 0.065, 0.04, "bandpass", 1300, 1.3, 0.14],
    ],
    dirt: [
      [true, 0, 0.11, "lowpass", 250, 0.8, 0.42],
      [true, 0.01, 0.045, "bandpass", 800, 1.3, 0.24],
      [false, 0.04, 0.04, "bandpass", 1250, 1.4, 0.16],
      [true, 0.075, 0.045, "bandpass", 620, 1.2, 0.18],
    ],
    wood: [
      [true, 0, 0.09, "bandpass", 220, 6.0, 0.46],
      [true, 0, 0.065, "bandpass", 490, 5.0, 0.32],
      [false, 0.022, 0.03, "bandpass", 1850, 2.5, 0.2],
      [false, 0.055, 0.03, "bandpass", 1400, 2.2, 0.15],
    ],
    leaves: [
      [false, 0, 0.035, "bandpass", 2400, 1.1, 0.14],
      [false, 0.022, 0.04, "bandpass", 3500, 1.1, 0.16],
      [false, 0.05, 0.04, "bandpass", 2900, 1.2, 0.12],
      [false, 0.08, 0.035, "bandpass", 1900, 1.2, 0.09],
    ],
    stone: [
      [true, 0, 0.07, "bandpass", 230, 2.2, 0.38],
      [false, 0, 0.035, "bandpass", 1250, 2.4, 0.3],
      [false, 0.03, 0.028, "bandpass", 2200, 2.8, 0.2],
      [false, 0.062, 0.03, "bandpass", 1550, 2.6, 0.18],
      [false, 0.095, 0.032, "bandpass", 980, 2.2, 0.14],
    ],
  },
  place: {
    grass: [
      [true, 0, 0.075, "lowpass", 370, 0.8, 0.36],
      [false, 0, 0.032, "bandpass", 1950, 1.5, 0.16],
    ],
    dirt: [
      [true, 0, 0.08, "lowpass", 310, 0.9, 0.38],
      [true, 0.008, 0.035, "bandpass", 980, 1.4, 0.2],
    ],
    wood: [
      [true, 0, 0.07, "bandpass", 240, 6.5, 0.42],
      [true, 0, 0.05, "bandpass", 530, 5.5, 0.28],
    ],
    leaves: [
      [false, 0, 0.032, "bandpass", 2600, 1.2, 0.14],
      [false, 0.02, 0.03, "bandpass", 3300, 1.2, 0.12],
    ],
    stone: [
      [true, 0, 0.055, "bandpass", 270, 2.5, 0.38],
      [false, 0, 0.024, "bandpass", 1550, 3.0, 0.24],
    ],
  },
};

class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private warmNoiseBuffer: AudioBuffer | null = null;
  private volume = 0.55;
  private unlockAttached = false;

  constructor() {
    this.attachUnlockListeners();
  }

  private attachUnlockListeners() {
    if (typeof window === "undefined" || this.unlockAttached) return;
    this.unlockAttached = true;

    const unlock = () => {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
    };

    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (
          window as unknown as {
            webkitAudioContext?: typeof AudioContext;
          }
        ).webkitAudioContext;

      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);

      const bufferSize = this.ctx.sampleRate;

      // 1. Белый шум (для хруста листвы, крошки камня и травинок)
      const whiteBuf = this.ctx.createBuffer(
        1,
        bufferSize,
        this.ctx.sampleRate,
      );
      const whiteData = whiteBuf.getChannelData(0);

      // 2. Розовый шум (тёплый, плотный, без радиошипения — для земли, дерева и основы ударов)
      const warmBuf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const warmData = warmBuf.getChannelData(0);

      let b0 = 0,
        b1 = 0,
        b2 = 0;

      for (let i = 0; i < bufferSize; i++) {
        const w = Math.random() * 2 - 1;
        whiteData[i] = w;

        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        const pink = (b0 + b1 + b2 + w * 0.1848) * 0.22;
        warmData[i] = Math.max(-1, Math.min(1, pink));
      }

      this.whiteNoiseBuffer = whiteBuf;
      this.warmNoiseBuffer = warmBuf;
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  public setVolume(value: number) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  private jitter(base: number, spread = 0.14) {
    return base * (1 - spread + Math.random() * spread * 2);
  }

  private playGrain(
    useWarm: boolean,
    delay: number,
    duration: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    gainVal: number,
    endFreq?: number,
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const buffer = useWarm ? this.warmNoiseBuffer : this.whiteNoiseBuffer;
    if (!buffer) return;

    const startTime = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, freq), startTime);
    if (endFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        startTime + duration,
      );
    }
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    const safeGain = Math.max(0.001, gainVal);
    gain.gain.setValueAtTime(safeGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    const offset = Math.random() * 0.55;
    src.start(startTime, offset, duration + 0.015);
  }

  private playProfile(
    action: SoundAction,
    blockType: number,
    spread: number,
    volumeMultiplier = 1,
  ) {
    const p = this.jitter(1, spread);
    const category = getBlockSoundCategory(blockType);
    const grains = SOUND_PROFILES[action][category];

    for (const [
      useWarm,
      delay,
      duration,
      filterType,
      freq,
      q,
      gain,
    ] of grains) {
      this.playGrain(
        useWarm,
        delay,
        duration,
        filterType,
        freq * p,
        q,
        gain * volumeMultiplier,
      );
    }
  }

  public playStep(blockType: number, volumeMultiplier = 1) {
    this.playProfile("step", blockType, 0.12, volumeMultiplier);
  }

  public playJump(blockType: number) {
    this.playStep(blockType, 0.55);
  }

  public playLand(blockType: number) {
    this.playStep(blockType, 1.2);
    this.playGrain(true, 0.02, 0.07, "lowpass", 220, 0.8, 0.24);
  }

  public playHit(blockType: number) {
    this.playProfile("hit", blockType, 0.12);
  }

  public playBreak(blockType: number) {
    this.playProfile("break", blockType, 0.1);
  }

  public playPlace(blockType: number) {
    this.playProfile("place", blockType, 0.1);
  }

  public playPickup() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const pitch = 0.85 + Math.random() * 0.4;

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(680 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(1550 * pitch, now + 0.032);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.036);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playSplash(intensity = 1) {
    const p = this.jitter(1, 0.12);
    const v = Math.max(0.45, Math.min(1.4, intensity));

    this.playGrain(true, 0, 0.14, "lowpass", 420 * p, 1.0, 0.34 * v, 160 * p);
    this.playGrain(
      false,
      0.01,
      0.16,
      "bandpass",
      1400 * p,
      1.1,
      0.24 * v,
      750 * p,
    );
    this.playGrain(
      false,
      0.05,
      0.14,
      "bandpass",
      2600 * p,
      1.4,
      0.14 * v,
      1100 * p,
    );
    this.playGrain(
      false,
      0.11,
      0.12,
      "bandpass",
      1800 * p,
      1.5,
      0.1 * v,
      900 * p,
    );
  }

  public playSwim() {
    const p = this.jitter(1, 0.14);
    this.playGrain(true, 0, 0.11, "bandpass", 520 * p, 1.4, 0.16, 280 * p);
    this.playGrain(
      false,
      0.025,
      0.09,
      "bandpass",
      1150 * p,
      1.6,
      0.08,
      650 * p,
    );
  }

  public playHurt() {
    const p = this.jitter(1, 0.1);

    this.playGrain(true, 0, 0.14, "lowpass", 340 * p, 1.2, 0.45, 110 * p);
    this.playGrain(true, 0.005, 0.09, "bandpass", 780 * p, 2.2, 0.32, 320 * p);
    this.playGrain(false, 0, 0.045, "bandpass", 1900 * p, 2.0, 0.22, 950 * p);
  }

  public playEat() {
    const p = this.jitter(1, 0.12);
    this.playGrain(false, 0, 0.055, "bandpass", 1450 * p, 1.4, 0.24, 900 * p);
    this.playGrain(true, 0.01, 0.06, "lowpass", 520 * p, 1.0, 0.22);
    this.playGrain(
      false,
      0.09,
      0.05,
      "bandpass",
      1750 * p,
      1.5,
      0.22,
      1050 * p,
    );
    this.playGrain(true, 0.1, 0.055, "lowpass", 480 * p, 1.0, 0.2);
    this.playGrain(false, 0.18, 0.06, "bandpass", 1550 * p, 1.3, 0.2, 850 * p);
  }

  public playBowShoot(power: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const pitch = 0.85 + Math.random() * 0.15 + power * 0.18;

    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(82 * pitch, now + 0.12);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.18, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);

    this.playGrain(
      false,
      0.005,
      0.11,
      "bandpass",
      1500 * pitch,
      1.6,
      0.14 + power * 0.08,
      700 * pitch,
    );
  }

  public playArrowHit() {
    const p = this.jitter(1, 0.12);
    this.playGrain(true, 0, 0.055, "bandpass", 440 * p, 3.2, 0.24, 180 * p);
    this.playGrain(false, 0, 0.032, "bandpass", 1850 * p, 2.4, 0.18, 900 * p);
  }

  public playMobHurt() {
    const p = this.jitter(1, 0.1);
    this.playGrain(true, 0, 0.09, "lowpass", 360 * p, 1.3, 0.34, 130 * p);
    this.playGrain(false, 0, 0.035, "bandpass", 1600 * p, 1.8, 0.16, 850 * p);
  }

  public playPigOink(pitchScale = 1) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const p = this.jitter(1, 0.1) * pitchScale;

    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(165 * p, now);
    osc.frequency.exponentialRampToValueAtTime(220 * p, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(140 * p, now + 0.16);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(420 * p, now);
    filter.Q.setValueAtTime(2.6, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.18);
  }
}

export const soundManager = new SoundManager();
