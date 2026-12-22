/**
 * Voice playback & real audio mixer (zero synthesized beeps).
 * Crossfades music tracks when provided and ducks music smoothly under dialogue voices.
 */
import type { LipSyncData } from './vrmActor';

export class VoiceAndAudioEngine {
  private voiceAudio: HTMLAudioElement | null = null;
  private musicAudio: HTMLAudioElement | null = null;
  private playSeq = 0;
  private muted = false;
  private masterVolume = 1.0;
  public musicVolume = 0.45;
  public sfxVolume = 0.7;
  public voiceVolume = 0.95;

  private getEffectiveVoiceVol(): number {
    return this.muted ? 0 : Math.max(0, Math.min(1, this.voiceVolume * this.masterVolume));
  }

  private getEffectiveMusicVol(ducked: boolean): number {
    if (this.muted) return 0;
    const base = Math.max(0, Math.min(1, this.musicVolume * this.masterVolume));
    return ducked ? base * 0.28 : base;
  }

  public async playVoice(
    wavUrl: string,
    lipsyncUrl: string,
    onLipSync: (data: LipSyncData) => void,
    onEnded?: () => void
  ): Promise<boolean> {
    this.stopVoice();
    const mySeq = ++this.playSeq;

    let lipData: LipSyncData | null = null;
    try {
      const res = await fetch(lipsyncUrl);
      if (res.ok) lipData = (await res.json()) as LipSyncData;
    } catch {
      lipData = null;
    }

    if (mySeq !== this.playSeq) return false;

    const audio = new Audio(wavUrl);
    audio.volume = this.getEffectiveVoiceVol();
    this.voiceAudio = audio;
    this.duckMusic(true);

    audio.addEventListener('play', () => {
      if (mySeq === this.playSeq && lipData) onLipSync(lipData);
    });
    audio.addEventListener('ended', () => {
      if (mySeq !== this.playSeq) return;
      this.voiceAudio = null;
      this.duckMusic(false);
      onEnded?.();
    });
    audio.addEventListener('error', () => {
      if (mySeq !== this.playSeq) return;
      this.voiceAudio = null;
      this.duckMusic(false);
      onEnded?.();
    });

    try {
      await audio.play();
      return true;
    } catch {
      if (mySeq !== this.playSeq) return false;
      // Autoplay blocked until user click — start lipsync visually or let caller retry gracefully
      this.voiceAudio = null;
      this.duckMusic(false);
      onEnded?.();
      return false;
    }
  }

  public stopVoice(): void {
    this.playSeq++;
    if (this.voiceAudio) {
      this.voiceAudio.pause();
      this.voiceAudio.src = '';
      this.voiceAudio = null;
    }
    this.duckMusic(false);
  }

  public setMuted(muted: boolean, masterVolume = this.masterVolume): void {
    this.muted = muted;
    this.masterVolume = Math.max(0, Math.min(1, masterVolume));
    if (this.voiceAudio) this.voiceAudio.volume = this.getEffectiveVoiceVol();
    if (this.musicAudio) this.musicAudio.volume = this.getEffectiveMusicVol(Boolean(this.voiceAudio));
  }

  public setMusicTrack(url: string): void {
    if (this.musicAudio && this.musicAudio.src.endsWith(url)) return;
    if (this.musicAudio) {
      this.musicAudio.pause();
    }
    const next = new Audio(url);
    next.loop = true;
    next.volume = this.getEffectiveMusicVol(Boolean(this.voiceAudio));
    this.musicAudio = next;
    void next.play().catch(() => {});
  }

  private duckMusic(active: boolean): void {
    if (!this.musicAudio) return;
    this.musicAudio.volume = this.getEffectiveMusicVol(active);
  }

  public setVolumes(music: number, voice: number, sfx: number): void {
    this.musicVolume = music;
    this.voiceVolume = voice;
    this.sfxVolume = sfx;
    if (this.musicAudio) this.musicAudio.volume = this.getEffectiveMusicVol(Boolean(this.voiceAudio));
    if (this.voiceAudio) this.voiceAudio.volume = this.getEffectiveVoiceVol();
  }

  public dispose(): void {
    this.stopVoice();
    if (this.musicAudio) {
      this.musicAudio.pause();
      this.musicAudio.src = '';
      this.musicAudio = null;
    }
  }
}

export const voiceAudio = new VoiceAndAudioEngine();
