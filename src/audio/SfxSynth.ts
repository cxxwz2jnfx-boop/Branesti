export const FOOTSTEP_SURFACES = [
  'asphalt',
  'gravel',
  'grass',
  'mud',
  'wood',
  'water',
  'metal',
  'concrete',
] as const;

export type FootstepSurface = (typeof FOOTSTEP_SURFACES)[number];

/**
 * Procedural Web Audio SFX Synthesizer - no external audio files
 * Synthesizes DSLR camera foley, 8-surface footsteps, sirens, bells, RO-ALERT, heartbeat,
 * breathing, tinnitus, 4-state creature formants, thunder, firearms & horror tells.
 */
export class SfxSynth {
  private noiseBuffer: AudioBuffer | null = null;

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = ctx.sampleRate * 1.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  public play(ctx: AudioContext, dest: AudioNode, id: string, gainScale = 1.0): void {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = Math.max(0.001, gainScale);
    master.connect(dest);

    switch (id) {
      case 'camera_shutter': {
        // Mechanical mirror/shutter slap (click-clack)
        this.noiseBurst(ctx, master, now, 0.032, 2400, 0.45);
        this.tone(ctx, master, 'triangle', 420, 140, now, 0.03, 0.35);
        this.noiseBurst(ctx, master, now + 0.055, 0.038, 1900, 0.38);
        this.tone(ctx, master, 'triangle', 310, 110, now + 0.055, 0.035, 0.3);
        break;
      }
      case 'camera_flash_recharge': {
        // Authentic rising xenon capacitor whine (1.6 kHz -> 6.8 kHz)
        this.tone(ctx, master, 'sine', 1400, 6200, now + 0.08, 2.2, 0.08);
        break;
      }
      case 'camera_af_chirp': {
        this.tone(ctx, master, 'sine', 2450, 2450, now, 0.045, 0.14);
        this.tone(ctx, master, 'sine', 2850, 2850, now + 0.06, 0.055, 0.14);
        break;
      }
      case 'camera_zoom': {
        this.tone(ctx, master, 'sawtooth', 165, 220, now, 0.09, 0.06);
        break;
      }
      case 'camera_equip': {
        this.noiseBurst(ctx, master, now, 0.14, 900, 0.18);
        break;
      }
      case 'ir_on': {
        this.tone(ctx, master, 'sine', 420, 1380, now, 0.18, 0.12);
        break;
      }
      case 'ir_off': {
        this.tone(ctx, master, 'sine', 1200, 360, now, 0.15, 0.1);
        break;
      }
      case 'flashlight_click':
      case 'radio_click': {
        this.noiseBurst(ctx, master, now, 0.025, 3200, 0.25);
        break;
      }
      case 'battery_swap':
      case 'pickup': {
        this.tone(ctx, master, 'triangle', 520, 740, now, 0.09, 0.2);
        break;
      }
      case 'footstep_asphalt': {
        this.noiseBurst(ctx, master, now, 0.055, 720, 0.16);
        this.tone(ctx, master, 'sine', 112, 50, now, 0.055, 0.15);
        break;
      }
      case 'footstep_gravel': {
        this.noiseBurst(ctx, master, now, 0.085, 2900, 0.2);
        this.noiseBurst(ctx, master, now + 0.025, 0.06, 4400, 0.14);
        this.tone(ctx, master, 'triangle', 140, 75, now, 0.04, 0.08);
        break;
      }
      case 'footstep_grass': {
        this.noiseBurst(ctx, master, now, 0.095, 1650, 0.13);
        this.noiseBurst(ctx, master, now + 0.02, 0.07, 2600, 0.09);
        break;
      }
      case 'footstep_mud': {
        this.noiseBurst(ctx, master, now, 0.11, 540, 0.22);
        this.tone(ctx, master, 'sine', 175, 85, now + 0.02, 0.09, 0.16);
        this.noiseBurst(ctx, master, now + 0.05, 0.07, 1300, 0.11);
        break;
      }
      case 'footstep_wood': {
        this.tone(ctx, master, 'triangle', 165, 72, now, 0.085, 0.24);
        this.noiseBurst(ctx, master, now, 0.045, 920, 0.1);
        break;
      }
      case 'footstep_water':
      case 'footstep_sewer': {
        this.noiseBurst(ctx, master, now, 0.15, 1450, 0.26);
        this.noiseBurst(ctx, master, now + 0.03, 0.12, 3200, 0.14);
        this.tone(ctx, master, 'sine', 320, 140, now, 0.08, 0.1);
        break;
      }
      case 'footstep_metal': {
        this.tone(ctx, master, 'square', 460, 290, now, 0.09, 0.11);
        this.tone(ctx, master, 'triangle', 1180, 820, now, 0.11, 0.09);
        this.noiseBurst(ctx, master, now, 0.05, 2800, 0.14);
        break;
      }
      case 'footstep_concrete': {
        this.noiseBurst(ctx, master, now, 0.045, 1150, 0.18);
        this.tone(ctx, master, 'sine', 135, 62, now, 0.05, 0.17);
        break;
      }
      case 'footstep_land': {
        this.tone(ctx, master, 'sine', 120, 38, now, 0.16, 0.35);
        this.noiseBurst(ctx, master, now, 0.12, 420, 0.24);
        break;
      }
      case 'door_open':
      case 'car_door': {
        this.tone(ctx, master, 'sawtooth', 140, 70, now, 0.16, 0.18);
        this.noiseBurst(ctx, master, now + 0.08, 0.07, 800, 0.2);
        break;
      }
      case 'door_locked': {
        this.noiseBurst(ctx, master, now, 0.04, 1600, 0.22);
        this.noiseBurst(ctx, master, now + 0.09, 0.04, 1500, 0.22);
        break;
      }
      case 'crowbar_pry': {
        this.tone(ctx, master, 'sawtooth', 320, 110, now, 0.22, 0.3);
        this.noiseBurst(ctx, master, now + 0.08, 0.18, 1200, 0.35);
        break;
      }
      case 'ward_apply': {
        this.noiseBurst(ctx, master, now, 0.28, 2200, 0.18);
        this.tone(ctx, master, 'sine', 440, 660, now + 0.05, 0.32, 0.15);
        break;
      }
      case 'car_horn': {
        this.tone(ctx, master, 'sawtooth', 385, 382, now, 0.45, 0.28);
        this.tone(ctx, master, 'sawtooth', 485, 482, now, 0.45, 0.24);
        break;
      }
      case 'ro_alert': {
        // Authentic Romanian RO-ALERT emergency attention double-tone
        for (let i = 0; i < 3; i++) {
          const t = now + i * 0.45;
          this.tone(ctx, master, 'square', 853, 853, t, 0.32, 0.16);
          this.tone(ctx, master, 'square', 960, 960, t, 0.32, 0.16);
        }
        break;
      }
      case 'town_siren': {
        // 18:45 Primaria Branesti evening civil-defense siren wail
        this.tone(ctx, master, 'sawtooth', 260, 560, now, 2.2, 0.14);
        this.tone(ctx, master, 'sawtooth', 560, 290, now + 2.2, 2.5, 0.12);
        break;
      }
      case 'monastery_bells': {
        // 03:00 distant Manastirea Pasarea three bell tolls
        for (let b = 0; b < 3; b++) {
          const t = now + b * 1.4;
          this.tone(ctx, master, 'sine', 293.66, 292, t, 1.3, 0.18);
          this.tone(ctx, master, 'sine', 587.3, 584, t, 0.9, 0.08);
        }
        break;
      }
      case 'crossing_bell': {
        this.tone(ctx, master, 'triangle', 1050, 1020, now, 0.25, 0.2);
        this.tone(ctx, master, 'triangle', 1050, 1020, now + 0.38, 0.25, 0.2);
        break;
      }
      case 'train_pass': {
        this.noiseBurst(ctx, master, now, 1.4, 240, 0.35);
        this.tone(ctx, master, 'sawtooth', 148, 122, now, 1.2, 0.18);
        break;
      }
      case 'police_siren': {
        // Romanian police wail/yelp
        this.tone(ctx, master, 'sawtooth', 620, 1280, now, 0.75, 0.18);
        this.tone(ctx, master, 'sawtooth', 1280, 620, now + 0.75, 0.75, 0.18);
        this.tone(ctx, master, 'sawtooth', 680, 1340, now + 1.5, 0.4, 0.16);
        break;
      }
      case 'megaphone_crackle': {
        this.noiseBurst(ctx, master, now, 0.16, 1800, 0.32);
        this.tone(ctx, master, 'sawtooth', 260, 210, now + 0.12, 0.25, 0.12);
        break;
      }
      case 'handcuff_click': {
        for (let k = 0; k < 4; k++) {
          this.noiseBurst(ctx, master, now + k * 0.055, 0.025, 4200, 0.35);
        }
        break;
      }
      case 'warning_shot': {
        this.noiseBurst(ctx, master, now, 0.22, 1100, 0.55);
        this.tone(ctx, master, 'sawtooth', 180, 42, now, 0.18, 0.4);
        break;
      }
      case 'lamp_pop': {
        this.noiseBurst(ctx, master, now, 0.07, 2900, 0.38);
        this.tone(ctx, master, 'sine', 680, 180, now, 0.06, 0.2);
        break;
      }
      case 'glass_knock': {
        for (let k = 0; k < 3; k++) {
          this.tone(ctx, master, 'triangle', 740, 260, now + k * 0.19, 0.06, 0.35);
          this.noiseBurst(ctx, master, now + k * 0.19, 0.04, 1800, 0.22);
        }
        break;
      }
      case 'glass_crack': {
        this.noiseBurst(ctx, master, now, 0.05, 5200, 0.38);
        this.noiseBurst(ctx, master, now + 0.35, 0.06, 5600, 0.42);
        this.noiseBurst(ctx, master, now + 0.72, 0.07, 4800, 0.48);
        this.tone(ctx, master, 'sine', 62, 40, now, 1.7, 0.36);
        break;
      }
      case 'thunder': {
        this.noiseBurst(ctx, master, now, 1.4, 160, 0.48);
        this.tone(ctx, master, 'sine', 68, 32, now, 1.2, 0.35);
        break;
      }
      case 'horror_sting': {
        this.tone(ctx, master, 'sawtooth', 92, 58, now, 0.85, 0.35);
        this.tone(ctx, master, 'sawtooth', 97, 61, now, 0.85, 0.32);
        break;
      }
      case 'heartbeat': {
        this.tone(ctx, master, 'sine', 64, 34, now, 0.13, 0.4);
        this.tone(ctx, master, 'sine', 56, 30, now + 0.18, 0.12, 0.3);
        break;
      }
      case 'balloon_pop': {
        // Snappy crisp balloon POP
        this.noiseBurst(ctx, master, now, 0.055, 2100, 0.58);
        this.tone(ctx, master, 'triangle', 480, 90, now, 0.065, 0.42);
        this.tone(ctx, master, 'sine', 820, 1180, now + 0.04, 0.09, 0.14);
        break;
      }
      case 'event_start': {
        // Atmospheric glowing Special Hour chime
        this.tone(ctx, master, 'triangle', 523.25, 523.25, now, 0.18, 0.18);
        this.tone(ctx, master, 'triangle', 659.25, 659.25, now + 0.14, 0.22, 0.18);
        this.tone(ctx, master, 'triangle', 783.99, 783.99, now + 0.28, 0.34, 0.22);
        break;
      }
      case 'event_win': {
        // Rewarding victory chord arpeggio
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, idx) => {
          this.tone(ctx, master, 'triangle', f, f, now + idx * 0.09, 0.36, 0.22);
        });
        break;
      }
      case 'salt_ward': {
        this.noiseBurst(ctx, master, now, 0.32, 3400, 0.22);
        this.tone(ctx, master, 'sine', 392, 587.3, now, 0.42, 0.18);
        break;
      }
      case 'jumpscare_stinger': {
        // Bone-chilling layered horror jumpscare: dissonant shriek + brass slam + sub drop + sharp breath
        this.tone(ctx, master, 'sine', 95, 24, now, 0.65, 0.72);
        this.tone(ctx, master, 'sawtooth', 784, 590, now, 0.38, 0.34);
        this.tone(ctx, master, 'sawtooth', 831, 615, now, 0.38, 0.32);
        this.tone(ctx, master, 'square', 1480, 920, now + 0.02, 0.26, 0.18);
        this.noiseBurst(ctx, master, now, 0.42, 2600, 0.65);
        break;
      }
      case 'chioara_giggle': {
        // Hollow eerie spectral chime-giggle of the glass-eyed ghost
        const pitches = [660, 587, 740, 523];
        pitches.forEach((p, idx) => {
          const t = now + idx * 0.11;
          this.tone(ctx, master, 'sine', p, p * 0.91, t, 0.14, 0.22);
          this.tone(ctx, master, 'triangle', p * 1.5, p * 1.44, t, 0.1, 0.11);
        });
        this.noiseBurst(ctx, master, now, 0.45, 3100, 0.18);
        break;
      }
      case 'ghost_whisper': {
        // Breathy sibilant whisper rushing past the player's ear
        this.noiseBurst(ctx, master, now, 0.28, 2200, 0.24);
        this.noiseBurst(ctx, master, now + 0.32, 0.36, 3600, 0.2);
        this.tone(ctx, master, 'sine', 240, 175, now + 0.05, 0.55, 0.08);
        break;
      }
      case 'metal_scrape': {
        // Creepy rusted iron gate / claw screech in the dark
        this.tone(ctx, master, 'sawtooth', 940, 1380, now, 0.55, 0.14);
        this.tone(ctx, master, 'sawtooth', 995, 1420, now, 0.55, 0.12);
        this.noiseBurst(ctx, master, now, 0.5, 4200, 0.18);
        break;
      }
      case 'distant_scream': {
        // Eerie muffled far-away howl drifting out of Padurea Pustnicu
        this.tone(ctx, master, 'sawtooth', 520, 390, now, 0.95, 0.11);
        this.tone(ctx, master, 'triangle', 535, 365, now + 0.08, 0.85, 0.13);
        this.noiseBurst(ctx, master, now + 0.05, 0.8, 1200, 0.12);
        break;
      }
      case 'gun_pistol': {
        // Punchy 9mm pistol crack + metallic slide snap
        this.noiseBurst(ctx, master, now, 0.12, 1650, 0.72);
        this.noiseBurst(ctx, master, now + 0.015, 0.18, 620, 0.55);
        this.tone(ctx, master, 'sawtooth', 190, 46, now, 0.09, 0.45);
        this.tone(ctx, master, 'triangle', 2600, 1200, now + 0.04, 0.035, 0.14);
        break;
      }
      case 'gun_ar': {
        this.noiseBurst(ctx, master, now, 0.14, 1300, 0.82);
        this.noiseBurst(ctx, master, now + 0.02, 0.22, 480, 0.62);
        this.tone(ctx, master, 'sawtooth', 240, 38, now, 0.11, 0.52);
        this.tone(ctx, master, 'square', 110, 42, now, 0.08, 0.24);
        break;
      }
      case 'gun_shotgun': {
        this.noiseBurst(ctx, master, now, 0.24, 920, 0.95);
        this.noiseBurst(ctx, master, now + 0.02, 0.34, 320, 0.78);
        this.tone(ctx, master, 'sawtooth', 165, 28, now, 0.19, 0.68);
        // Pump-action rack clack-clack
        this.noiseBurst(ctx, master, now + 0.34, 0.055, 2600, 0.26);
        this.noiseBurst(ctx, master, now + 0.48, 0.06, 3100, 0.3);
        break;
      }
      case 'gun_reload': {
        // Magazine out -> click -> magazine in -> slide rack
        this.noiseBurst(ctx, master, now, 0.04, 2400, 0.25);
        this.tone(ctx, master, 'triangle', 480, 260, now + 0.18, 0.05, 0.24);
        this.noiseBurst(ctx, master, now + 0.36, 0.055, 2900, 0.32);
        this.tone(ctx, master, 'sawtooth', 320, 620, now + 0.38, 0.06, 0.22);
        break;
      }
      case 'gun_empty': {
        this.noiseBurst(ctx, master, now, 0.022, 3800, 0.28);
        break;
      }
      case 'cash_register': {
        this.tone(ctx, master, 'sine', 1320, 1760, now, 0.08, 0.24);
        this.tone(ctx, master, 'triangle', 1760, 2240, now + 0.07, 0.14, 0.22);
        break;
      }
      case 'smoke_joint': {
        this.noiseBurst(ctx, master, now, 0.04, 3400, 0.34);
        this.noiseBurst(ctx, master, now + 0.14, 0.65, 520, 0.28);
        this.tone(ctx, master, 'sine', 293.66, 329.63, now + 0.32, 0.72, 0.16);
        this.tone(ctx, master, 'triangle', 440, 493.88, now + 0.42, 0.78, 0.12);
        break;
      }
      case 'lighter_flick': {
        this.noiseBurst(ctx, master, now, 0.025, 4800, 0.42);
        this.tone(ctx, master, 'triangle', 1900, 950, now + 0.015, 0.03, 0.22);
        this.noiseBurst(ctx, master, now + 0.04, 0.28, 860, 0.24);
        break;
      }
      case 'smoke_inhale': {
        // Subtle glowing paper crackle and draw
        this.noiseBurst(ctx, master, now, 0.36, 1450, 0.22);
        this.noiseBurst(ctx, master, now + 0.08, 0.28, 3200, 0.12);
        break;
      }
      case 'smoke_exhale': {
        // Soft relaxed breath exhale
        this.noiseBurst(ctx, master, now, 0.68, 480, 0.28);
        this.noiseBurst(ctx, master, now + 0.08, 0.52, 740, 0.14);
        break;
      }
      case 'bottle_open': {
        // Metallic cap pry + carbonated hiss
        this.tone(ctx, master, 'triangle', 1420, 620, now, 0.04, 0.34);
        this.noiseBurst(ctx, master, now + 0.035, 0.28, 3800, 0.3);
        break;
      }
      case 'drink_beer': {
        // Three refreshing glugs
        for (let k = 0; k < 3; k++) {
          const t0 = now + k * 0.2;
          this.tone(ctx, master, 'sine', 240 + k * 25, 420 + k * 20, t0, 0.12, 0.24);
          this.noiseBurst(ctx, master, t0 + 0.03, 0.09, 680, 0.14);
        }
        break;
      }
      case 'hitmarker': {
        this.tone(ctx, master, 'triangle', 1650, 920, now, 0.048, 0.22);
        break;
      }
      case 'monster_die': {
        // Spectral collapse roar + dissipating hiss
        this.tone(ctx, master, 'sawtooth', 280, 52, now, 0.55, 0.38);
        this.noiseBurst(ctx, master, now + 0.04, 0.52, 950, 0.34);
        break;
      }
      case 'phone_ring': {
        // Modern Romanian phone dial/connect tone
        this.tone(ctx, master, 'sine', 425, 425, now, 0.38, 0.18);
        this.tone(ctx, master, 'sine', 425, 425, now + 0.58, 0.38, 0.18);
        break;
      }
      case 'armory_alarm': {
        // Police station security alarm when stealing from Armory
        for (let i = 0; i < 4; i++) {
          const t = now + i * 0.35;
          this.tone(ctx, master, 'sawtooth', 780, 1180, t, 0.16, 0.26);
          this.tone(ctx, master, 'sawtooth', 1180, 780, t + 0.16, 0.16, 0.26);
        }
        break;
      }
      case 'power_down': {
        // Neighborhood Blackout Night transformer power-down groan
        this.tone(ctx, master, 'sawtooth', 220, 34, now, 1.35, 0.36);
        this.tone(ctx, master, 'sine', 110, 26, now, 1.45, 0.38);
        this.noiseBurst(ctx, master, now + 0.1, 0.4, 340, 0.28);
        break;
      }
      case 'voice_low':
      case 'voice_mid':
      case 'voice_high':
      case 'voice_radio': {
        // Stylized 3-syllable formant vocal cadence for Romanian NPC dialogue
        const baseHz = id === 'voice_low' ? 128 : id === 'voice_high' ? 235 : 168;
        const isRadio = id === 'voice_radio';
        const syllables = isRadio ? 2 : 3;
        for (let s = 0; s < syllables; s++) {
          const t0 = now + s * 0.088;
          const dur = 0.068;
          const osc = ctx.createOscillator();
          osc.type = isRadio ? 'sawtooth' : 'triangle';
          const pitch = baseHz * (0.94 + ((s * 37) % 19) * 0.012);
          osc.frequency.setValueAtTime(pitch, t0);
          osc.frequency.exponentialRampToValueAtTime(pitch * (s === syllables - 1 ? 0.88 : 1.07), t0 + dur);
          const formant = ctx.createBiquadFilter();
          formant.type = 'bandpass';
          formant.frequency.setValueAtTime(isRadio ? 1350 : baseHz * 4.4, t0);
          formant.Q.value = isRadio ? 2.6 : 1.8;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
          osc.connect(formant);
          formant.connect(g);
          g.connect(master);
          osc.start(t0);
          osc.stop(t0 + dur + 0.015);
        }
        if (isRadio) this.noiseBurst(ctx, master, now, 0.16, 2100, 0.08);
        break;
      }
      case 'voice_gasp': {
        this.noiseBurst(ctx, master, now, 0.14, 1550, 0.18);
        this.tone(ctx, master, 'triangle', 260, 175, now, 0.14, 0.14);
        break;
      }
      case 'smoke_cough': {
        // Brief realistic double smoker cough
        this.noiseBurst(ctx, master, now, 0.09, 760, 0.22);
        this.tone(ctx, master, 'sawtooth', 145, 88, now, 0.08, 0.12);
        this.noiseBurst(ctx, master, now + 0.15, 0.11, 690, 0.18);
        this.tone(ctx, master, 'sawtooth', 132, 78, now + 0.15, 0.09, 0.1);
        break;
      }
      case 'car_skid': {
        this.noiseBurst(ctx, master, now, 0.34, 2400, 0.18);
        this.tone(ctx, master, 'sawtooth', 1120, 740, now, 0.32, 0.08);
        break;
      }
      case 'crow_caw': {
        for (let i = 0; i < 2; i++) {
          const t0 = now + i * 0.24;
          this.tone(ctx, master, 'sawtooth', 760, 490, t0, 0.17, 0.22);
          this.noiseBurst(ctx, master, t0, 0.16, 1750, 0.14);
        }
        break;
      }
      case 'ghost_weep': {
        this.tone(ctx, master, 'sine', 640, 410, now, 0.65, 0.16);
        this.tone(ctx, master, 'triangle', 960, 580, now + 0.08, 0.52, 0.09);
        break;
      }
      case 'rat_skitter': {
        for (let i = 0; i < 4; i++) {
          const t0 = now + i * 0.065;
          this.tone(ctx, master, 'sine', 2400 + i * 220, 1750, t0, 0.045, 0.12);
          this.noiseBurst(ctx, master, t0, 0.04, 3400, 0.08);
        }
        break;
      }
      case 'giant_stomp': {
        this.tone(ctx, master, 'sine', 78, 28, now, 0.36, 0.45);
        this.noiseBurst(ctx, master, now, 0.24, 320, 0.3);
        this.tone(ctx, master, 'square', 420, 260, now + 0.05, 0.18, 0.08);
        break;
      }
      case 'breathing_heavy': {
        this.noiseBurst(ctx, master, now, 0.34, 620, 0.16);
        this.noiseBurst(ctx, master, now + 0.42, 0.38, 480, 0.14);
        break;
      }
      case 'tinnitus_ring': {
        this.tone(ctx, master, 'sine', 4250, 4180, now, 1.8, 0.065);
        break;
      }
      case 'branch_snap': {
        this.noiseBurst(ctx, master, now, 0.045, 2400, 0.38);
        this.tone(ctx, master, 'sawtooth', 420, 140, now, 0.04, 0.22);
        break;
      }
      case 'tv_static': {
        this.noiseBurst(ctx, master, now, 0.72, 3400, 0.26);
        this.tone(ctx, master, 'sine', 60, 60, now, 0.7, 0.09);
        break;
      }
      case 'distant_siren': {
        this.tone(ctx, master, 'sine', 540, 860, now, 0.75, 0.09);
        this.tone(ctx, master, 'sine', 860, 520, now + 0.75, 0.85, 0.08);
        break;
      }
      case 'car_roof_knock': {
        for (let i = 0; i < 3; i++) {
          const t0 = now + i * 0.19;
          this.tone(ctx, master, 'triangle', 175, 68, t0, 0.09, 0.36);
          this.noiseBurst(ctx, master, t0, 0.06, 620, 0.24);
        }
        break;
      }
      case 'child_giggle': {
        [680, 790, 720, 880].forEach((f, idx) => {
          this.tone(ctx, master, 'sine', f, f * 0.86, now + idx * 0.11, 0.09, 0.13);
        });
        break;
      }
      case 'cloth_rustle': {
        this.noiseBurst(ctx, master, now, 0.14, 1500, 0.11);
        break;
      }
      case 'creature_voice_idle':
      case 'creature_voice_stalk':
      case 'creature_voice_alert':
      case 'creature_voice_attack': {
        // 4-state formant creature vocalizer (idle growl / stalk hiss / alert shriek / attack roar)
        const cfg =
          id === 'creature_voice_attack'
            ? { f0: 140, f1: 72, formant: 950, dur: 0.48, vol: 0.34, hiss: 0.28 }
            : id === 'creature_voice_alert'
            ? { f0: 290, f1: 420, formant: 1650, dur: 0.38, vol: 0.26, hiss: 0.18 }
            : id === 'creature_voice_stalk'
            ? { f0: 115, f1: 95, formant: 1250, dur: 0.52, vol: 0.15, hiss: 0.22 }
            : { f0: 88, f1: 76, formant: 520, dur: 0.62, vol: 0.12, hiss: 0.1 };
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(cfg.f0, now);
        osc.frequency.exponentialRampToValueAtTime(cfg.f1, now + cfg.dur);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(cfg.formant, now);
        bp.Q.value = 3.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(cfg.vol, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + cfg.dur);
        osc.connect(bp);
        bp.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + cfg.dur + 0.03);
        this.noiseBurst(ctx, master, now, cfg.dur * 0.85, cfg.formant * 1.4, cfg.hiss);
        break;
      }
      default: {
        this.tone(ctx, master, 'sine', 440, 440, now, 0.06, 0.1);
      }
    }
  }

  private tone(
    ctx: AudioContext,
    dest: AudioNode,
    type: OscillatorType,
    fStart: number,
    fEnd: number,
    start: number,
    dur: number,
    vol: number
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, start);
    if (fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), start + dur);
    }
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(vol, start + Math.min(0.015, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private noiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    start: number,
    dur: number,
    filterHz: number,
    vol: number
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.ensureNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterHz, start);
    filter.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(start);
    src.stop(start + dur + 0.02);
  }
}
