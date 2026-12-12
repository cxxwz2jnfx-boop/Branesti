import type { EventBus } from '../core/EventBus';
import type { SpatialAudioEngine } from './SpatialAudioEngine';

export type MusicState = 'calm' | 'unease' | 'chase' | 'safe_home';

export const AMBIENCE_BED_IDS = [
  'dn3_sodium_hum',
  'parc_canopy_wind',
  'pustnicu_forest_owls',
  'lac_pustnicu_waves',
  'halta_cfr_rails',
  'biserica_distant_bells',
  'sewer_cavern_drips',
  'interior_house_creak',
  'storm_rain_thunder',
  'penumbra_cicadas',
  'totalitate_sub_drone',
  'cordon_radio_static',
] as const;

export type AmbienceBedId = (typeof AMBIENCE_BED_IDS)[number];

export interface AdaptiveAudioContext {
  dread: number;
  nightFactor: number;
  rainIntensity: number;
  nearestThreatDist: number;
  paused: boolean;
  zoneId?: string;
  layer?: 'exterior' | 'interior' | 'sewer';
  inHomeBase?: boolean;
  sanity?: number;
  stamina?: number;
  isSprinting?: boolean;
}

/**
 * Procedural Survival-Horror Adaptive Score & 12-Bed District Ambience Engine (Phase 6.2):
 * - Routes melodic score onto Music bus & environmental beds onto Ambience bus
 * - 4-state adaptive dark-ambient score: calm / unease / chase / safe_home (warm chord bed)
 * - 12 distinct district & eclipse-phase ambience beds (DN3 hum, Pustnicu forest, Lake waves, CFR rails, Church bells, Sewer drips, etc.)
 * - Physiological breathing, proximity heartbeat & low-sanity tinnitus
 * - Dedicated Ending motifs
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
  private districtBedOsc: OscillatorNode | null = null;
  private districtBedGain: GainNode | null = null;

  private musicBus: GainNode | null = null;
  private echoDelay: DelayNode | null = null;
  private echoFeedback: GainNode | null = null;

  public currentState: MusicState = 'calm';
  public activeBed: AmbienceBedId = 'parc_canopy_wind';

  private heartbeatTimer = 0;
  private breathingTimer = 0;
  private tinnitusTimer = 10;
  private pianoTimer = 3.2;
  private eerieSwellTimer = 14.0;
  private scaryAmbientTimer = 18.0;
  private pianoStep = 0;
  private elapsed = 0;

  // Haunting D-Phrygian dark horror scale & warm D-minor-9 Home Base scale
  private readonly horrorScale = [146.83, 155.56, 174.61, 196.0, 220.0, 233.08, 277.18, 293.66, 311.13];
  private readonly homeWarmScale = [146.83, 174.61, 220.0, 261.63, 293.66, 329.63, 349.23, 440.0];
  private readonly motifOrder = [0, 1, 4, 0, 6, 7, 1, 2, 0, 5, 4, 8];

  constructor(audio: SpatialAudioEngine, bus: EventBus) {
    this.audio = audio;
    this.bus = bus;
  }

  private tryInit(): void {
    if (this.initialized) return;
    const ctx = this.audio.audioContext;
    const ambDest = this.audio.ambienceDestination;
    const musDest = this.audio.musicDestination ?? ambDest;
    if (!ctx || !ambDest || !musDest) return;
    this.initialized = true;

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.52;

    this.echoDelay = ctx.createDelay(1.2);
    this.echoDelay.delayTime.value = 0.44;
    this.echoFeedback = ctx.createGain();
    this.echoFeedback.gain.value = 0.4;

    const echoLp = ctx.createBiquadFilter();
    echoLp.type = 'lowpass';
    echoLp.frequency.value = 1450;

    this.musicBus.connect(musDest);
    this.musicBus.connect(this.echoDelay);
    this.echoDelay.connect(echoLp);
    echoLp.connect(this.echoFeedback);
    this.echoFeedback.connect(this.echoDelay);
    echoLp.connect(musDest);

    // 1. Breathing cello/sub-bass dread drone (Music bus)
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
    this.droneGain.connect(musDest);
    this.droneOscA.start();
    this.droneOscB.start();

    // 2. Wind / rain / water filtered pink noise loop (Ambience bus)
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
    this.rainGain.connect(ambDest);
    noise.start();

    // 3. District harmonic resonance bed (50Hz DN3 sodium hum / CFR rail tone / sewer drone)
    this.districtBedOsc = ctx.createOscillator();
    this.districtBedOsc.type = 'sine';
    this.districtBedOsc.frequency.value = 100;
    this.districtBedGain = ctx.createGain();
    this.districtBedGain.gain.value = 0.004;
    this.districtBedOsc.connect(this.districtBedGain);
    this.districtBedGain.connect(ambDest);
    this.districtBedOsc.start();
  }

  public resolveActiveBed(zoneId: string, layer: 'exterior' | 'interior' | 'sewer', nightFactor: number, rain: number): AmbienceBedId {
    if (layer === 'sewer') return 'sewer_cavern_drips';
    if (layer === 'interior') return 'interior_house_creak';
    if (rain > 0.35) return 'storm_rain_thunder';
    if (zoneId === 'dn3' || zoneId === 'magazin') return 'dn3_sodium_hum';
    if (zoneId === 'padure' || zoneId === 'canton') return 'pustnicu_forest_owls';
    if (zoneId === 'lac' || zoneId === 'pod') return 'lac_pustnicu_waves';
    if (zoneId === 'halta') return 'halta_cfr_rails';
    if (zoneId === 'biserica') return 'biserica_distant_bells';
    if (zoneId === 'cordon_vest' || zoneId === 'cordon_est' || zoneId === 'politie') return 'cordon_radio_static';
    if (nightFactor < 0.45) return 'penumbra_cicadas';
    if (nightFactor > 0.85) return 'totalitate_sub_drone';
    return 'parc_canopy_wind';
  }

  public playEndingTheme(isVictory: boolean): void {
    this.tryInit();
    const ctx = this.audio.audioContext;
    if (!ctx || !this.musicBus) return;
    const notes = isVictory
      ? [293.66, 349.23, 440.0, 523.25, 587.33]
      : [146.83, 138.59, 110.0, 98.0];
    notes.forEach((f, idx) => {
      window.setTimeout(() => {
        if (this.audio.audioContext) {
          this.playPianoNote(this.audio.audioContext, f, 0.095);
        }
      }, idx * 520);
    });
  }

  private playPianoNote(ctx: AudioContext, freq: number, vol: number): void {
    if (!this.musicBus) return;
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.003, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1650, now);
    lp.frequency.exponentialRampToValueAtTime(280, now + 3.4);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 4.0);

    const g2 = ctx.createGain();
    g2.gain.value = 0.25;

    osc1.connect(lp);
    osc2.connect(g2);
    g2.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 4.2);
    osc2.stop(now + 4.2);
  }

  private playWaterphoneSwell(ctx: AudioContext, intensity: number): void {
    if (!this.musicBus) return;
    const now = ctx.currentTime;
    const base = 360 + Math.random() * 240;
    for (const ratio of [1, 1.414, 2.71]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * ratio, now);
      osc.frequency.linearRampToValueAtTime(base * ratio * (0.94 + Math.random() * 0.12), now + 4.6);
      const g = ctx.createGain();
      const peak = (0.016 + intensity * 0.018) / ratio;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 2.0);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 5.0);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 5.2);
    }
  }

  private playDistrictAmbienceCue(ctx: AudioContext, bed: AmbienceBedId): void {
    const dest = this.audio.ambienceDestination;
    if (!dest) return;
    const now = ctx.currentTime;

    if (bed === 'biserica_distant_bells' || bed === 'parc_canopy_wind') {
      for (const f of [164.8, 247.5, 415.0]) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.026 * (164.8 / f), now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0004, now + 4.2);
        osc.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + 4.4);
      }
    } else if (bed === 'sewer_cavern_drips') {
      // Hollow water drop plink in cavern
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(1680, now + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0002, now + 0.16);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (bed === 'halta_cfr_rails') {
      // Distant rail metallic hum / clack
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(215, now);
      osc.frequency.linearRampToValueAtTime(208, now + 1.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.022, now + 0.4);
      g.gain.exponentialRampToValueAtTime(0.0002, now + 1.5);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 1.6);
    } else if (bed === 'pustnicu_forest_owls') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.35);
      osc.frequency.setValueAtTime(360, now + 0.55);
      osc.frequency.exponentialRampToValueAtTime(290, now + 1.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.026, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 1.25);
    } else {
      // Wood creak / gentle ambient groan
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(76, now + 0.9);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 340;
      bp.Q.value = 4.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.036, now + 0.2);
      g.gain.exponentialRampToValueAtTime(0.0004, now + 1.3);
      osc.connect(bp);
      bp.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 1.4);
    }
  }

  public update(
    dt: number,
    dread: number,
    nightFactor: number,
    rainIntensity: number,
    nearestThreatDist: number,
    paused: boolean,
    extra?: {
      zoneId?: string;
      layer?: 'exterior' | 'interior' | 'sewer';
      inHomeBase?: boolean;
      sanity?: number;
      stamina?: number;
      isSprinting?: boolean;
    }
  ): void {
    this.tryInit();
    const ctx = this.audio.audioContext;
    if (
      !ctx ||
      !this.droneGain ||
      !this.droneOscA ||
      !this.droneOscB ||
      !this.droneFilter ||
      !this.rainGain ||
      !this.windFilter ||
      !this.districtBedOsc ||
      !this.districtBedGain
    ) {
      return;
    }

    this.elapsed += dt;
    const breath = 0.5 + 0.5 * Math.sin(this.elapsed * 0.26);
    const threatClose = nearestThreatDist < 45 ? Math.max(0, 1 - nearestThreatDist / 45) : 0;

    // 4-state adaptive music state machine
    this.currentState = extra?.inHomeBase
      ? 'safe_home'
      : nearestThreatDist < 22
      ? 'chase'
      : nearestThreatDist < 44 || dread > 0.58
      ? 'unease'
      : 'calm';

    this.activeBed = this.resolveActiveBed(
      extra?.zoneId ?? 'parc',
      extra?.layer ?? 'exterior',
      nightFactor,
      rainIntensity
    );

    // 1. State-driven cello/sub-bass drone
    const stateGainBoost =
      this.currentState === 'chase'
        ? 0.085
        : this.currentState === 'unease'
        ? 0.04
        : this.currentState === 'safe_home'
        ? -0.014
        : 0;
    const targetDroneGain = paused
      ? 0.005
      : Math.max(0.01, 0.028 + breath * 0.014 + dread * 0.04 + nightFactor * 0.02 + stateGainBoost);
    const baseFreq = this.currentState === 'safe_home' ? 73.4 : 45 + dread * 10 + threatClose * 14;
    this.droneGain.gain.setTargetAtTime(targetDroneGain, ctx.currentTime, 0.28);
    this.droneOscA.frequency.setTargetAtTime(baseFreq, ctx.currentTime, 0.35);
    this.droneOscB.frequency.setTargetAtTime(
      this.currentState === 'safe_home' ? baseFreq * 1.5 : baseFreq * (1.059 + threatClose * 0.04),
      ctx.currentTime,
      0.35
    );
    this.droneFilter.frequency.setTargetAtTime(115 + breath * 65 + threatClose * 230, ctx.currentTime, 0.3);

    // 2. Layered district & weather ambience bed
    const windBaseHz =
      this.activeBed === 'lac_pustnicu_waves'
        ? 260
        : this.activeBed === 'sewer_cavern_drips'
        ? 190
        : this.activeBed === 'penumbra_cicadas'
        ? 1450
        : 360;
    this.windFilter.frequency.setTargetAtTime(
      windBaseHz + Math.sin(this.elapsed * 0.19) * 120 + rainIntensity * 320,
      ctx.currentTime,
      0.4
    );
    this.rainGain.gain.setTargetAtTime(paused ? 0.005 : 0.024 + rainIntensity * 0.14, ctx.currentTime, 0.25);

    const bedFreq =
      this.activeBed === 'dn3_sodium_hum'
        ? 100
        : this.activeBed === 'halta_cfr_rails'
        ? 82
        : this.activeBed === 'cordon_radio_static'
        ? 124
        : 62;
    this.districtBedOsc.frequency.setTargetAtTime(bedFreq, ctx.currentTime, 0.35);
    this.districtBedGain.gain.setTargetAtTime(
      paused ? 0.001 : this.activeBed === 'dn3_sodium_hum' ? 0.011 : 0.005,
      ctx.currentTime,
      0.3
    );

    if (paused) return;

    // 3. Adaptive Piano / Home Base warm motif
    this.pianoTimer -= dt;
    if (this.pianoTimer <= 0) {
      const scale = this.currentState === 'safe_home' ? this.homeWarmScale : this.horrorScale;
      const idx = this.motifOrder[this.pianoStep % this.motifOrder.length] % scale.length;
      this.pianoStep++;
      const freq = scale[idx];
      this.playPianoNote(ctx, freq, this.currentState === 'safe_home' ? 0.07 : 0.08 + threatClose * 0.035);
      if (this.currentState === 'safe_home' || this.pianoStep % 3 === 0) {
        const harm = scale[(idx + 2) % scale.length] * (this.currentState === 'safe_home' ? 1.0 : 0.5);
        this.playPianoNote(ctx, harm, 0.05);
      }
      this.pianoTimer =
        this.currentState === 'chase'
          ? 2.2 + Math.random() * 1.4
          : Math.max(3.6, 8.2 - threatClose * 3.5 + Math.random() * 3.6);
    }

    // 4. Waterphone tension swell (suppressed inside safe Home Base)
    if (this.currentState !== 'safe_home') {
      this.eerieSwellTimer -= dt;
      if (this.eerieSwellTimer <= 0) {
        this.playWaterphoneSwell(ctx, Math.max(dread, threatClose));
        this.eerieSwellTimer = Math.max(11, 24 - threatClose * 10 + Math.random() * 12);
      }
    }

    // 5. District-specific ambient cue
    this.scaryAmbientTimer -= dt;
    if (this.scaryAmbientTimer <= 0) {
      this.playDistrictAmbienceCue(ctx, this.activeBed);
      this.scaryAmbientTimer = 16 + Math.random() * 16;
    }

    // 6. Proximity heartbeat
    if (threatClose > 0.12) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = Math.max(0.42, 1.15 - threatClose * 0.7);
        this.bus.emit('sfxTrigger', { id: 'heartbeat', volume: 0.3 + threatClose * 0.65 });
      }
    }

    // 7. Heavy breathing when exhausted from sprinting or fleeing
    if ((extra?.stamina ?? 100) < 32 || (extra?.isSprinting && threatClose > 0.35)) {
      this.breathingTimer -= dt;
      if (this.breathingTimer <= 0) {
        this.breathingTimer = 1.9;
        this.bus.emit('sfxTrigger', { id: 'breathing_heavy', volume: 0.35 });
      }
    }

    // 8. Low-sanity tinnitus ear ringing (<35 sanity)
    if ((extra?.sanity ?? 100) < 35) {
      this.tinnitusTimer -= dt;
      if (this.tinnitusTimer <= 0) {
        this.tinnitusTimer = 12 + Math.random() * 10;
        this.bus.emit('sfxTrigger', { id: 'tinnitus_ring', volume: 0.35 });
      }
    }
  }

  public dispose(): void {
    try {
      this.droneOscA?.stop();
      this.droneOscB?.stop();
      this.districtBedOsc?.stop();
    } catch {
      // Ignore already stopped
    }
  }
}
