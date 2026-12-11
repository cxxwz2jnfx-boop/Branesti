import type { EventBus } from '../core/EventBus';
import type { SpatialAudioEngine } from './SpatialAudioEngine';

/**
 * Rich Procedural Survival-Horror Soundtrack & Scary Nocturnal Soundscape (Web Audio API - offline):
 * 1. Deep dissonant minor-second cello/sub-bass dread drone that breathes continuously
 * 2. Haunting sparse lonely horror piano (Phrygian/minor dark notes with ghostly echo tail)
 * 3. Eerie metallic waterphone / bowed glass swells when tension or threat rises
 * 4. Distant nocturnal horror ambience (wind gusts, faint creaks, distant bells, owl/static whispers)
 * 5. Proximity heartbeat pulse when a creature closes within 45 m
 */
export class AdaptiveMusic {
  private audio: SpatialAudioEngine;
  private bus: EventBus;
  private initialized = false;

  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;

  private musicBus: GainNode | null = null;
  private echoDelay: DelayNode | null = null;
  private echoFeedback: GainNode | null = null;

  private heartbeatTimer = 0;
  private pianoTimer = 3.2;
  private eerieSwellTimer = 14.0;
  private scaryAmbientTimer = 20.0;
  private pianoStep = 0;
  private elapsed = 0;

  // Haunting D-Phrygian / minor horror piano frequencies (D3, Eb3, F3, G3, A3, Bb3, C#4, D4, Eb4)
  private readonly horrorScale = [146.83, 155.56, 174.61, 196.0, 220.0, 233.08, 277.18, 293.66, 311.13];
  private readonly motifOrder = [0, 1, 4, 0, 6, 7, 1, 2, 0, 5, 4, 8];

  constructor(audio: SpatialAudioEngine, bus: EventBus) {
    this.audio = audio;
    this.bus = bus;
  }

  private tryInit(): void {
    if (this.initialized) return;
    const ctx = this.audio.audioContext;
    const dest = this.audio.ambienceDestination;
    if (!ctx || !dest) return;
    this.initialized = true;

    // Shared ghostly echo bus for piano & eerie metallic swells
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.52;

    this.echoDelay = ctx.createDelay(1.2);
    this.echoDelay.delayTime.value = 0.44;
    this.echoFeedback = ctx.createGain();
    this.echoFeedback.gain.value = 0.42;

    const echoLp = ctx.createBiquadFilter();
    echoLp.type = 'lowpass';
    echoLp.frequency.value = 1450;

    this.musicBus.connect(dest);
    this.musicBus.connect(this.echoDelay);
    this.echoDelay.connect(echoLp);
    echoLp.connect(this.echoFeedback);
    this.echoFeedback.connect(this.echoDelay);
    echoLp.connect(dest);

    // 1. Deep dissonant dual-oscillator horror cello/sub-bass drone (46.2 Hz + detuned 48.9 Hz)
    this.droneOscA = ctx.createOscillator();
    this.droneOscA.type = 'sawtooth';
    this.droneOscA.frequency.value = 46.2;

    this.droneOscB = ctx.createOscillator();
    this.droneOscB.type = 'triangle';
    this.droneOscB.frequency.value = 48.95;

    this.droneFilter = ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 135;
    this.droneFilter.Q.value = 2.4;

    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.025;

    this.droneOscA.connect(this.droneFilter);
    this.droneOscB.connect(this.droneFilter);
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(dest);
    this.droneOscA.start();
    this.droneOscB.start();

    // 2. Haunting nocturnal wind / rain filtered pink noise loop
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.4;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;

    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 440;
    this.windFilter.Q.value = 1.6;

    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.026;

    noise.connect(this.windFilter);
    this.windFilter.connect(this.rainGain);
    this.rainGain.connect(dest);
    noise.start();
  }

  private playHauntingPianoNote(ctx: AudioContext, freq: number, vol: number): void {
    if (!this.musicBus) return;
    const now = ctx.currentTime;

    // Slight detune creates eerie abandoned-piano character
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.004, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1650, now);
    lp.frequency.exponentialRampToValueAtTime(280, now + 3.4);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 4.1);

    const g2 = ctx.createGain();
    g2.gain.value = 0.28;

    osc1.connect(lp);
    osc2.connect(g2);
    g2.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 4.3);
    osc2.stop(now + 4.3);
  }

  private playWaterphoneSwell(ctx: AudioContext, dread: number): void {
    if (!this.musicBus) return;
    const now = ctx.currentTime;
    const base = 360 + Math.random() * 240;

    // Bowed metallic dissonant shimmer (classic horror tension cue)
    for (const ratio of [1, 1.414, 2.71]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * ratio, now);
      osc.frequency.linearRampToValueAtTime(base * ratio * (0.94 + Math.random() * 0.12), now + 4.8);

      const g = ctx.createGain();
      const peak = (0.018 + dread * 0.016) / ratio;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 2.1);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 5.2);

      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 5.4);
    }
  }

  private playScaryAmbientCue(ctx: AudioContext): void {
    if (!this.musicBus) return;
    const now = ctx.currentTime;
    const roll = Math.random();

    if (roll < 0.35) {
      // Distant eerie church bell / hollow metallic toll across Branesti
      for (const f of [164.8, 247.5, 415.0]) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.032 * (164.8 / f), now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0004, now + 4.6);
        osc.connect(g);
        g.connect(this.musicBus);
        osc.start(now);
        osc.stop(now + 4.8);
      }
    } else if (roll < 0.7) {
      // Creaking wooden gate / distant groan
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(74, now + 0.85);
      osc.frequency.exponentialRampToValueAtTime(98, now + 1.45);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 340;
      bp.Q.value = 5.0;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.65);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 1.8);
    } else {
      // Distant nocturnal owl / hollow wind cry from Padurea Pustnicu
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.35);
      osc.frequency.setValueAtTime(360, now + 0.55);
      osc.frequency.exponentialRampToValueAtTime(290, now + 1.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.028, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      g.gain.linearRampToValueAtTime(0.024, now + 0.6);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.15);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 1.25);
    }
  }

  public update(
    dt: number,
    dread: number,
    nightFactor: number,
    rainIntensity: number,
    nearestThreatDist: number,
    paused: boolean
  ): void {
    this.tryInit();
    const ctx = this.audio.audioContext;
    if (!ctx || !this.droneGain || !this.droneOscA || !this.droneOscB || !this.droneFilter || !this.rainGain || !this.windFilter) {
      return;
    }

    this.elapsed += dt;
    const breath = 0.5 + 0.5 * Math.sin(this.elapsed * 0.26);
    const threatClose = nearestThreatDist < 45 ? Math.max(0, 1 - nearestThreatDist / 45) : 0;

    // 1. Breathing ominous sub-bass cello drone
    const targetDroneGain = paused ? 0.006 : 0.032 + breath * 0.015 + dread * 0.045 + nightFactor * 0.025 + threatClose * 0.095;
    const baseFreq = 45 + dread * 10 + threatClose * 14;
    this.droneGain.gain.setTargetAtTime(targetDroneGain, ctx.currentTime, 0.25);
    this.droneOscA.frequency.setTargetAtTime(baseFreq, ctx.currentTime, 0.35);
    this.droneOscB.frequency.setTargetAtTime(baseFreq * (1.059 + threatClose * 0.04), ctx.currentTime, 0.35);
    this.droneFilter.frequency.setTargetAtTime(115 + breath * 65 + threatClose * 210, ctx.currentTime, 0.3);

    // 2. Howling nocturnal breeze + rain
    this.windFilter.frequency.setTargetAtTime(340 + Math.sin(this.elapsed * 0.19) * 140 + rainIntensity * 320, ctx.currentTime, 0.4);
    this.rainGain.gain.setTargetAtTime(paused ? 0.006 : 0.028 + rainIntensity * 0.14, ctx.currentTime, 0.25);

    if (paused) return;

    // 3. Sparse haunting horror piano melody
    this.pianoTimer -= dt;
    if (this.pianoTimer <= 0) {
      const idx = this.motifOrder[this.pianoStep % this.motifOrder.length];
      this.pianoStep++;
      const freq = this.horrorScale[idx];
      this.playHauntingPianoNote(ctx, freq, 0.085 + threatClose * 0.035);
      // Occasional eerie minor-second follow-up chord note
      if (this.pianoStep % 3 === 0) {
        const harmonic = this.horrorScale[(idx + 1) % this.horrorScale.length] * 0.5;
        this.playHauntingPianoNote(ctx, harmonic, 0.055);
      }
      this.pianoTimer = Math.max(3.6, 8.2 - threatClose * 3.5 + Math.random() * 3.8);
    }

    // 4. Ghostly metallic waterphone swell
    this.eerieSwellTimer -= dt;
    if (this.eerieSwellTimer <= 0) {
      this.playWaterphoneSwell(ctx, Math.max(dread, threatClose));
      this.eerieSwellTimer = Math.max(12, 26 - threatClose * 10 + Math.random() * 14);
    }

    // 5. Distant scary nocturnal cues (bells, creaking wood, Pustnicu forest cries)
    this.scaryAmbientTimer -= dt;
    if (this.scaryAmbientTimer <= 0) {
      this.playScaryAmbientCue(ctx);
      this.scaryAmbientTimer = 20 + Math.random() * 18;
    }

    // 6. Proximity heartbeat pulse
    if (threatClose > 0.12) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = Math.max(0.42, 1.15 - threatClose * 0.7);
        this.bus.emit('sfxTrigger', { id: 'heartbeat', volume: 0.3 + threatClose * 0.65 });
      }
    }
  }

  public dispose(): void {
    try {
      this.droneOscA?.stop();
      this.droneOscB?.stop();
    } catch {
      // Ignore already stopped
    }
  }
}
