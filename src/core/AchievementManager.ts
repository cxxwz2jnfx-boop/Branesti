import type { EventBus } from './EventBus';

export type AchievementId =
  | 'primul_contact'
  | 'cerc_complet'
  | 'vanator_noptii'
  | 'calibru_12'
  | 'fara_mila_oliver'
  | 'acasa_dulce_acasa'
  | 'sparge_baloane'
  | 'vanator_chioara'
  | 'aliat_112'
  | 'spargatorul_postului'
  | 'mestesugar_pro'
  | 'supravietuitor_pana'
  | 'sofer_dn3'
  | 'subteran_branesti'
  | 'anchetator_pustnicu'
  | 'maestru_ora_speciala'
  | 'evadare_branesti'
  | 'client_fidel'
  | 'bilet_amsterdam'
  | 'muma_padurii_codex'
  | 'corbi_risipiti'
  | 'dublura_demascata'
  | 'doamna_alba_pod'
  | 'sobolanii_canal'
  | 'capcaun_cordon'
  | 'bestiar_complet'
  | 'misiuni_10'
  | 'misiuni_30'
  | 'fotojurnalist_elite'
  | 'contracte_complete'
  | 'vanator_anomalii_10'
  | 'anomalii_complete'
  | 'cetate_branesti'
  | 'fortareata_suprema'
  | 'aparator_asediu'
  | 'maestru_atelier'
  | 'arhivar_30'
  | 'colector_60'
  | 'supravietuitor_14'
  | 'legenda_30';

export interface AchievementDef {
  id: AchievementId;
  titleRo: string;
  descRo: string;
  rewardRo: string;
  icon: string;
  target: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'primul_contact',
    titleRo: 'Grupul din Branesti',
    descRo: 'Vorbeste cu cel putin 3 supravietuitori din comuna Branesti.',
    rewardRo: 'Deblocheaza: Geaca Piele Rubin & Par Roscat-Cupru',
    icon: '01',
    target: 3,
  },
  {
    id: 'cerc_complet',
    titleRo: 'Cerc Complet',
    descRo: 'Stabileste legatura cu 5 supravietuitori diferiti ai grupului.',
    rewardRo: 'Titlu de Supravietuitor: Coordonator Branesti',
    icon: '02',
    target: 5,
  },
  {
    id: 'vanator_noptii',
    titleRo: 'Vanatorul Noptii',
    descRo: 'Elimina primul monstru cu Pistolul 9 mm, Pusca 12G sau Pusca AR.',
    rewardRo: 'Deblocheaza: Constitutie "Musculos" (Build Atletic 3D)',
    icon: '03',
    target: 1,
  },
  {
    id: 'calibru_12',
    titleRo: 'Calibru 12',
    descRo: 'Gaseste si trage cu Pusca cu Alica 12G in noaptea din Branesti.',
    rewardRo: 'Deblocheaza: Manusi Tactice Nisip-Kevlar',
    icon: '04',
    target: 1,
  },
  {
    id: 'fara_mila_oliver',
    titleRo: 'Spaima lui Oliver',
    descRo: 'Alunga-l pe Oliver Varga Leonard cu arma sau blitul camerei DSLR.',
    rewardRo: 'Deblocheaza: Palton Lung Vanator (Trenchcoat) & Manusi Aurii',
    icon: '05',
    target: 1,
  },
  {
    id: 'acasa_dulce_acasa',
    titleRo: 'Acasa in Branesti',
    descRo: 'Seteaza o Casa Sigura ca ACASA (HOME) si foloseste Seiful Personal.',
    rewardRo: 'Deblocheaza: Geaca Camuflaj Silvic "Pustnicu"',
    icon: '06',
    target: 1,
  },
  {
    id: 'sparge_baloane',
    titleRo: 'Campionul Ancai',
    descRo: 'Finalizeaza provocarea "Sparge Balonul cu Anca!" in Ora Speciala.',
    rewardRo: 'Deblocheaza: Palarie Detectiv Noir',
    icon: '07',
    target: 1,
  },
  {
    id: 'vanator_chioara',
    titleRo: 'Ochi de Sticla',
    descRo: 'Fotografiaza-o pe Chioara in Ora Speciala cu camera DSLR.',
    rewardRo: 'Deblocheaza: Vizor Tactic Nocturn (NVG)',
    icon: '08',
    target: 1,
  },
  {
    id: 'aliat_112',
    titleRo: 'Prietenul Politiei',
    descRo: 'Suna la 112 pentru sprijin aliat sau atinge 30 Incredere Politie.',
    rewardRo: 'Deblocheaza: Geaca Politia Romana & Sapca de Comisar',
    icon: '09',
    target: 1,
  },
  {
    id: 'spargatorul_postului',
    titleRo: 'Jaf la Rastelul Politiei',
    descRo: 'Fura armamentul din Rastelul Postului de Politie.',
    rewardRo: 'Deblocheaza: Cagula Mascati SAS & Vesta Tactica',
    icon: '10',
    target: 1,
  },
  {
    id: 'mestesugar_pro',
    titleRo: 'Inginer de Teren',
    descRo: 'Realizeaza cel putin 2 Upgrade-uri de echipament in Rucsac [I].',
    rewardRo: 'Deblocheaza: Manusi Alb-Titan & Geaca Gri-Otel',
    icon: '11',
    target: 2,
  },
  {
    id: 'supravietuitor_pana',
    titleRo: 'Lumina in Bezna',
    descRo: 'Supravietuieste unei Nopti cu Pana de Curent sau 3 nopti in Branesti.',
    rewardRo: 'Deblocheaza: Geaca Alba "Arctic Ilfov" & Fular Auriu',
    icon: '12',
    target: 1,
  },
  {
    id: 'sofer_dn3',
    titleRo: 'Sofer de Logan pe DN3',
    descRo: 'Condu Dacia Logan IF 07 BRN peste 250 m pe strazile din Branesti.',
    rewardRo: 'Titlu de Supravietuitor: Pilot de Carantina',
    icon: '13',
    target: 250,
  },
  {
    id: 'subteran_branesti',
    titleRo: 'Sub Strazile Branestiului',
    descRo: 'Coboara printr-o gura de canal in reteaua subterana.',
    rewardRo: 'Titlu de Supravietuitor: Umbra Canalizarii',
    icon: '14',
    target: 1,
  },
  {
    id: 'anchetator_pustnicu',
    titleRo: 'Anchetatorul Pustnicu',
    descRo: 'Aduna cel putin 4 dovezi autentice pentru Dosarul Pustnicu.',
    rewardRo: 'Titlu de Supravietuitor: Arhivist Ilfov',
    icon: '15',
    target: 4,
  },
  {
    id: 'maestru_ora_speciala',
    titleRo: 'Stapanul Orei Speciale',
    descRo: 'Finalizeaza 3 provocari diferite din Ora Speciala intr-o singura lume.',
    rewardRo: 'Titlu de Supravietuitor: Vanator de Anomalii',
    icon: '16',
    target: 3,
  },
  {
    id: 'evadare_branesti',
    titleRo: 'Dincolo de Cordon',
    descRo: 'Finalizeaza oricare dintre cele 5 finaluri ale povestii din Branesti.',
    rewardRo: 'Insigna de Veteran: Supravietuitor Confirmat',
    icon: '17',
    target: 1,
  },
  {
    id: 'client_fidel',
    titleRo: 'Client Fidel la Cimpoeas',
    descRo: 'Cumpara sau vinde provizii cu Lei la Magazinul lui Mircea Cimpoeas.',
    rewardRo: 'Titlu de Supravietuitor: Negustor de Carantina',
    icon: '18',
    target: 1,
  },
  {
    id: 'bilet_amsterdam',
    titleRo: 'Bilet spre Amsterdam',
    descRo: 'Intalneste-l pe Connect-R la Gara Branesti-Sat si fumeaza un Joint "Amsterdam".',
    rewardRo: 'Titlu de Supravietuitor: Pasager de Peron',
    icon: '19',
    target: 1,
  },
  {
    id: 'muma_padurii_codex',
    titleRo: 'Umbra din Pustnicu',
    descRo: 'Fotografiaza sau alunga Muma Padurii in Padurea Pustnicu.',
    rewardRo: 'Codex Folclor: Fisa Muma Padurii + 50 XP',
    icon: '20',
    target: 1,
  },
  {
    id: 'corbi_risipiti',
    titleRo: 'Stol Risipit',
    descRo: 'Imprastie stolul de Corbi cu blitul DSLR sau un foc de arma.',
    rewardRo: 'Codex Folclor: Fisa Corbii + 50 XP',
    icon: '21',
    target: 1,
  },
  {
    id: 'dublura_demascata',
    titleRo: 'Fara Chip',
    descRo: 'Demasca o Dublura folosind modul IR al camerei DSLR.',
    rewardRo: 'Codex Folclor: Fisa Dublura + 60 XP',
    icon: '22',
    target: 1,
  },
  {
    id: 'doamna_alba_pod',
    titleRo: 'Spectrul Podului',
    descRo: 'Documenteaza Doamna Alba langa Podul si Lacul Pustnicu.',
    rewardRo: 'Codex Folclor: Fisa Doamna Alba + 60 XP',
    icon: '23',
    target: 1,
  },
  {
    id: 'sobolanii_canal',
    titleRo: 'Curatire Subterana',
    descRo: 'Respinge un roi de Sobolani in reteaua de canalizare.',
    rewardRo: 'Codex Folclor: Fisa Sobolanii + 50 XP',
    icon: '24',
    target: 1,
  },
  {
    id: 'capcaun_cordon',
    titleRo: 'Colosul Noptii',
    descRo: 'Infrunta sau fotografiaza Capcaunul pe strazile Branestiului.',
    rewardRo: 'Codex Folclor: Fisa Capcaunul + 75 XP',
    icon: '25',
    target: 1,
  },
  {
    id: 'bestiar_complet',
    titleRo: 'Enciclopedia Groazei',
    descRo: 'Descoperire completa: toate cele 11 entitati din Bestiarul Branesti.',
    rewardRo: 'Titlu de Supravietuitor: Cronicar de Eclipsa',
    icon: '26',
    target: 11,
  },
  {
    id: 'misiuni_10',
    titleRo: 'Om de Baza in Comuna',
    descRo: 'Finalizeaza 10 misiuni secundare pentru locuitorii din Branesti.',
    rewardRo: 'Bonus Reputatie Localnici +15 & +100 XP',
    icon: '27',
    target: 10,
  },
  {
    id: 'misiuni_30',
    titleRo: 'Stalpul Branestiului',
    descRo: 'Finalizeaza toate cele 30 de misiuni secundare din comuna.',
    rewardRo: 'Titlu de Supravietuitor: Erou al Ilfovului',
    icon: '28',
    target: 30,
  },
  {
    id: 'fotojurnalist_elite',
    titleRo: 'Obiectiv de Teren',
    descRo: 'Indeplineste 6 contracte foto DSLR pentru presa independenta.',
    rewardRo: 'Bonus Reputatie Presa +20 & +120 XP',
    icon: '29',
    target: 6,
  },
  {
    id: 'contracte_complete',
    titleRo: 'Premiul Pulitzer de Ilfov',
    descRo: 'Indeplineste toate cele 12 contracte foto DSLR din Branesti.',
    rewardRo: 'Titlu de Supravietuitor: Maestru Fotojurnalist',
    icon: '30',
    target: 12,
  },
  {
    id: 'vanator_anomalii_10',
    titleRo: 'Spectru Infrarosu',
    descRo: 'Captureaza 10 anomalii invizibile cu filtrul IR sau blitul Xenon.',
    rewardRo: 'Bonus +150 XP & +15 Credibilitate Presa',
    icon: '31',
    target: 10,
  },
  {
    id: 'anomalii_complete',
    titleRo: 'Toate Semnele Eclipsei',
    descRo: 'Captureaza toate cele 20 de anomalii ascunse din cartierele Branestiului.',
    rewardRo: 'Titlu de Supravietuitor: Cartograf al Umbrelor',
    icon: '32',
    target: 20,
  },
  {
    id: 'cetate_branesti',
    titleRo: 'Baza Fortificata',
    descRo: 'Instaleaza 6 imbunatatiri in Casa ta ACASA (Home Base).',
    rewardRo: 'Bonus +100 XP & Rezistenta Asediu',
    icon: '33',
    target: 6,
  },
  {
    id: 'fortareata_suprema',
    titleRo: 'Fortareata din Ilfov',
    descRo: 'Finalizeaza toate cele 12 imbunatatiri ale Casei ACASA.',
    rewardRo: 'Titlu de Supravietuitor: Arhitect de Carantina',
    icon: '34',
    target: 12,
  },
  {
    id: 'aparator_asediu',
    titleRo: 'Nicio Brese in Zid',
    descRo: 'Supravietuieste la 3 Nopti de Asediu in casa ta ACASA.',
    rewardRo: 'Bonus +180 XP & +200 Lei',
    icon: '35',
    target: 3,
  },
  {
    id: 'maestru_atelier',
    titleRo: 'Meserias Complet',
    descRo: 'Fabrica 15 obiecte in Atelier, Bucatarie sau Statia Medicala.',
    rewardRo: 'Bonus +120 XP & Eficieta Crafting',
    icon: '36',
    target: 15,
  },
  {
    id: 'arhivar_30',
    titleRo: 'Memoria Comunei',
    descRo: 'Gaseste 30 din cele 60 de obiecte de colectie (ziare, casete, relicve).',
    rewardRo: 'Bonus +150 XP & Arhiva Extinsa',
    icon: '37',
    target: 30,
  },
  {
    id: 'colector_60',
    titleRo: 'Arhiva Completa Pustnicu',
    descRo: 'Colecteaza toate cele 60 de piese ale arhivei din Branesti.',
    rewardRo: 'Titlu de Supravietuitor: Pastratorul Adevarului',
    icon: '38',
    target: 60,
  },
  {
    id: 'supravietuitor_14',
    titleRo: 'Doua Saptamani de Eclipsa',
    descRo: 'Rezista 14 zile complete in comuna Branesti.',
    rewardRo: 'Titlu de Supravietuitor: Veteran de Carantina',
    icon: '39',
    target: 14,
  },
  {
    id: 'legenda_30',
    titleRo: 'Legenda din Branesti',
    descRo: 'Supravietuieste 30 de zile sau atinge Nivelul 10 de Supravietuitor.',
    rewardRo: 'Insigna Suprema: Legenda Dosarului Pustnicu',
    icon: '40',
    target: 30,
  },
];

interface StoredAchievementState {
  unlocked: AchievementId[];
  progress: Partial<Record<AchievementId, number>>;
}

const STORAGE_KEY = 'branesti_achievements_v1';

/**
 * Persistent global achievement tracker shared across all 3 save worlds.
 * Unlocks 3D survivor builds, outfits, headgear, and color swatches in CharacterCreatorUI.
 */
export class AchievementManager {
  private unlocked = new Set<AchievementId>();
  private progress: Partial<Record<AchievementId, number>> = {};

  constructor(private bus?: EventBus) {
    this.load();
  }

  public isUnlocked(id: AchievementId): boolean {
    return this.unlocked.has(id);
  }

  public getProgress(id: AchievementId): number {
    return this.progress[id] ?? (this.unlocked.has(id) ? this.getDef(id)?.target ?? 1 : 0);
  }

  public getDef(id: AchievementId): AchievementDef | undefined {
    return ACHIEVEMENTS.find((a) => a.id === id);
  }

  public getAllStatus(): { def: AchievementDef; unlocked: boolean; progress: number }[] {
    return ACHIEVEMENTS.map((def) => ({
      def,
      unlocked: this.unlocked.has(def.id),
      progress: Math.min(def.target, this.getProgress(def.id)),
    }));
  }

  public getUnlockedCount(): number {
    return this.unlocked.size;
  }

  public getTotalCount(): number {
    return ACHIEVEMENTS.length;
  }

  public recordProgress(id: AchievementId, absoluteOrIncrement: number, isAbsolute = false): boolean {
    const def = this.getDef(id);
    if (!def) return false;
    const prev = this.progress[id] ?? 0;
    const next = isAbsolute ? Math.max(prev, absoluteOrIncrement) : prev + absoluteOrIncrement;
    this.progress[id] = next;

    if (!this.unlocked.has(id) && next >= def.target) {
      this.unlocked.add(id);
      this.save();
      this.bus?.emit('sfxTrigger', { id: 'event_win', volume: 0.85 });
      this.bus?.emit('toast', {
        text: `REALIZARE DEBLOCATA [${def.icon}]: ${def.titleRo} — ${def.rewardRo}`,
        kind: 'success',
      });
      return true;
    }
    this.save();
    return false;
  }

  public unlock(id: AchievementId): boolean {
    const def = this.getDef(id);
    if (!def) return false;
    return this.recordProgress(id, def.target, true);
  }

  public unlockAllForTest(): void {
    for (const a of ACHIEVEMENTS) {
      this.unlocked.add(a.id);
      this.progress[a.id] = a.target;
    }
    this.save();
  }

  private save(): void {
    try {
      const payload: StoredAchievementState = {
        unlocked: Array.from(this.unlocked),
        progress: this.progress,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues
    }
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<StoredAchievementState>;
      if (Array.isArray(parsed.unlocked)) {
        for (const id of parsed.unlocked) this.unlocked.add(id);
      }
      if (parsed.progress && typeof parsed.progress === 'object') {
        this.progress = { ...parsed.progress };
      }
    } catch {
      // Ignore corrupt storage
    }
  }
}
