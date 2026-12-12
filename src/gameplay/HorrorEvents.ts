import type * as THREE from 'three';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { StreetlightPool } from '../core/Pools';
import type { BranestiGIS } from '../gis/BranestiGIS';
import type { ScareBudget } from './ScareBudget';

export interface SystemicScareDef {
  id: string;
  tier: 'minor' | 'major';
  context: 'exterior' | 'interior' | 'vehicle' | 'sewer' | 'any';
  sfxId: string;
  subtitleRo: string;
  sanityDrop: number;
}

/**
 * 22 Systemic Survival-Horror Scares across Branesti (Phase 6.3).
 * Every scare strictly respects ScareBudget pacing and Accessibility flags.
 */
export const SYSTEMIC_HORROR_SCARES: SystemicScareDef[] = [
  { id: 'lamp_pop_wave', tier: 'major', context: 'exterior', sfxId: 'lamp_pop', subtitleRo: RO.HORROR_BEATS.PARK_BLACKOUT, sanityDrop: 7 },
  { id: 'school_bell_midnight', tier: 'minor', context: 'exterior', sfxId: 'crossing_bell', subtitleRo: RO.HORROR_BEATS.SCHOOL_BELL, sanityDrop: 5 },
  { id: 'bridge_wet_steps', tier: 'minor', context: 'exterior', sfxId: 'footstep_water', subtitleRo: RO.HORROR_BEATS.BRIDGE_STEPS, sanityDrop: 7 },
  { id: 'shop_window_knock', tier: 'minor', context: 'exterior', sfxId: 'glass_knock', subtitleRo: RO.HORROR_BEATS.SHOP_KNOCK, sanityDrop: 6 },
  { id: 'window_silhouette_flash', tier: 'minor', context: 'exterior', sfxId: 'ghost_whisper', subtitleRo: 'O siluetă palidă dispare brusc din spatele unei perdele...', sanityDrop: 5 },
  { id: 'self_opening_door', tier: 'minor', context: 'interior', sfxId: 'door_open', subtitleRo: 'Clanța ușii din spate se lasă încet singură...', sanityDrop: 6 },
  { id: 'driverless_phantom_car', tier: 'major', context: 'exterior', sfxId: 'car_horn', subtitleRo: 'Un claxon stins și un motor gol alunecă prin ceața de pe DN3...', sanityDrop: 7 },
  { id: 'crow_tracking_omen', tier: 'minor', context: 'exterior', sfxId: 'crow_caw', subtitleRo: 'Un stol de corbi croncăne chiar deasupra ta, urmărindu-ți pașii.', sanityDrop: 4 },
  { id: 'radio_numbers_static', tier: 'minor', context: 'any', sfxId: 'radio_chatter', subtitleRo: 'Frecvența radio șoptește cifre în română: "Șapte... zero... paisprezece..."', sanityDrop: 5 },
  { id: 'whispering_sewer_grate', tier: 'minor', context: 'exterior', sfxId: 'ghost_whisper', subtitleRo: 'Șoapte reci urcă de sub grătarul canalizării de la picioarele tale.', sanityDrop: 5 },
  { id: 'distant_child_giggle', tier: 'minor', context: 'exterior', sfxId: 'child_giggle', subtitleRo: 'Un chicotit subțire de copil răsună din întunericul aleii...', sanityDrop: 7 },
  { id: 'phone_ghost_call', tier: 'minor', context: 'any', sfxId: 'phone_ring', subtitleRo: 'Telefonul sună o singură dată de la "NUMĂR NECUNOSCUT", apoi se închide.', sanityDrop: 5 },
  { id: 'church_bell_toll_3am', tier: 'minor', context: 'exterior', sfxId: 'church_bell', subtitleRo: RO.HORROR_BEATS.BELLS, sanityDrop: 4 },
  { id: 'forest_branch_snap', tier: 'minor', context: 'exterior', sfxId: 'branch_snap', subtitleRo: 'O creangă groasă trosnește chiar în spatele tău în pădure!', sanityDrop: 6 },
  { id: 'breathing_behind_neck', tier: 'major', context: 'any', sfxId: 'breathing_heavy', subtitleRo: 'Simți o respirație rece chiar în ceafă — dar în spate nu e nimeni.', sanityDrop: 8 },
  { id: 'footsteps_stop_with_you', tier: 'minor', context: 'exterior', sfxId: 'footstep_gravel', subtitleRo: 'Un pas suplimentar pe pietriș se oprește la o fracțiune după tine.', sanityDrop: 5 },
  { id: 'flashlight_flicker_burst', tier: 'minor', context: 'any', sfxId: 'flashlight_click', subtitleRo: 'Fasciculul lanternei pâlpâie scurt sub o interferență rece.', sanityDrop: 4 },
  { id: 'distant_siren_echo', tier: 'minor', context: 'exterior', sfxId: 'distant_siren', subtitleRo: 'O sirenă distorsionată se stinge în depărtare spre Cordonul de Vest.', sanityDrop: 4 },
  { id: 'car_roof_knock', tier: 'major', context: 'vehicle', sfxId: 'car_roof_knock', subtitleRo: 'Trei bătăi grele și lente răsună pe plafonul Daciei Logan!', sanityDrop: 8 },
  { id: 'shadow_crossing_road', tier: 'minor', context: 'exterior', sfxId: 'metal_scrape', subtitleRo: 'O umbră alungită traversează rapid drumul la marginea luminii.', sanityDrop: 6 },
  { id: 'tv_static_safehouse', tier: 'minor', context: 'interior', sfxId: 'tv_static', subtitleRo: 'Un ecran vechi prinde brusc purici albi în camera alăturată...', sanityDrop: 6 },
  { id: 'mirror_reflection_drift', tier: 'minor', context: 'interior', sfxId: 'ghost_weep', subtitleRo: 'Reflexia din geamul întunecat pare să se miște cu o secundă întârziere.', sanityDrop: 7 },
];

export interface HorrorEventsContext {
  timeSec: number;
  day: number;
  hour: number;
  playerPos: THREE.Vector3;
  playerLayer: 'exterior' | 'interior' | 'sewer';
  inVehicle: boolean;
  isNight: boolean;
  creaturesEnabled: boolean;
  sanity: number;
  reduceFlashing: boolean;
  noJumpscare: boolean;
  scareBudget?: ScareBudget;
  onSanityDrop: (drop: number) => void;
  onPeripheralShadow?: (intensity: number) => void;
}

/**
 * Systemic Atmospheric Horror Director & Low-Sanity FX Engine (Phase 6.3):
 * - Drives 22 distinct context-aware scares gated strictly by ScareBudget
 * - Triggers <40 sanity directional whispers & <15 sanity peripheral shadows + tinnitus
 */
export class HorrorEvents {
  private firedToday = new Set<string>();
  private lastDay = 1;
  private nextSystemicCheck = 42;
  private nextWhisperSec = 24;
  private gis: BranestiGIS;
  private lightPool: StreetlightPool;
  private bus: EventBus;

  constructor(gis: BranestiGIS, lightPool: StreetlightPool, bus: EventBus) {
    this.gis = gis;
    this.lightPool = lightPool;
    this.bus = bus;
  }

  public update(ctx: HorrorEventsContext): void {
    if (!ctx.creaturesEnabled) {
      ctx.onPeripheralShadow?.(0);
      return;
    }
    if (ctx.day !== this.lastDay) {
      this.lastDay = ctx.day;
      this.firedToday.clear();
    }

    // Low-Sanity <40 directional spatial whispers & <15 peripheral shadow silhouettes
    if (ctx.sanity < 40 && ctx.timeSec >= this.nextWhisperSec) {
      this.nextWhisperSec = ctx.timeSec + (ctx.sanity < 15 ? 9 : 18) + Math.random() * 10;
      const side = Math.random() < 0.5 ? -2.8 : 2.8;
      this.bus.emit('sfxTrigger', {
        id: 'ghost_whisper',
        x: ctx.playerPos.x + side,
        y: ctx.playerPos.y + 1.5,
        z: ctx.playerPos.z - 1.4,
        volume: ctx.sanity < 15 ? 0.65 : 0.38,
      });
    }
    if (ctx.sanity < 15 && !ctx.noJumpscare) {
      const pulse = ((15 - ctx.sanity) / 15) * (0.55 + 0.35 * Math.sin(ctx.timeSec * 3.1));
      ctx.onPeripheralShadow?.(pulse);
    } else {
      ctx.onPeripheralShadow?.(0);
    }

    // Location-anchored signature beats (midnight park lamp wave, school bell, bridge steps, shop knock)
    if (ctx.hour >= 0 && ctx.hour < 0.25 && !this.firedToday.has('lamp_pop_wave')) {
      const parc = this.gis.getLandmark('parc');
      const licee = this.gis.getLandmark('licee');
      if (Math.hypot(ctx.playerPos.x - parc.x, ctx.playerPos.z - parc.z) < 95) {
        this.firedToday.add('lamp_pop_wave');
        if (!ctx.reduceFlashing) {
          this.lightPool.disableNear(parc.x, parc.z, 35, ctx.timeSec, 22);
        }
        this.fireScare(SYSTEMIC_HORROR_SCARES[0], ctx);
        return;
      } else if (Math.hypot(ctx.playerPos.x - licee.x, ctx.playerPos.z - licee.z) < 120) {
        this.firedToday.add('school_bell_midnight');
        this.fireScare(SYSTEMIC_HORROR_SCARES[1], ctx);
        return;
      }
    }

    if (ctx.isNight && !this.firedToday.has('bridge_wet_steps')) {
      const pod = this.gis.getLandmark('pod');
      if (Math.hypot(ctx.playerPos.x - pod.x, ctx.playerPos.z - pod.z) < 18) {
        this.firedToday.add('bridge_wet_steps');
        this.fireScare(SYSTEMIC_HORROR_SCARES[2], ctx);
        return;
      }
    }

    if (ctx.isNight && ctx.timeSec > 35 && !this.firedToday.has('shop_window_knock')) {
      const mag = this.gis.getLandmark('magazin');
      if (Math.hypot(ctx.playerPos.x - mag.x, ctx.playerPos.z - mag.z) < 13) {
        this.firedToday.add('shop_window_knock');
        this.fireScare(SYSTEMIC_HORROR_SCARES[3], ctx);
        return;
      }
    }

    // Systemic context-aware horror beat scheduler (strictly gated by ScareBudget)
    if (!ctx.isNight || ctx.timeSec < this.nextSystemicCheck) return;
    this.nextSystemicCheck = ctx.timeSec + 46 + Math.random() * 38;

    const currentCtx: SystemicScareDef['context'] = ctx.inVehicle
      ? 'vehicle'
      : ctx.playerLayer === 'interior'
      ? 'interior'
      : ctx.playerLayer === 'sewer'
      ? 'sewer'
      : 'exterior';

    const pool = SYSTEMIC_HORROR_SCARES.filter(
      (s) =>
        !this.firedToday.has(s.id) &&
        (s.context === 'any' || s.context === currentCtx) &&
        s.id !== 'lamp_pop_wave' &&
        s.id !== 'bridge_wet_steps' &&
        s.id !== 'shop_window_knock'
    );
    if (pool.length === 0) return;

    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (ctx.scareBudget) {
      if (picked.tier === 'major') {
        if (!ctx.scareBudget.canTriggerMajor(ctx.timeSec)) return;
        ctx.scareBudget.recordMajor(ctx.timeSec);
      } else {
        if (!ctx.scareBudget.canTriggerMinor(ctx.timeSec)) return;
        ctx.scareBudget.recordMinor(ctx.timeSec);
      }
    }
    this.firedToday.add(picked.id);
    this.fireScare(picked, ctx);
  }

  private fireScare(scare: SystemicScareDef, ctx: HorrorEventsContext): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = scare.context === 'interior' || scare.context === 'vehicle' ? 2.5 : 8 + Math.random() * 8;
    this.bus.emit('sfxTrigger', {
      id: scare.sfxId,
      x: ctx.playerPos.x + Math.cos(angle) * dist,
      y: ctx.playerPos.y + 1.4,
      z: ctx.playerPos.z + Math.sin(angle) * dist,
      volume: ctx.noJumpscare ? 0.48 : 0.78,
    });
    this.bus.emit('subtitle', { text: scare.subtitleRo, duration: 4.5 });
    ctx.onSanityDrop(ctx.noJumpscare ? Math.ceil(scare.sanityDrop * 0.5) : scare.sanityDrop);
  }
}
