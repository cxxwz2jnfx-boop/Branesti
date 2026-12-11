import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { BranestiGIS } from '../gis/BranestiGIS';
import type { WorldInteractables } from '../world/WorldInteractables';

export type MissionStepId = keyof typeof RO.MISSIONS.STEPS;

export interface ActiveMissionInfo {
  id: MissionStepId;
  titleRo: string;
  hintRo: string;
  davidRadioTipRo: string;
  waypointX: number;
  waypointZ: number;
  stepNumber: number;
  totalSteps: number;
}

/**
 * Guided Survival-Horror Story Mission Director led throughout the entire story by Tanasescu David
 * (in person in Parcul Branesti and over Radio 104.7 FM [V]), weaving in all friends from the Branesti group
 */
export class MissionDirector {
  public talkedDavid = false;
  public talkedAndrei = false;
  public visitedPrimarie = false;
  public visitedPustnicu = false;
  public radioIndex = 0;

  constructor(
    private gis: BranestiGIS,
    private interactables: WorldInteractables,
    private bus: EventBus
  ) {}

  public reset(): void {
    this.talkedDavid = false;
    this.talkedAndrei = false;
    this.visitedPrimarie = false;
    this.visitedPustnicu = false;
    this.radioIndex = 0;
  }

  public serialize() {
    return {
      talkedDavid: this.talkedDavid,
      talkedAndrei: this.talkedAndrei,
      visitedPrimarie: this.visitedPrimarie,
      visitedPustnicu: this.visitedPustnicu,
      radioIndex: this.radioIndex,
    };
  }

  public deserialize(data?: {
    talkedDavid: boolean;
    talkedAndrei: boolean;
    visitedPrimarie: boolean;
    visitedPustnicu: boolean;
    radioIndex: number;
  }): void {
    this.reset();
    if (!data) return;
    this.talkedDavid = Boolean(data.talkedDavid);
    this.talkedAndrei = Boolean(data.talkedAndrei);
    this.visitedPrimarie = Boolean(data.visitedPrimarie);
    this.visitedPustnicu = Boolean(data.visitedPustnicu);
    this.radioIndex = data.radioIndex ?? 0;
  }

  public onNpcTalked(npcId: string): void {
    if (npcId === 'tanasescu_david' && !this.talkedDavid) {
      this.talkedDavid = true;
    } else if (npcId === 'neagu_andrei' && !this.talkedAndrei) {
      this.talkedAndrei = true;
    }
  }

  public triggerRadioCheck(): void {
    const lines = RO.MISSIONS.RADIO_TRANSMISSIONS;
    const msg = lines[this.radioIndex % lines.length];
    this.radioIndex++;
    this.bus.emit('sfxTrigger', { id: 'radio_static' });
    this.bus.emit('subtitle', { text: `${RO.INTERACTABLES.RADIO_PREFIX} ${msg}`, duration: 6.2 });
  }

  public update(playerX: number, playerZ: number, cluesCollected: number): ActiveMissionInfo {
    const prim = this.gis.getLandmark('primarie');
    const pod = this.gis.getLandmark('pod');
    const canton = this.gis.getLandmark('canton');
    const mag = this.gis.getLandmark('magazin');
    const cordonW = this.gis.getLandmark('cordon_vest');

    if (Math.hypot(playerX - prim.x, playerZ - prim.z) < 28) {
      this.visitedPrimarie = true;
    }
    if (Math.hypot(playerX - pod.x, playerZ - pod.z) < 32 || Math.hypot(playerX - canton.x, playerZ - canton.z) < 32) {
      this.visitedPustnicu = true;
    }

    const genParc = this.interactables.generators[0];
    const safeParc = this.interactables.safes[0];
    const parc = this.gis.getLandmark('parc');

    const make = (id: MissionStepId, wx: number, wz: number, num: number): ActiveMissionInfo => ({
      id,
      titleRo: RO.MISSIONS.STEPS[id].title,
      hintRo: RO.MISSIONS.STEPS[id].hint,
      davidRadioTipRo: RO.MISSIONS.STEPS[id].davidTip,
      waypointX: wx,
      waypointZ: wz,
      stepNumber: num,
      totalSteps: 7,
    });

    if (!this.talkedDavid) {
      return make('m1_talk_david', parc.x + 1.2, parc.z + 9.2, 1);
    }
    if (genParc && !genParc.running) {
      return make('m2_start_gen', genParc.x, genParc.z, 2);
    }
    if (safeParc && !safeParc.unlocked) {
      return make('m3_open_safe', safeParc.x, safeParc.z, 3);
    }
    if (!this.talkedAndrei && cluesCollected < 2) {
      return make('m4_magazin', mag.x, mag.z, 4);
    }
    if (!this.visitedPrimarie && cluesCollected < 3) {
      return make('m5_primarie', prim.x, prim.z, 5);
    }
    if (!this.visitedPustnicu && cluesCollected < 6) {
      return make('m6_pustnicu', pod.x, pod.z, 6);
    }
    return make('m7_escape', cordonW.x, cordonW.z, 7);
  }
}
