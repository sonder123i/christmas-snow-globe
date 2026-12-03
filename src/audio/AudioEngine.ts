import { AUDIO_TRACKS, type AudioTrackSpec } from '../config/audioTracks';
import type { AudioMetrics } from '../types/gift';

type MelodyKey = AudioTrackSpec['melodyPreset'];

interface NoteStep {
  midi: number;
  beats: number;
}

const MELODIES: Record<MelodyKey, NoteStep[]> = {
  // We Wish You a Merry Christmas (simplified music-box arrangement)
  wish: [
    { midi: 62, beats: 1 }, { midi: 67, beats: 1 }, { midi: 67, beats: 0.5 }, { midi: 69, beats: 0.5 },
    { midi: 67, beats: 0.5 }, { midi: 66, beats: 0.5 }, { midi: 64, beats: 1 }, { midi: 64, beats: 1 },
    { midi: 64, beats: 1 }, { midi: 69, beats: 1 }, { midi: 69, beats: 0.5 }, { midi: 71, beats: 0.5 },
    { midi: 69, beats: 0.5 }, { midi: 67, beats: 0.5 }, { midi: 66, beats: 1 }, { midi: 62, beats: 1 },
    { midi: 62, beats: 1 }, { midi: 71, beats: 1 }, { midi: 71, beats: 0.5 }, { midi: 72, beats: 0.5 },
    { midi: 71, beats: 0.5 }, { midi: 69, beats: 0.5 }, { midi: 67, beats: 1 }, { midi: 64, beats: 1 },
    { midi: 62, beats: 0.5 }, { midi: 62, beats: 0.5 }, { midi: 64, beats: 1 }, { midi: 69, beats: 1 },
    { midi: 66, beats: 1 }, { midi: 67, beats: 2 },
  ],
  // Jingle Bells chorus
  jingle: [
    { midi: 64, beats: 1 }, { midi: 64, beats: 1 }, { midi: 64, beats: 2 },
    { midi: 64, beats: 1 }, { midi: 64, beats: 1 }, { midi: 64, beats: 2 },
    { midi: 64, beats: 1 }, { midi: 67, beats: 1 }, { midi: 60, beats: 1.5 }, { midi: 62, beats: 0.5 },
    { midi: 64, beats: 4 },
    { midi: 65, beats: 1 }, { midi: 65, beats: 1 }, { midi: 65, beats: 1.5 }, { midi: 65, beats: 0.5 },
    { midi: 65, beats: 1 }, { midi: 64, beats: 1 }, { midi: 64, beats: 1 }, { midi: 64, beats: 0.5 }, { midi: 64, beats: 0.5 },
    { midi: 64, beats: 1 }, { midi: 62, beats: 1 }, { midi: 62, beats: 1 }, { midi: 64, beats: 1 },
    { midi: 62, beats: 2 }, { midi: 67, beats: 2 },
  ],
  // Silent Night opening
  silent: [
    { midi: 67, beats: 1.5 }, { midi: 69, beats: 0.5 }, { midi: 67, beats: 1 }, { midi: 64, beats: 3 },
    { midi: 67, beats: 1.5 }, { midi: 69, beats: 0.5 }, { midi: 67, beats: 1 }, { midi: 64, beats: 3 },
    { midi: 74, beats: 2 }, { midi: 74, beats: 1 }, { midi: 71, beats: 3 },
    { midi: 72, beats: 2 }, { midi: 72, beats: 1 }, { midi: 67, beats: 3 },
  ],
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private freqBuffer: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(128));

  private currentTrackIdx = 0;
  private customUrl: string | null = null;
  private customTitle: string | null = null;
  private isPlaying = false;
  private usingFallbackSynth = false;
  private synthTimer: number | null = null;
  private synthStep = 0;
  private windNode: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private muted = false;
  private listeners = new Set<() => void>();

  constructor() {
    this.ensureAudioElement();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.loop = true;
      this.audioEl.preload = 'none';
      const initialSrc = this.customUrl ?? AUDIO_TRACKS[this.currentTrackIdx]?.src ?? '';
      if (initialSrc) {
        this.audioEl.src = initialSrc;
      }
      this.audioEl.addEventListener('error', () => {
        if (this.isPlaying && !this.usingFallbackSynth) {
          this.startFallbackSynth();
        }
      });
    }
    return this.audioEl;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtor();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.9;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.72;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.65;

      this.musicGain.connect(this.analyser);
      this.analyser.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const el = this.ensureAudioElement();
    if (el && this.ctx && this.musicGain && !this.mediaSource) {
      try {
        this.mediaSource = this.ctx.createMediaElementSource(el);
        this.mediaSource.connect(this.musicGain);
      } catch {
        // Some environments restrict media source creation; fallback still works cleanly
      }
    }

    return this.ctx;
  }

  public getStatus(): {
    isPlaying: boolean;
    trackIndex: number;
    trackTitle: string;
    isCustomTrack: boolean;
    usingFallbackSynth: boolean;
    muted: boolean;
  } {
    const preset = AUDIO_TRACKS[this.currentTrackIdx] ?? AUDIO_TRACKS[0];
    return {
      isPlaying: this.isPlaying,
      trackIndex: this.currentTrackIdx,
      trackTitle: this.customTitle ?? preset.title,
      isCustomTrack: Boolean(this.customUrl),
      usingFallbackSynth: this.usingFallbackSynth,
      muted: this.muted,
    };
  }

  public warmUp(): void {
    const el = this.ensureAudioElement();
    if (!el) return;
    el.preload = 'auto';
    if (el.readyState === 0 && el.src) {
      el.load();
    }
  }

  public async play(): Promise<'playing' | 'blocked' | 'fallback'> {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    this.isPlaying = true;
    this.stopFallbackSynth();

    if (this.audioEl) {
      this.audioEl.preload = 'auto';
      const targetSrc = this.customUrl ?? AUDIO_TRACKS[this.currentTrackIdx]?.src ?? '';
      if (targetSrc && !this.audioEl.src.endsWith(targetSrc.replace('./', ''))) {
        this.audioEl.src = targetSrc;
      }
      try {
        await this.audioEl.play();
        this.usingFallbackSynth = false;
        this.startWindAmbience();
        this.notify();
        return 'playing';
      } catch (err) {
        const isAutoplayBlocked =
          err instanceof DOMException && err.name === 'NotAllowedError';
        if (isAutoplayBlocked) {
          // Real audio exists; wait cleanly for a user gesture instead of switching to synth
          this.isPlaying = false;
          this.usingFallbackSynth = false;
          this.notify();
          return 'blocked';
        }
        // MP3 missing or unsupported -> smoothly activate music-box celesta synthesizer
        this.startFallbackSynth();
        this.startWindAmbience();
        this.notify();
        return 'fallback';
      }
    }

    this.startFallbackSynth();
    this.notify();
    return 'fallback';
  }

  public pause(): void {
    this.isPlaying = false;
    this.audioEl?.pause();
    this.stopFallbackSynth();
    this.stopWindAmbience();
    this.notify();
  }

  public async togglePlay(): Promise<boolean> {
    if (this.isPlaying) {
      this.pause();
      return false;
    }
    await this.play();
    return true;
  }

  public async selectTrack(index: number): Promise<void> {
    const safeIdx = Math.max(0, Math.min(AUDIO_TRACKS.length - 1, index));
    if (this.customUrl) {
      URL.revokeObjectURL(this.customUrl);
      this.customUrl = null;
      this.customTitle = null;
    }
    this.currentTrackIdx = safeIdx;
    this.synthStep = 0;

    const targetSrc = AUDIO_TRACKS[safeIdx].src;
    if (this.audioEl && !this.audioEl.src.endsWith(targetSrc.replace('./', ''))) {
      this.audioEl.src = targetSrc;
    }

    if (this.isPlaying) {
      await this.play();
    } else {
      this.notify();
    }
  }

  public async loadCustomFile(file: File): Promise<void> {
    if (this.customUrl) {
      URL.revokeObjectURL(this.customUrl);
    }
    this.customUrl = URL.createObjectURL(file);
    this.customTitle = file.name.replace(/\.[^.]+$/, '');
    this.ensureContext();
    if (this.audioEl) {
      this.audioEl.src = this.customUrl;
    }
    await this.play();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.04);
    }
    this.notify();
  }

  public playCrankSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;

    const now = ctx.currentTime;
    for (let i = 0; i < 3; i += 1) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920 + i * 180, t);
      osc.frequency.exponentialRampToValueAtTime(240, t + 0.035);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.045);
    }
  }

  public playBellShakeSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;

    const bellFreqs = [1567.98, 2093.0, 2637.02, 3135.96, 3951.07];
    const now = ctx.currentTime;
    bellFreqs.forEach((freq, idx) => {
      const start = now + idx * 0.035 + Math.random() * 0.02;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.75);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.78);
    });
  }

  public playUnboxSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;

    const notes = [60, 64, 67, 71, 74, 79];
    const now = ctx.currentTime;
    notes.forEach((midi, idx) => {
      const start = now + idx * 0.065;
      this.triggerCelestaNote(midiToFreq(midi), start, 0.9, 0.14, this.sfxGain!);
    });
  }

  public playHeartMagicSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;

    const notes = [67, 71, 74, 78, 81, 86];
    const now = ctx.currentTime;
    notes.forEach((midi, idx) => {
      const start = now + idx * 0.08;
      this.triggerCelestaNote(midiToFreq(midi), start, 1.2, 0.13, this.sfxGain!);
    });
  }

  private triggerCelestaNote(
    freq: number,
    startTime: number,
    durationSec: number,
    peakGain: number,
    destination: AudioNode
  ): void {
    if (!this.ctx) return;
    const fundamental = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(freq, startTime);

    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, startTime);

    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.24, startTime);
    harmGain.gain.exponentialRampToValueAtTime(0.01, startTime + durationSec * 0.5);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + durationSec);

    fundamental.connect(env);
    harmonic.connect(harmGain);
    harmGain.connect(env);
    env.connect(destination);

    fundamental.start(startTime);
    harmonic.start(startTime);
    fundamental.stop(startTime + durationSec + 0.04);
    harmonic.stop(startTime + durationSec + 0.04);
  }

  private startFallbackSynth(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    this.stopFallbackSynth();
    this.usingFallbackSynth = true;
    this.synthStep = 0;

    const track = AUDIO_TRACKS[this.currentTrackIdx] ?? AUDIO_TRACKS[0];
    const melody = MELODIES[track.melodyPreset];
    const msPerBeat = (60 / track.fallbackTempoBpm) * 1000;

    const scheduleNext = () => {
      if (!this.isPlaying || !this.usingFallbackSynth || !this.ctx || !this.musicGain) return;
      const step = melody[this.synthStep % melody.length];
      this.synthStep += 1;

      const freq = midiToFreq(step.midi + 12);
      const dur = Math.max(0.45, (step.beats * msPerBeat) / 1000);
      this.triggerCelestaNote(freq, this.ctx.currentTime + 0.02, dur * 1.15, 0.22, this.musicGain);

      // Gentle bass chime on downbeats
      if (this.synthStep % 4 === 1) {
        this.triggerCelestaNote(midiToFreq(step.midi - 12), this.ctx.currentTime + 0.02, dur * 1.4, 0.12, this.musicGain);
      }

      this.synthTimer = window.setTimeout(scheduleNext, step.beats * msPerBeat);
    };

    scheduleNext();
  }

  private stopFallbackSynth(): void {
    if (this.synthTimer !== null) {
      window.clearTimeout(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private startWindAmbience(): void {
    if (!this.ctx || !this.sfxGain || this.windNode) return;
    const sampleRate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, sampleRate * 3, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.045;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start();

    this.windNode = src;
    this.windGain = gain;
  }

  private stopWindAmbience(): void {
    if (this.windNode) {
      try {
        this.windNode.stop();
        this.windNode.disconnect();
      } catch {
        // ignore if already stopped
      }
      this.windNode = null;
    }
    if (this.windGain) {
      this.windGain.disconnect();
      this.windGain = null;
    }
  }

  public getMetrics(): AudioMetrics {
    if (!this.analyser || !this.isPlaying) {
      return { average: 0, bass: 0, mid: 0, high: 0 };
    }
    this.analyser.getByteFrequencyData(this.freqBuffer);
    const len = this.freqBuffer.length;
    if (len === 0) return { average: 0, bass: 0, mid: 0, high: 0 };

    let total = 0;
    let bassSum = 0;
    let midSum = 0;
    let highSum = 0;
    const bassEnd = Math.min(8, len);
    const midEnd = Math.min(32, len);
    const highEnd = Math.min(72, len);

    for (let i = 0; i < len; i += 1) {
      const v = this.freqBuffer[i];
      total += v;
      if (i < bassEnd) bassSum += v;
      else if (i < midEnd) midSum += v;
      else if (i < highEnd) highSum += v;
    }

    return {
      average: total / (len * 255),
      bass: bassSum / (Math.max(1, bassEnd) * 255),
      mid: midSum / (Math.max(1, midEnd - bassEnd) * 255),
      high: highSum / (Math.max(1, highEnd - midEnd) * 255),
    };
  }

  public dispose(): void {
    this.pause();
    if (this.customUrl) {
      URL.revokeObjectURL(this.customUrl);
      this.customUrl = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioEngine = new AudioEngine();
