import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { StreetlightPool } from '../core/Pools';
import type { ElevationModel } from '../gis/ElevationModel';
import type { StylizedPalette } from '../materials/StylizedPalette';
import type { TimeWeatherSystem } from '../time/TimeWeatherSystem';
import type { CordonBuilder } from '../world/CordonBuilder';
import type { PandarAI } from './creatures/PandarAI';

export type RupturaBranch = 'police' | 'entity' | 'infinite';

/**
 * Live 3D Cinematic Director for Hardcore Day 8 Takedown:
 * - Branch A (Romanian Police Raid): red/blue strobes flood the fog, wailing sirens close in,
 *   two stylized Police patrol cars screech in to box the player, megaphone subtitles blare,
 *   camera drops to asphalt with handcuff clicks -> GAME OVER - Day 8: RETINUT DE Police.
 * - Branch B (Pandar Ambush): total blackout, crimson fog surge, flashlight dies,
 *   Pandar charges straight into the camera with violent shake, cracked-lens overlay ->
 *   GAME OVER - Day 8: Lost in Pustnicu.
 */
export class CinematicDirector {
  public readonly group = new THREE.Group();
  public activeBranch: RupturaBranch | null = null;
  public elapsed = 0;

  private carLeft: ReturnType<CordonBuilder['buildPoliceVan']>;
  private carRight: ReturnType<CordonBuilder['buildPoliceVan']>;
  private playerOrigin = new THREE.Vector3();
  private playerYaw = 0;
  private megaphoneFired = false;
  private cuffsFired = false;
  private crackedOverlay: HTMLDivElement;

  private elevation: ElevationModel;
  private bus: EventBus;
  private pandar: PandarAI;

  constructor(
    cordon: CordonBuilder,
    palette: StylizedPalette,
    elevation: ElevationModel,
    pandar: PandarAI,
    bus: EventBus,
    uiRoot: HTMLElement
  ) {
    this.elevation = elevation;
    this.pandar = pandar;
    this.bus = bus;

    this.carLeft = cordon.buildPoliceVan(palette);
    this.carRight = cordon.buildPoliceVan(palette);
    this.carLeft.root.visible = false;
    this.carRight.root.visible = false;
    this.group.add(this.carLeft.root, this.carRight.root);

    this.crackedOverlay = document.createElement('div');
    this.crackedOverlay.className = 'cracked-lens-overlay hidden';
    uiRoot.appendChild(this.crackedOverlay);
  }

  public startFinale(branch: 'police' | 'entity', playerPos: THREE.Vector3, playerYaw: number): void {
    this.activeBranch = branch;
    this.elapsed = 0;
    this.playerOrigin.copy(playerPos);
    this.playerYaw = playerYaw;
    this.megaphoneFired = false;
    this.cuffsFired = false;
    this.crackedOverlay.classList.add('hidden');

    const fwd = new THREE.Vector3(-Math.sin(playerYaw), 0, -Math.cos(playerYaw));
    const right = new THREE.Vector3(Math.cos(playerYaw), 0, -Math.sin(playerYaw));

    if (branch === 'police') {
      const pL = playerPos.clone().addScaledVector(fwd, 28).addScaledVector(right, -5.5);
      const pR = playerPos.clone().addScaledVector(fwd, 32).addScaledVector(right, 5.5);
      pL.y = this.elevation.getWalkableHeight(pL.x, pL.z);
      pR.y = this.elevation.getWalkableHeight(pR.x, pR.z);
      this.carLeft.root.position.copy(pL);
      this.carRight.root.position.copy(pR);
      this.carLeft.root.lookAt(playerPos.x, pL.y, playerPos.z);
      this.carRight.root.lookAt(playerPos.x, pR.y, playerPos.z);
      this.carLeft.root.visible = true;
      this.carRight.root.visible = true;
      this.bus.emit('sfxTrigger', { id: 'police_siren' });
    } else {
      const startP = playerPos.clone().addScaledVector(fwd, 22);
      this.pandar.spawnAt(startP.x, startP.z);
      this.pandar.group.lookAt(playerPos.x, this.pandar.position.y, playerPos.z);
      this.bus.emit('subtitle', { text: RO.RUPTURA.PANDAR_WHISPER, duration: 4.0 });
      this.bus.emit('sfxTrigger', { id: 'horror_sting' });
    }
  }

  public stop(): void {
    this.activeBranch = null;
    this.carLeft.root.visible = false;
    this.carRight.root.visible = false;
    this.crackedOverlay.classList.add('hidden');
  }

  public update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    weather: TimeWeatherSystem,
    lightPool: StreetlightPool,
    onDone: (outcome: 'ruptura_police' | 'ruptura_entity') => void
  ): void {
    if (!this.activeBranch || this.activeBranch === 'infinite') return;
    this.elapsed += dt;
    const total = CONSTANTS.RUPTURA.HARDCORE_FINALE_TOTAL_SEC - CONSTANTS.RUPTURA.SHATTER_PHASE_SEC; // ~5.7 s

    const fwd = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    const right = new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

    if (this.activeBranch === 'police') {
      // Cars screech in to box player from 0..2.4 s
      const approach = Math.min(1, this.elapsed / 2.2);
      const ease = 1 - Math.pow(1 - approach, 3);
      const distL = 28 - ease * 19.5;
      const distR = 32 - ease * 22.5;
      const pL = this.playerOrigin.clone().addScaledVector(fwd, distL).addScaledVector(right, -3.6);
      const pR = this.playerOrigin.clone().addScaledVector(fwd, distR).addScaledVector(right, 3.6);
      pL.y = this.elevation.getWalkableHeight(pL.x, pL.z);
      pR.y = this.elevation.getWalkableHeight(pR.x, pR.z);
      this.carLeft.root.position.copy(pL);
      this.carRight.root.position.copy(pR);

      // Flashing red/blue strobes flooding the fog
      const flash = Math.floor(this.elapsed * 9) % 2 === 0;
      this.carLeft.strobeLight.color.setHex(flash ? 0xff2030 : 0x2f6bff);
      this.carRight.strobeLight.color.setHex(!flash ? 0xff2030 : 0x2f6bff);
      this.carLeft.strobeLight.intensity = 65;
      this.carRight.strobeLight.intensity = 65;

      if (this.elapsed > 1.2 && !this.megaphoneFired) {
        this.megaphoneFired = true;
        this.bus.emit('subtitle', { text: RO.RUPTURA.POLICE_MEGAPHONE, duration: 5.0 });
        this.bus.emit('sfxTrigger', { id: 'megaphone_crackle' });
      }

      if (this.elapsed > 3.6 && !this.cuffsFired) {
        this.cuffsFired = true;
        this.bus.emit('sfxTrigger', { id: 'handcuff_click' });
      }

      // Camera stays aimed at approaching patrol vans, then drops onto asphalt at t > 3.4 s
      const dropT = Math.max(0, Math.min(1, (this.elapsed - 3.4) / 1.4));
      camera.position.set(
        this.playerOrigin.x,
        this.playerOrigin.y + 1.65 - dropT * 1.25,
        this.playerOrigin.z
      );
      const lookPt = this.playerOrigin.clone().addScaledVector(fwd, 9);
      lookPt.y = this.playerOrigin.y + 1.2 - dropT * 0.9;
      camera.lookAt(lookPt);
      camera.rotation.z = dropT * 0.55;

      if (this.elapsed >= total) {
        this.stop();
        onDone('ruptura_police');
      }
    } else if (this.activeBranch === 'entity') {
      // Total blackout + crimson fog surge + Pandar charges straight into the camera lens
      weather.blackoutActive = true;
      weather.setWeather('ceata_rosie');
      lightPool.setGlobalBlackout(true);

      const chargeT = Math.min(1, this.elapsed / 3.4);
      const dist = 22 - chargeT * chargeT * 20.6;
      const pp = this.playerOrigin.clone().addScaledVector(fwd, dist);
      pp.y = this.elevation.getWalkableHeight(pp.x, pp.z);
      this.pandar.position.copy(pp);
      this.pandar.group.position.copy(pp);
      this.pandar.group.lookAt(this.playerOrigin.x, pp.y, this.playerOrigin.z);

      const shake = 0.04 + chargeT * 0.22;
      camera.position.set(
        this.playerOrigin.x + (Math.random() - 0.5) * shake,
        this.playerOrigin.y + 1.62 + (Math.random() - 0.5) * shake,
        this.playerOrigin.z
      );
      camera.lookAt(pp.x, pp.y + 1.75, pp.z);

      if (chargeT >= 0.88) {
        this.crackedOverlay.classList.remove('hidden');
      }

      if (this.elapsed >= total - 0.5) {
        this.stop();
        onDone('ruptura_entity');
      }
    }
  }

  public dispose(): void {
    this.crackedOverlay.remove();
  }
}
