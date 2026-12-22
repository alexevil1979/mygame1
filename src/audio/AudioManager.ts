import { eventBus } from '../core/EventBus';
import { saveSystem } from '../systems/SaveSystem';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private lastPlayed = new Map<string, number>();
  private musicTimer: number | null = null;
  private musicStep = 0;
  private currentMusicMode: 'menu' | 'world' | 'boss' = 'menu';
  private worldPreset = 0;
  private unsub: () => void;

  constructor() {
    this.unsub = eventBus.on('audio:play', ({ key, volume, pitch }) => {
      this.playSfx(key, volume ?? 1, pitch ?? 1);
    });
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
      this.startMusicLoop();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  applyVolumes(): void {
    if (!this.masterGain || !this.musicGain || !this.sfxGain || !this.ctx) return;
    const s = saveSystem.data.settings;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(s.muted ? 0 : s.masterVolume, now, 0.04);
    this.musicGain.gain.setTargetAtTime(s.musicVolume * 0.24, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(s.sfxVolume * 0.45, now, 0.03);
  }

  setMusicContext(mode: 'menu' | 'world' | 'boss', preset = 0): void {
    this.currentMusicMode = mode;
    this.worldPreset = preset % 3;
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const scales = [
      [220, 261.63, 293.66, 329.63, 392.0, 440.0], // heroic minor/pentatonic
      [246.94, 293.66, 329.63, 369.99, 440.0, 493.88], // bright adventurous
      [196.0, 233.08, 261.63, 293.66, 349.23, 392.0], // dark synth drive
    ];
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (saveSystem.data.settings.muted || saveSystem.data.settings.musicVolume <= 0.01) return;

      const now = this.ctx.currentTime;
      const scale = scales[this.currentMusicMode === 'boss' ? 2 : this.worldPreset];
      const idx = this.musicStep % 8;
      this.musicStep++;

      // Bass pulse
      if (idx % 2 === 0 || this.currentMusicMode === 'boss') {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = this.currentMusicMode === 'boss' ? 'sawtooth' : 'triangle';
        const root = scale[0] * 0.5 * (idx >= 4 ? 1.122 : 1);
        osc.frequency.setValueAtTime(root, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(this.currentMusicMode === 'menu' ? 0.2 : 0.34, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.3);
      }

      // Melody pluck
      const pattern = this.currentMusicMode === 'menu' ? [0, -1, 2, 3, -1, 4, 2, -1] : [0, 2, 3, 2, 4, 3, 5, 4];
      const noteIdx = pattern[idx];
      if (noteIdx >= 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = this.currentMusicMode === 'boss' ? 'square' : 'sine';
        osc.frequency.setValueAtTime(scale[noteIdx], now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(this.currentMusicMode === 'menu' ? 0.12 : 0.16, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.24);
      }
    }, 290);
  }

  playSfx(key: string, volume = 1, pitch = 1): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    if (saveSystem.data.settings.muted) return;

    const nowMs = performance.now();
    const minInterval =
      key === 'shoot' || key === 'hit' ? 75 : key === 'coin' ? 55 : key === 'explosion' ? 110 : 40;
    const prev = this.lastPlayed.get(key) ?? 0;
    if (nowMs - prev < minInterval) return;
    this.lastPlayed.set(key, nowMs);

    const now = this.ctx.currentTime;
    const v = Math.max(0.05, Math.min(1.5, volume));

    switch (key) {
      case 'shoot':
        this.tone(520 * pitch, 190 * pitch, 0.06, 'square', 0.12 * v, now);
        break;
      case 'sniper':
        this.tone(1100 * pitch, 240 * pitch, 0.11, 'sawtooth', 0.16 * v, now);
        break;
      case 'cannon':
        this.tone(160, 42, 0.22, 'sawtooth', 0.28 * v, now);
        this.noiseBurst(0.14, 0.2 * v, now);
        break;
      case 'explosion':
        this.tone(110, 28, 0.3, 'sawtooth', 0.28 * v, now);
        this.noiseBurst(0.24, 0.26 * v, now);
        break;
      case 'gate_pos':
        this.tone(440, 660, 0.1, 'triangle', 0.24 * v, now);
        this.tone(660, 880, 0.14, 'sine', 0.22 * v, now + 0.06);
        break;
      case 'gate_neg':
        this.tone(240, 120, 0.22, 'sawtooth', 0.22 * v, now);
        break;
      case 'coin':
        this.tone(980 * pitch, 1320 * pitch, 0.08, 'sine', 0.16 * v, now);
        break;
      case 'buff':
        this.tone(392, 784, 0.2, 'triangle', 0.25 * v, now);
        this.tone(523, 1046, 0.24, 'sine', 0.2 * v, now + 0.08);
        break;
      case 'rescue':
        this.tone(523, 659, 0.1, 'triangle', 0.22 * v, now);
        this.tone(659, 1046, 0.18, 'triangle', 0.22 * v, now + 0.08);
        break;
      case 'boss_roar':
        this.tone(140, 48, 0.65, 'sawtooth', 0.38 * v, now);
        this.tone(105, 36, 0.65, 'square', 0.2 * v, now + 0.04);
        break;
      case 'ability':
        this.tone(260, 920, 0.26, 'sawtooth', 0.26 * v, now);
        this.noiseBurst(0.32, 0.28 * v, now + 0.12);
        break;
      case 'victory':
        this.tone(523.25, 523.25, 0.12, 'triangle', 0.26 * v, now);
        this.tone(659.25, 659.25, 0.12, 'triangle', 0.26 * v, now + 0.12);
        this.tone(783.99, 783.99, 0.14, 'triangle', 0.28 * v, now + 0.24);
        this.tone(1046.5, 1046.5, 0.38, 'sine', 0.32 * v, now + 0.38);
        break;
      case 'defeat':
        this.tone(330, 260, 0.18, 'sawtooth', 0.22 * v, now);
        this.tone(260, 140, 0.42, 'sawtooth', 0.24 * v, now + 0.18);
        break;
      case 'click':
      default:
        this.tone(620, 480, 0.045, 'triangle', 0.12 * v, now);
        break;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freqStart), startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), startTime + duration);
    g.gain.setValueAtTime(volume, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private noiseBurst(duration: number, volume: number, startTime: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, startTime);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    source.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    source.start(startTime);
    source.stop(startTime + duration + 0.02);
  }

  dispose(): void {
    this.unsub();
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.ctx?.close().catch(() => {});
  }
}
