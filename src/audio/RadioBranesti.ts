import type { EventBus } from '../core/EventBus';

export type RadioStationId = 0 | 1 | 2 | 3;

export interface RadioStationInfo {
  id: RadioStationId;
  freq: string;
  nameRo: string;
}

export const RADIO_STATIONS: Record<RadioStationId, RadioStationInfo> = {
  0: { id: 0, freq: 'OFF', nameRo: 'Radio Oprit' },
  1: { id: 1, freq: '104.7 FM', nameRo: 'Radio Branesti · Supravietuitori' },
  2: { id: 2, freq: '98.2 FM', nameRo: 'Nocturn Pustnicu · Ambient' },
  3: { id: 3, freq: '107.9 FM', nameRo: 'Cordon Info MAI · Buletin' },
};

/**
 * Procedural 3-Station Romanian Car Radio + Dacia Logan 1.4 MPI Engine & Tyre Hum.
 * - Zero external audio assets; all stations & engine harmonics synthesized via Web Audio
 * - Station 3 broadcasts dynamic Cordon Level bulletins tied to the current day & cordon tier
 */
export class RadioBranesti {
  private station: RadioStationId = 0;
  private beatTimer = 0;
  private beatStep = 0;
  private bulletinTimer = 0;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  constructor(private bus: EventBus) {}

  public get activeStation(): RadioStationId {
    return this.station;
  }

  public setStation(next: RadioStationId, day: number, cordonLevel: number): void {
    this.station = next;
    this.beatStep = 0;
    this.beatTimer = 0.05;
    this.bulletinTimer = 1.6;
    const info = RADIO_STATIONS[next];
    if (next > 0) {
      this.bus.emit('sfxTrigger', { id: 'radio_click', volume: 0.6 });
      this.bus.emit('subtitle', {
        text: `[RADIO] ${info.freq} — ${info.nameRo}${next === 3 ? ` (Ziua ${day} · Nivel Cordon CL${cordonLevel})` : ''}`,
        duration: 4.0,
      });
    }
  }

  public update(
    dt: number,
    ctx: AudioContext | null,
    dest: AudioNode | null,
    opts: {
      inVehicle: boolean;
      engineRunning: boolean;
      speedAbs: number;
      station: RadioStationId;
      day: number;
      cordonLevel: number;
    }
  ): void {
    this.station = opts.inVehicle ? opts.station : 0;

    if (!ctx || !dest || ctx.state !== 'running') return;

    // 1. Continuous Dacia Logan 1.4 MPI engine idle/rev hum
    this.updateEngineHum(ctx, dest, opts.inVehicle && opts.engineRunning, opts.speedAbs);

    // 2. Procedural 3-station FM radio loop
    if (this.station === 0) return;

    this.beatTimer -= dt;
    if (this.beatTimer <= 0) {
      this.playStationPulse(ctx, dest, this.station, this.beatStep++);
      this.beatTimer = this.station === 1 ? 0.55 : this.station === 2 ? 1.35 : 0.9;
    }

    // Periodic FM broadcast subtitle bulletins
    this.bulletinTimer -= dt;
    if (this.bulletinTimer <= 0) {
      this.bulletinTimer = this.station === 3 ? 16 : 24;
      this.emitStationBulletin(this.station, opts.day, opts.cordonLevel);
    }
  }

  private updateEngineHum(ctx: AudioContext, dest: AudioNode, active: boolean, speedAbs: number): void {
    if (!this.engineOsc || !this.engineGain || !this.engineFilter || !this.engineSubOsc) {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      sub.type = 'triangle';
      flt.type = 'lowpass';
      flt.frequency.value = 180;
      gain.gain.value = 0.0001;
      osc.connect(flt);
      sub.connect(flt);
      flt.connect(gain);
      gain.connect(dest);
      osc.start();
      sub.start();
      this.engineOsc = osc;
      this.engineSubOsc = sub;
      this.engineFilter = flt;
      this.engineGain = gain;
    }

    const now = ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }
    const kmh = speedAbs * 3.6;
    const gearSaw = (kmh % 38) / 38;
    const baseHz = 44 + Math.min(72, kmh * 0.42 + gearSaw * 26);
    this.engineOsc.frequency.setTargetAtTime(baseHz, now, 0.08);
    this.engineSubOsc.frequency.setTargetAtTime(baseHz * 0.5, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(160 + Math.min(520, kmh * 6.5), now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.035 + Math.min(0.045, speedAbs * 0.003), now, 0.1);
  }

  private playStationPulse(ctx: AudioContext, dest: AudioNode, st: RadioStationId, step: number): void {
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = st === 3 ? 1350 : 980;
    filter.Q.value = st === 3 ? 2.4 : 1.1;
    const gain = ctx.createGain();
    filter.connect(gain);
    gain.connect(dest);

    if (st === 1) {
      // 104.7 FM Radio Branesti: nostalgic Romanian minor lo-fi chord groove
      const scale = [220, 261.63, 293.66, 329.63, 392.0, 329.63, 293.66, 246.94];
      const hz = scale[step % scale.length];
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + 0.5);
    } else if (st === 2) {
      // 98.2 FM Nocturn Pustnicu: deep moody drone + faint Carpathian bell harmonic
      const notes = [110, 130.81, 123.47, 98.0];
      const hz = notes[step % notes.length];
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + 1.3);
    } else if (st === 3) {
      // 107.9 FM Cordon Info MAI: emergency cadence pips & carrier tone
      const pattern = [880, 0, 880, 660, 0, 1046, 0, 660];
      const hz = pattern[step % pattern.length];
      if (hz > 0) {
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(hz, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.025, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        osc.connect(filter);
        osc.start(now);
        osc.stop(now + 0.18);
      }
    }
  }

  private emitStationBulletin(st: RadioStationId, day: number, cordonLevel: number): void {
    if (st === 1) {
      const lines = [
        '[RADIO] 104.7 FM (Tănăsescu David): "Dacă auziți frecvența asta, rămâneți lângă stâlpii cu lumină și nu intrați în Pustnicu fără sare!"',
        '[RADIO] 104.7 FM (Radio Brănești): "Magazinul lui Mircea încă schimbă provizii la marginea parcului. Feriți-vă de ceața de pe Lacul Pustnicu."',
        '[RADIO] 104.7 FM (Abujohar Victor): "Semnalul rețelei e instabil în Totalitate — verificați bateriile AA înainte de ora 22:00."',
      ];
      this.bus.emit('subtitle', { text: lines[(day + this.beatStep) % lines.length], duration: 5.5 });
    } else if (st === 2) {
      const lines = [
        '[RADIO] 98.2 FM Nocturn: "...transmisiune pe unde scurte din Cantonul Silvic... ecliptica rămâne blocată deasupra comunei..."',
        '[RADIO] 98.2 FM Nocturn: "...dacă auzi clopotele bisericii bătând singure, nu te uita în oglinda retrovizoare..."',
      ];
      this.bus.emit('subtitle', { text: lines[(day + this.beatStep) % lines.length], duration: 5.0 });
    } else if (st === 3) {
      const msg =
        cordonLevel >= 3
          ? `[RADIO] 107.9 FM CORDON MAI: "ATENȚIE! Ziua ${day} · Nivel Cordon CL${cordonLevel}. Echipajele SAS și Jandarmeria patrulează DN3. Evitați zona pădurii."`
          : `[RADIO] 107.9 FM CORDON MAI: "Buletin oficial Ziua ${day} · Nivel Cordon CL${cordonLevel}. Carantina județeană Ilfov rămâne activă. Schimbul de dimineață la 06:30."`;
      this.bus.emit('subtitle', { text: msg, duration: 6.0 });
    }
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.engineOsc?.disconnect();
      this.engineSubOsc?.disconnect();
      this.engineFilter?.disconnect();
      this.engineGain?.disconnect();
    } catch {
      // Safe cleanup
    }
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
  }
}
