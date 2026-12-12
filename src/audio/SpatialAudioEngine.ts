import { CONSTANTS } from '../config/Constants';
import type { EventBus } from '../core/EventBus';
import type { SettingsManager } from '../core/SettingsManager';
import { SfxSynth } from './SfxSynth';

export type AcousticEnvironment = 'open_town' | 'forest' | 'interior' | 'sewer' | 'lake';

const MAX_ACTIVE_VOICES = 24;

/**
 * Spatial Web Audio Engine v2 (Phase 6.1):
 * - 6 independent mixing buses: master, music, sfx, voice, ui, ambience
 * - Master DynamicsCompressorNode brickwall limiter preventing distortion/clipping
 * - Real 3D HRTF PannerNode spatialization with full listener position & forward/up orientation
 * - Procedural stereo ConvolverNode reverb impulse sends per acoustic zone (town, forest, interior, sewer, lake)
 * - Dynamic lowpass occlusion filter for indoor/sewer/underwater dampening
 * - Strict voice-cap pool (<= 24 concurrent voices) for consistent frame pacing
 */
export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private occlusionFilter: BiquadFilterNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private irCache = new Map<AcousticEnvironment, AudioBuffer>();

  private synth = new SfxSynth();
  private bus: EventBus;
  private settings: SettingsManager;
  private listenerPos = { x: 0, y: 1.7, z: 0 };
  private indoorMuffled = false;
  private underwaterMuffled = false;
  private currentEnv: AcousticEnvironment = 'open_town';
  private activeVoices = 0;
  private unlockBound: () => void;

  constructor(bus: EventBus, settings: SettingsManager) {
    this.bus = bus;
    this.settings = settings;

    this.unlockBound = () => this.ensureContext();
    window.addEventListener('pointerdown', this.unlockBound, { passive: true });
    window.addEventListener('keydown', this.unlockBound, { passive: true });

    this.bus.on('sfxTrigger', (ev) => {
      if (!this.ctx || !this.sfxGain || !this.voiceGain || !this.uiGain) return;
      if (this.activeVoices >= MAX_ACTIVE_VOICES) return;

      const isVoice = ev.id.startsWith('voice_');
      const isUi =
        ev.id === 'radio_click' ||
        ev.id === 'event_win' ||
        ev.id === 'cash_register' ||
        ev.id === 'ro_alert' ||
        ev.id === 'hitmarker';
      const targetBus = isVoice ? this.voiceGain : isUi ? this.uiGain : this.sfxGain;
      const vol = ev.volume ?? 1.0;

      if (ev.x !== undefined && ev.z !== undefined && !isUi) {
        const d = Math.hypot(ev.x - this.listenerPos.x, ev.z - this.listenerPos.z);
        if (d > 125) return;
        const panner = this.ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = 4.0;
        panner.maxDistance = 125;
        panner.rolloffFactor = 1.15;
        const now = this.ctx.currentTime;
        panner.positionX.setValueAtTime(ev.x, now);
        panner.positionY.setValueAtTime(ev.y ?? this.listenerPos.y, now);
        panner.positionZ.setValueAtTime(ev.z, now);
        panner.connect(targetBus);
        if (this.reverbSendGain) panner.connect(this.reverbSendGain);

        this.trackVoice(1.2, () => {
          try {
            panner.disconnect();
          } catch {
            // Safe cleanup
          }
        });
        this.synth.play(this.ctx, panner, ev.id, Math.max(0.05, Math.min(1.1, vol)));
      } else {
        this.trackVoice(0.8);
        this.synth.play(this.ctx, targetBus, ev.id, Math.max(0.04, Math.min(1.1, vol)));
      }
    });

    this.bus.on('settingsChanged', () => this.applyVolumes());
  }

  private trackVoice(durationSec: number, onEnd?: () => void): void {
    this.activeVoices++;
    window.setTimeout(() => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      onEnd?.();
    }, Math.round(durationSec * 1000));
  }

  public get audioContext(): AudioContext | null {
    return this.ctx;
  }

  public get ambienceDestination(): AudioNode | null {
    return this.occlusionFilter;
  }

  public get musicDestination(): AudioNode | null {
    return this.musicGain;
  }

  public get voiceDestination(): AudioNode | null {
    return this.voiceGain;
  }

  public get activeVoiceCount(): number {
    return this.activeVoices;
  }

  public get busNames(): readonly string[] {
    return ['master', 'music', 'sfx', 'voice', 'ui', 'ambience'] as const;
  }

  public ensureContext(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Brickwall master limiter preventing any harsh digital clipping
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -2.5;
      this.limiter.knee.value = 5;
      this.limiter.ratio.value = 14;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();
      this.uiGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();

      this.occlusionFilter = this.ctx.createBiquadFilter();
      this.occlusionFilter.type = 'lowpass';
      this.occlusionFilter.frequency.value = CONSTANTS.AUDIO.OUTDOOR_LOWPASS_HZ;

      // Algorithmic Convolver reverb send
      this.reverbNode = this.ctx.createConvolver();
      this.reverbSendGain = this.ctx.createGain();
      this.reverbSendGain.gain.value = 0.18;
      this.reverbNode.buffer = this.getOrBuildImpulse('open_town');
      this.reverbSendGain.connect(this.reverbNode);
      this.reverbNode.connect(this.masterGain);

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.uiGain.connect(this.masterGain);
      this.occlusionFilter.connect(this.ambienceGain);
      this.ambienceGain.connect(this.masterGain);
      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);

      this.applyVolumes();
    } catch {
      // Ignore Web Audio restriction errors in headless mode
    }
  }

  private getOrBuildImpulse(env: AcousticEnvironment): AudioBuffer {
    const cached = this.irCache.get(env);
    if (cached) return cached;
    const ctx = this.ctx!;
    const sr = ctx.sampleRate;
    const cfg =
      env === 'sewer'
        ? { dur: 2.2, decay: 2.1, wet: 0.42 }
        : env === 'interior'
        ? { dur: 0.72, decay: 3.8, wet: 0.2 }
        : env === 'forest'
        ? { dur: 1.15, decay: 3.1, wet: 0.16 }
        : env === 'lake'
        ? { dur: 1.65, decay: 2.5, wet: 0.24 }
        : { dur: 0.95, decay: 3.4, wet: 0.15 };
    const len = Math.max(1024, Math.floor(sr * cfg.dur));
    const buf = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const envAmp = Math.pow(1 - t, cfg.decay);
        data[i] = (Math.random() * 2 - 1) * envAmp * 0.6;
      }
    }
    this.irCache.set(env, buf);
    return buf;
  }

  public setAcousticEnvironment(env: AcousticEnvironment): void {
    if (this.currentEnv === env) return;
    this.currentEnv = env;
    if (!this.ctx || !this.reverbNode || !this.reverbSendGain) return;
    this.reverbNode.buffer = this.getOrBuildImpulse(env);
    const wet = env === 'sewer' ? 0.42 : env === 'lake' ? 0.24 : env === 'interior' ? 0.2 : 0.15;
    this.reverbSendGain.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.2);
  }

  public setIndoorMuffled(muffled: boolean, underwater = false): void {
    this.indoorMuffled = muffled;
    this.underwaterMuffled = underwater;
    if (this.ctx && this.occlusionFilter) {
      const targetHz = underwater
        ? 480
        : muffled
        ? CONSTANTS.AUDIO.INDOOR_LOWPASS_HZ
        : CONSTANTS.AUDIO.OUTDOOR_LOWPASS_HZ;
      this.occlusionFilter.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.15);
    }
  }

  public updateListener(x: number, y: number, z: number, yaw = 0, pitch = 0): void {
    this.listenerPos.x = x;
    this.listenerPos.y = y;
    this.listenerPos.z = z;
    if (!this.ctx) return;
    const l = this.ctx.listener;
    const now = this.ctx.currentTime;
    const fx = -Math.sin(yaw) * Math.cos(pitch);
    const fy = Math.sin(pitch);
    const fz = -Math.cos(yaw) * Math.cos(pitch);
    if (l.positionX) {
      l.positionX.setValueAtTime(x, now);
      l.positionY.setValueAtTime(y, now);
      l.positionZ.setValueAtTime(z, now);
      l.forwardX.setValueAtTime(fx, now);
      l.forwardY.setValueAtTime(fy, now);
      l.forwardZ.setValueAtTime(fz, now);
      l.upX.setValueAtTime(0, now);
      l.upY.setValueAtTime(1, now);
      l.upZ.setValueAtTime(0, now);
    }
    void this.indoorMuffled;
    void this.underwaterMuffled;
  }

  public applyVolumes(): void {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.musicGain ||
      !this.sfxGain ||
      !this.voiceGain ||
      !this.uiGain ||
      !this.ambienceGain
    ) {
      return;
    }
    const cfg = this.settings.get();
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime((cfg.masterVolume / 100) * 0.78, t, 0.05);
    this.musicGain.gain.setTargetAtTime(cfg.musicVolume / 100, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(cfg.sfxVolume / 100, t, 0.05);
    this.voiceGain.gain.setTargetAtTime(cfg.voiceVolume / 100, t, 0.05);
    this.uiGain.gain.setTargetAtTime(cfg.uiVolume / 100, t, 0.05);
    this.ambienceGain.gain.setTargetAtTime(cfg.ambienceVolume / 100, t, 0.05);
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
