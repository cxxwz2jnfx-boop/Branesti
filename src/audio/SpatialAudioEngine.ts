import { CONSTANTS } from '../config/Constants';
import type { EventBus } from '../core/EventBus';
import type { SettingsManager } from '../core/SettingsManager';
import { SfxSynth } from './SfxSynth';

/**
 * Spatial Web Audio Engine:
 * - Initialized cleanly on first user gesture (zero autoplay errors)
 * - Dynamic BiquadFilterNode low-pass (850 Hz) whenever the player enters an interior or sewer
 * - Synthesizes all SFX & distance attenuation without external audio files
 */
export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private exteriorFilter: BiquadFilterNode | null = null;

  private synth = new SfxSynth();
  private bus: EventBus;
  private settings: SettingsManager;
  private listenerPos = { x: 0, y: 0, z: 0 };
  private indoorMuffled = false;
  private unlockBound: () => void;

  constructor(bus: EventBus, settings: SettingsManager) {
    this.bus = bus;
    this.settings = settings;

    this.unlockBound = () => this.ensureContext();
    window.addEventListener('pointerdown', this.unlockBound, { passive: true });
    window.addEventListener('keydown', this.unlockBound, { passive: true });

    this.bus.on('sfxTrigger', (ev) => {
      if (!this.ctx || !this.sfxGain) return;
      let att = ev.volume ?? 1.0;
      if (ev.x !== undefined && ev.z !== undefined) {
        const d = Math.hypot(ev.x - this.listenerPos.x, ev.z - this.listenerPos.z);
        att *= Math.max(0.05, Math.min(1, 1 - d / 110));
      }
      if (att > 0.03) {
        this.synth.play(this.ctx, this.sfxGain, ev.id, att);
      }
    });

    this.bus.on('settingsChanged', () => this.applyVolumes());
  }

  public get audioContext(): AudioContext | null {
    return this.ctx;
  }

  public get ambienceDestination(): AudioNode | null {
    return this.exteriorFilter;
  }

  public ensureContext(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.exteriorFilter = this.ctx.createBiquadFilter();
      this.exteriorFilter.type = 'lowpass';
      this.exteriorFilter.frequency.value = CONSTANTS.AUDIO.OUTDOOR_LOWPASS_HZ;

      this.sfxGain.connect(this.masterGain);
      this.exteriorFilter.connect(this.ambienceGain);
      this.ambienceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    } catch {
      // Ignore Web Audio restriction errors in headless mode
    }
  }

  public setIndoorMuffled(muffled: boolean): void {
    this.indoorMuffled = muffled;
    if (this.ctx && this.exteriorFilter) {
      const targetHz = muffled ? CONSTANTS.AUDIO.INDOOR_LOWPASS_HZ : CONSTANTS.AUDIO.OUTDOOR_LOWPASS_HZ;
      this.exteriorFilter.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.15);
    }
  }

  public updateListener(x: number, y: number, z: number): void {
    this.listenerPos.x = x;
    this.listenerPos.y = y;
    this.listenerPos.z = z;
    void this.indoorMuffled;
  }

  public applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambienceGain) return;
    const cfg = this.settings.get();
    this.masterGain.gain.setTargetAtTime((cfg.masterVolume / 100) * 0.75, this.ctx.currentTime, 0.05);
    this.sfxGain.gain.setTargetAtTime(cfg.sfxVolume / 100, this.ctx.currentTime, 0.05);
    this.ambienceGain.gain.setTargetAtTime(cfg.ambienceVolume / 100, this.ctx.currentTime, 0.05);
  }

  public dispose(): void {
    window.removeEventListener('pointerdown', this.unlockBound);
    window.removeEventListener('keydown', this.unlockBound);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
