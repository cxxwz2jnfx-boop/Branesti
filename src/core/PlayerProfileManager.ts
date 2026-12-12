import type { AchievementId } from './AchievementManager';

export type PlayerPerkId = 'survivor' | 'scout' | 'tech' | 'marksman';
export type PlayerBodyBuild = 'slim' | 'normal' | 'heavy' | 'muscular';
export type PlayerHairStyle =
  | 'short'
  | 'beanie'
  | 'cap'
  | 'ponytail'
  | 'ushanka'
  | 'curly'
  | 'bob'
  | 'mohawk'
  | 'hood'
  | 'detective'
  | 'commissioner'
  | 'balaclava';
export type PlayerAccessory = 'none' | 'glasses' | 'aviator' | 'scarf' | 'nvg_visor';
export type PlayerOutfitStyle =
  | 'standard'
  | 'puffer'
  | 'leather_biker'
  | 'denim'
  | 'hoodie'
  | 'flannel'
  | 'parka'
  | 'bomber'
  | 'tracksuit'
  | 'trenchcoat'
  | 'police_tactical'
  | 'sas_armor';

export interface MainCharacterProfile {
  created: boolean;
  name: string;
  bodyBuild: PlayerBodyBuild;
  outfitStyle: PlayerOutfitStyle;
  skinColor: number;
  jacketColor: number;
  shirtColor: number;
  gloveColor: number;
  pantsColor: number;
  hairStyle: PlayerHairStyle;
  hairColor: number;
  accessory: PlayerAccessory;
  scarfColor: number;
  perk: PlayerPerkId;
}

export interface UnlockableOption<T> {
  id: T;
  label: string;
  unlockAchievement?: AchievementId;
}

export interface UnlockableColor {
  label: string;
  hex: number;
  unlockAchievement?: AchievementId;
}

const PROFILE_KEY = 'branesti_main_character_v1';

export const CHARACTER_PRESETS = {
  builds: [
    { id: 'slim' as const, label: 'Atletic' },
    { id: 'normal' as const, label: 'Normal' },
    { id: 'heavy' as const, label: 'Masiv' },
    { id: 'muscular' as const, label: 'Musculos ★', unlockAchievement: 'vanator_noptii' as const },
  ] as UnlockableOption<PlayerBodyBuild>[],
  outfits: [
    { id: 'standard' as const, label: 'Geaca Teren' },
    { id: 'puffer' as const, label: 'Geaca Matlasata' },
    { id: 'leather_biker' as const, label: 'Geaca Piele' },
    { id: 'denim' as const, label: 'Jacheta Blugi' },
    { id: 'hoodie' as const, label: 'Hanorac Urban' },
    { id: 'flannel' as const, label: 'Camasa Flanel' },
    { id: 'parka' as const, label: 'Parka Iarna' },
    { id: 'bomber' as const, label: 'Bomber Strada' },
    { id: 'tracksuit' as const, label: 'Trening Sport' },
    { id: 'trenchcoat' as const, label: 'Palton Vânător ★', unlockAchievement: 'fara_mila_oliver' as const },
    { id: 'police_tactical' as const, label: 'Uniforma Poliție ★', unlockAchievement: 'aliat_112' as const },
    { id: 'sas_armor' as const, label: 'Vesta SAS ★', unlockAchievement: 'spargatorul_postului' as const },
  ] as UnlockableOption<PlayerOutfitStyle>[],
  hairs: [
    { id: 'short' as const, label: 'Par Scurt' },
    { id: 'beanie' as const, label: 'Caciula' },
    { id: 'cap' as const, label: 'Sapca' },
    { id: 'ponytail' as const, label: 'Coada' },
    { id: 'ushanka' as const, label: 'Cusma' },
    { id: 'curly' as const, label: 'Carliontat' },
    { id: 'bob' as const, label: 'Bob Mediu' },
    { id: 'mohawk' as const, label: 'Creasta' },
    { id: 'hood' as const, label: 'Gluga' },
    { id: 'detective' as const, label: 'Detectiv ★', unlockAchievement: 'sparge_baloane' as const },
    { id: 'commissioner' as const, label: 'Comisar ★', unlockAchievement: 'aliat_112' as const },
    { id: 'balaclava' as const, label: 'Cagula SAS ★', unlockAchievement: 'spargatorul_postului' as const },
  ] as UnlockableOption<PlayerHairStyle>[],
  accessories: [
    { id: 'none' as const, label: 'Fara' },
    { id: 'scarf' as const, label: 'Fular' },
    { id: 'glasses' as const, label: 'Ochelari' },
    { id: 'aviator' as const, label: 'Aviator' },
    { id: 'nvg_visor' as const, label: 'Vizor NVG ★', unlockAchievement: 'vanator_chioara' as const },
  ] as UnlockableOption<PlayerAccessory>[],
  skins: [
    { label: 'Palid', hex: 0xe4c7ae },
    { label: 'Deschis', hex: 0xd9b89c },
    { label: 'Natural', hex: 0xcfa88b },
    { label: 'Masliniu', hex: 0xb68a69 },
    { label: 'Bronzat', hex: 0x94684a },
    { label: 'Inchis', hex: 0x6b4732 },
  ] as UnlockableColor[],
  jackets: [
    { label: 'Oliv Tactic', hex: 0x354836 },
    { label: 'Negru Nocturn', hex: 0x1d2129 },
    { label: 'Bleumarin', hex: 0x1f3352 },
    { label: 'Bordo', hex: 0x6e272e },
    { label: 'Maro Silvic', hex: 0x543928 },
    { label: 'Gri Urban', hex: 0x454d59 },
    { label: 'Kaki Militar', hex: 0x61593c },
    { label: 'Piele Rubin ★', hex: 0x9b1f2c, unlockAchievement: 'primul_contact' as const },
    { label: 'Camo Pustnicu ★', hex: 0x2c4f3b, unlockAchievement: 'acasa_dulce_acasa' as const },
    { label: 'Oțel Exo ★', hex: 0x5b6c7e, unlockAchievement: 'mestesugar_pro' as const },
    { label: 'Arctic Ilfov ★', hex: 0xcfd8e3, unlockAchievement: 'supravietuitor_pana' as const },
  ] as UnlockableColor[],
  gloves: [
    { label: 'Negre Tactice', hex: 0x1f2228 },
    { label: 'Piele Maro', hex: 0x4a3122 },
    { label: 'Oliv Militar', hex: 0x344233 },
    { label: 'Gri Kevlar', hex: 0x464e59 },
    { label: 'Visinii', hex: 0x5c2429 },
    { label: 'Aurii Vânător ★', hex: 0xc99c38, unlockAchievement: 'fara_mila_oliver' as const },
    { label: 'Nisip-Kevlar ★', hex: 0xa68e66, unlockAchievement: 'calibru_12' as const },
    { label: 'Alb-Titan ★', hex: 0xd0dae6, unlockAchievement: 'mestesugar_pro' as const },
  ] as UnlockableColor[],
  hairColors: [
    { label: 'Castaniu', hex: 0x36261c },
    { label: 'Negru', hex: 0x16171c },
    { label: 'Blond Închis', hex: 0x8f7149 },
    { label: 'Roscat', hex: 0x7a3822 },
    { label: 'Grizonant', hex: 0x737982 },
    { label: 'Caciula Kaki', hex: 0x3f4736 },
    { label: 'Cupru Aprins ★', hex: 0xa84324, unlockAchievement: 'primul_contact' as const },
  ] as UnlockableColor[],
  perks: [
    { id: 'survivor' as const, name: 'Supravietuitor', desc: '+20% vindecare medicală și start cu Bandaj + Conserva extra.' },
    { id: 'scout' as const, name: 'Cercetas', desc: '+18% regenerare Stamina si +8% viteza de alergare pe străzi.' },
    { id: 'tech' as const, name: 'Tehnician', desc: '-22% consum baterie lanterna si +3 Piese Upgrade la start.' },
    { id: 'marksman' as const, name: 'Tragator', desc: '+22% daune la Pistol, Pușca 12G și AR + muniție extra la start.' },
  ],
};

export function createDefaultProfile(): MainCharacterProfile {
  return {
    created: false,
    name: 'Supravietuitor',
    bodyBuild: 'normal',
    outfitStyle: 'standard',
    skinColor: 0xcfa88b,
    jacketColor: 0x354836,
    shirtColor: 0x2a303a,
    gloveColor: 0x1f2228,
    pantsColor: 0x202630,
    hairStyle: 'beanie',
    hairColor: 0x36261c,
    accessory: 'scarf',
    scarfColor: 0x7c2f2a,
    perk: 'survivor',
  };
}

/**
 * Persistent global Main Character manager - ONE customized survivor profile shared across all 3 save worlds
 */
export class PlayerProfileManager {
  private profile: MainCharacterProfile;

  constructor() {
    this.profile = this.load();
  }

  public get(): MainCharacterProfile {
    return { ...this.profile };
  }

  public hasCreatedProfile(): boolean {
    return this.profile.created;
  }

  public save(next: MainCharacterProfile): void {
    this.profile = {
      ...createDefaultProfile(),
      ...next,
      name: (next.name || 'Supravietuitor').trim().slice(0, 22) || 'Supravietuitor',
      created: true,
    };
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(this.profile));
    } catch {
      // Safe fallback
    }
  }

  private load(): MainCharacterProfile {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return createDefaultProfile();
      const parsed = JSON.parse(raw) as Partial<MainCharacterProfile>;
      return { ...createDefaultProfile(), ...parsed };
    } catch {
      return createDefaultProfile();
    }
  }
}
