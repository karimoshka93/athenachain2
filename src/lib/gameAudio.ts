// Synthesized studio sound effects using Web Audio API (no external audio assets required)

const SOUND_STORAGE_KEY = 'athena_game_sound_enabled';

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;

  constructor() {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(SOUND_STORAGE_KEY);
      if (saved !== null) {
        this.enabled = saved === 'true';
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(val: boolean): void {
    this.enabled = val;
    if (typeof window !== 'undefined') {
      localStorage.setItem(SOUND_STORAGE_KEY, String(val));
    }
  }

  public toggle(): boolean {
    this.setEnabled(!this.enabled);
    if (this.enabled) {
      this.click();
    }
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public click() {
    this.tone(520, 0.045, 'triangle', 0.05, 0, 320);
  }

  public wheelTick() {
    this.tone(880, 0.032, 'triangle', 0.055, 0, 420);
  }

  public reelTick() {
    this.tone(360, 0.03, 'square', 0.022, 0, 220);
  }

  public reelLock(reelIdx = 0) {
    const base = 220 + reelIdx * 65;
    this.tone(base, 0.09, 'triangle', 0.09, 0, base * 0.65);
    this.tone(base * 2, 0.06, 'sine', 0.04, 0.015);
  }

  public scratchTick() {
    this.tone(1400 + Math.random() * 500, 0.028, 'triangle', 0.018, 0, 900);
  }

  public cardFlip() {
    this.tone(420, 0.07, 'sine', 0.05, 0, 680);
  }

  public cardMatch() {
    this.tone(523.25, 0.12, 'sine', 0.07, 0);
    this.tone(659.25, 0.16, 'sine', 0.07, 0.08);
  }

  public snakeEat() {
    this.tone(587.33, 0.09, 'sine', 0.07, 0, 880);
    this.tone(880, 0.12, 'triangle', 0.05, 0.05, 1174.66);
  }

  public snakeTurn() {
    this.tone(240, 0.025, 'sine', 0.025, 0, 180);
  }

  public winFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.24, 'triangle', 0.08, idx * 0.08);
      this.tone(n * 1.5, 0.18, 'sine', 0.035, idx * 0.08 + 0.02);
    });
  }

  public loseTone() {
    this.tone(220, 0.18, 'sawtooth', 0.045, 0, 140);
    this.tone(165, 0.24, 'triangle', 0.05, 0.12, 95);
  }
}

export const gameAudio = new GameAudioEngine();
