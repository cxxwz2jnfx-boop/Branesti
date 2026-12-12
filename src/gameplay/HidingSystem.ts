import type { BranestiGIS } from '../gis/BranestiGIS';

/**
 * Evaluates stealth hiding spots:
 * - Crouching behind walls/hedges/bus shelter with flashlight OFF
 * - Locked inside IF 07 BRN with engine & headlights OFF (unless Alert >= 2 or seen entering)
 * - Inside warded Safe Houses or Sewer Network
 */
export class HidingSystem {
  public inWardrobe = false;
  private busShelterPos: { x: number; z: number };

  constructor(gis: BranestiGIS) {
    const mag = gis.getLandmark('magazin');
    this.busShelterPos = { x: mag.x + 9.2, z: mag.z + 2.6 };
  }

  public toggleWardrobe(): boolean {
    this.inWardrobe = !this.inWardrobe;
    return this.inWardrobe;
  }

  public computeStealthState(ctx: {
    playerX: number;
    playerZ: number;
    layer: 'exterior' | 'interior' | 'sewer';
    isCrouching: boolean;
    flashlightOn: boolean;
    inVehicleShelter: boolean;
    alertTier: number;
    seenEnteringCar: boolean;
  }): { hiddenFromCreatures: boolean; hiddenFromPolice: boolean; visibilityScale: number } {
    if (ctx.layer === 'interior') {
      return {
        hiddenFromCreatures: true,
        hiddenFromPolice: this.inWardrobe || ctx.alertTier < 4,
        visibilityScale: 0,
      };
    }
    this.inWardrobe = false;
    if (ctx.layer === 'sewer') {
      return { hiddenFromCreatures: true, hiddenFromPolice: ctx.alertTier < 4, visibilityScale: 0.1 };
    }

    if (ctx.inVehicleShelter) {
      return {
        hiddenFromCreatures: !ctx.seenEnteringCar,
        hiddenFromPolice: ctx.alertTier < 2 && !ctx.seenEnteringCar,
        visibilityScale: 0.15,
      };
    }

    const inBusShelter =
      Math.hypot(ctx.playerX - this.busShelterPos.x, ctx.playerZ - this.busShelterPos.z) < 3.0 &&
      ctx.isCrouching &&
      !ctx.flashlightOn;

    if (inBusShelter) {
      return { hiddenFromCreatures: true, hiddenFromPolice: ctx.alertTier < 2, visibilityScale: 0.2 };
    }

    if (ctx.isCrouching && !ctx.flashlightOn) {
      return { hiddenFromCreatures: false, hiddenFromPolice: false, visibilityScale: 0.55 };
    }

    return { hiddenFromCreatures: false, hiddenFromPolice: false, visibilityScale: 1.0 };
  }
}
