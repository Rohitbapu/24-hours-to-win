import type { ColorGradeConfig, QualityLevel } from '../core/types';

export interface MusicMood {
  tempoBpm: number;
  notes: number[];
  wave: OscillatorType;
  gain: number;
}

const MOODS: Record<string, MusicMood> = {
  hostel_night: { tempoBpm: 76, notes: [220, 261.63, 329.63, 293.66, 196, 246.94, 293.66, 261.63], wave: 'triangle', gain: 0.05 },
  morning_rush: { tempoBpm: 112, notes: [261.63, 329.63, 392, 440, 392, 329.63, 293.66, 392], wave: 'sine', gain: 0.048 },
  investigation: { tempoBpm: 88, notes: [196, 233.08, 293.66, 261.63, 174.61, 220, 261.63, 233.08], wave: 'sine', gain: 0.048 },
  cyber_city: { tempoBpm: 124, notes: [110, 110, 164.81, 146.83, 130.81, 130.81, 196, 164.81], wave: 'sawtooth', gain: 0.025 },
  auditorium: { tempoBpm: 96, notes: [261.63, 329.63, 392, 523.25, 493.88, 392, 329.63, 293.66], wave: 'triangle', gain: 0.042 },
};

class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private currentMood: string | null = null;
  private muted = false;
  private volume = 0.55;

  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean, volume = this.volume): void {
    this.muted = muted;
    this.volume = volume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : volume, this.ctx.currentTime, 0.05);
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public setMood(mood: keyof typeof MOODS): void {
    if (this.currentMood === mood && this.musicTimer !== null) return;
    this.currentMood = mood;
    this.stopMusic();
    const cfg = MOODS[mood];
    if (!cfg) return;
    const intervalMs = Math.round((60 / cfg.tempoBpm) * 1000 * 0.5);
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const freq = cfg.notes[this.step % cfg.notes.length];
      this.step++;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = cfg.wave;
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(mood === 'cyber_city' ? 680 : 1400, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(cfg.gain, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (intervalMs / 1000) * 1.45);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + (intervalMs / 1000) * 1.5);
    }, intervalMs);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(freq: number, endFreq: number, dur: number, type: OscillatorType, gainAmt: number): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    g.gain.setValueAtTime(gainAmt, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playStep(): void {
    const pitch = 95 + Math.random() * 25;
    this.playTone(pitch, 52, 0.06, 'triangle', 0.04);
  }

  public playInteract(): void {
    this.playTone(520, 740, 0.09, 'sine', 0.11);
  }

  public playChoice(): void {
    this.playTone(440, 660, 0.11, 'triangle', 0.12);
  }

  public playNotification(): void {
    this.playTone(880, 1175, 0.08, 'sine', 0.09);
    setTimeout(() => this.playTone(1175, 1320, 0.12, 'sine', 0.08), 85);
  }

  public playSuccess(): void {
    this.playTone(523.25, 523.25, 0.1, 'triangle', 0.12);
    setTimeout(() => this.playTone(659.25, 659.25, 0.11, 'triangle', 0.12), 90);
    setTimeout(() => this.playTone(783.99, 1046.5, 0.25, 'triangle', 0.13), 185);
  }

  public playError(): void {
    this.playTone(210, 115, 0.28, 'sawtooth', 0.085);
  }

  public playSpawnBug(): void {
    this.playTone(300, 120, 0.18, 'square', 0.065);
    setTimeout(() => this.playTone(420, 180, 0.18, 'sawtooth', 0.055), 110);
  }

  public playPortal(): void {
    this.playTone(220, 880, 0.5, 'sine', 0.12);
    setTimeout(() => this.playTone(330, 1100, 0.45, 'triangle', 0.08), 90);
  }

  public playRing(): void {
    this.playTone(620, 620, 0.14, 'sine', 0.07);
    setTimeout(() => this.playTone(760, 760, 0.18, 'sine', 0.07), 160);
  }

  public playTick(urgent = false): void {
    this.playTone(urgent ? 980 : 660, urgent ? 820 : 580, 0.045, 'triangle', urgent ? 0.065 : 0.035);
  }
}

export const audio = new AudioSystem();
export type { ColorGradeConfig, QualityLevel };
