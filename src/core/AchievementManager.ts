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
  | 'bilet_amsterdam';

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
    titleRo: 'Grupul din Brănești',
    descRo: 'Vorbește cu cel puțin 3 supraviețuitori din comuna Brănești.',
    rewardRo: 'Deblochează: Geacă Piele Rubin & Păr Roșcat-Cupru',
    icon: '01',
    target: 3,
  },
  {
    id: 'cerc_complet',
    titleRo: 'Cerc Complet',
    descRo: 'Stabilește legătura cu 5 supraviețuitori diferiți ai grupului.',
    rewardRo: 'Titlu de Supraviețuitor: Coordonator Brănești',
    icon: '02',
    target: 5,
  },
  {
    id: 'vanator_noptii',
    titleRo: 'Vânătorul Nopții',
    descRo: 'Elimină primul monstru cu Pistolul 9 mm, Pușca 12G sau Pușca AR.',
    rewardRo: 'Deblochează: Constituție „Musculos” (Build Atletic 3D)',
    icon: '03',
    target: 1,
  },
  {
    id: 'calibru_12',
    titleRo: 'Calibru 12',
    descRo: 'Găsește și trage cu Pușca cu Alică 12G în noaptea din Brănești.',
    rewardRo: 'Deblochează: Mănuși Tactice Nisip-Kevlar',
    icon: '04',
    target: 1,
  },
  {
    id: 'fara_mila_oliver',
    titleRo: 'Spaima lui Oliver',
    descRo: 'Alungă-l pe Oliver Varga Leonard cu arma sau blițul camerei DSLR.',
    rewardRo: 'Deblochează: Palton Lung Vânător (Trenchcoat) & Mănuși Aurii',
    icon: '05',
    target: 1,
  },
  {
    id: 'acasa_dulce_acasa',
    titleRo: 'Acasă în Brănești',
    descRo: 'Setează o Casă Sigură ca ACASĂ (HOME) și folosește Seiful Personal.',
    rewardRo: 'Deblochează: Geacă Camuflaj Silvic „Pustnicu”',
    icon: '06',
    target: 1,
  },
  {
    id: 'sparge_baloane',
    titleRo: 'Campionul Ancăi',
    descRo: 'Finalizează provocarea „Sparge Balonul cu Anca!” în Ora Specială.',
    rewardRo: 'Deblochează: Pălărie Detectiv Noir',
    icon: '07',
    target: 1,
  },
  {
    id: 'vanator_chioara',
    titleRo: 'Ochi de Sticlă',
    descRo: 'Fotografiază-o pe Chioara în Ora Specială cu camera DSLR.',
    rewardRo: 'Deblochează: Vizor Tactic Nocturn (NVG)',
    icon: '08',
    target: 1,
  },
  {
    id: 'aliat_112',
    titleRo: 'Prietenul Poliției',
    descRo: 'Sună la 112 pentru sprijin aliat sau atinge 30 Încredere Poliție.',
    rewardRo: 'Deblochează: Geacă Poliția Română & Șapcă de Comisar',
    icon: '09',
    target: 1,
  },
  {
    id: 'spargatorul_postului',
    titleRo: 'Jaf la Rastelul Poliției',
    descRo: 'Fură armamentul din Rastelul Postului de Poliție.',
    rewardRo: 'Deblochează: Cagulă Mascați SAS & Vestă Tactică',
    icon: '10',
    target: 1,
  },
  {
    id: 'mestesugar_pro',
    titleRo: 'Inginer de Teren',
    descRo: 'Realizează cel puțin 2 Upgrade-uri de echipament în Rucsac [I].',
    rewardRo: 'Deblochează: Mănuși Alb-Titan & Geacă Gri-Oțel',
    icon: '11',
    target: 2,
  },
  {
    id: 'supravietuitor_pana',
    titleRo: 'Lumină în Beznă',
    descRo: 'Supraviețuiește unei Nopți cu Pană de Curent sau 3 nopți în Brănești.',
    rewardRo: 'Deblochează: Geacă Albă „Arctic Ilfov” & Fular Auriu',
    icon: '12',
    target: 1,
  },
  {
    id: 'sofer_dn3',
    titleRo: 'Șofer de Logan pe DN3',
    descRo: 'Condu Dacia Logan IF 07 BRN peste 250 m pe străzile din Brănești.',
    rewardRo: 'Titlu de Supraviețuitor: Pilot de Carantină',
    icon: '13',
    target: 250,
  },
  {
    id: 'subteran_branesti',
    titleRo: 'Sub Străzile Brăneștiului',
    descRo: 'Coboară printr-o gură de canal în rețeaua subterană.',
    rewardRo: 'Titlu de Supraviețuitor: Umbra Canalizării',
    icon: '14',
    target: 1,
  },
  {
    id: 'anchetator_pustnicu',
    titleRo: 'Anchetatorul Pustnicu',
    descRo: 'Adună cel puțin 4 dovezi autentice pentru Dosarul Pustnicu.',
    rewardRo: 'Titlu de Supraviețuitor: Arhivist Ilfov',
    icon: '15',
    target: 4,
  },
  {
    id: 'maestru_ora_speciala',
    titleRo: 'Stăpânul Orei Speciale',
    descRo: 'Finalizează 3 provocări diferite din Ora Specială într-o singură lume.',
    rewardRo: 'Titlu de Supraviețuitor: Vânător de Anomalii',
    icon: '16',
    target: 3,
  },
  {
    id: 'evadare_branesti',
    titleRo: 'Dincolo de Cordon',
    descRo: 'Finalizează oricare dintre cele 5 finaluri ale poveștii din Brănești.',
    rewardRo: 'Insignă de Veteran: Supraviețuitor Confirmat',
    icon: '17',
    target: 1,
  },
  {
    id: 'client_fidel',
    titleRo: 'Client Fidel la Cimpoeaș',
    descRo: 'Cumpără sau vinde provizii cu Lei la Magazinul lui Mircea Cimpoeaș.',
    rewardRo: 'Titlu de Supraviețuitor: Negustor de Carantină',
    icon: '18',
    target: 1,
  },
  {
    id: 'bilet_amsterdam',
    titleRo: 'Bilet spre Amsterdam',
    descRo: 'Întâlnește-l pe Connect-R la Gara Brănești-Sat și fumează un Joint „Amsterdam”.',
    rewardRo: 'Titlu de Supraviețuitor: Pasager de Peron',
    icon: '19',
    target: 1,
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
        text: `REALIZARE DEBLOCATĂ [${def.icon}]: ${def.titleRo} — ${def.rewardRo}`,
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
