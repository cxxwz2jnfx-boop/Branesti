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
    titleRo: 'Grupul din Brănești',
    descRo: 'Vorbește cu cel puțin 3 supraviețuitori din comuna Brănești.',
    rewardRo: 'Deblochează: Geaca Piele Rubin & Par Roșcat-Cupru',
    icon: '01',
    target: 3,
  },
  {
    id: 'cerc_complet',
    titleRo: 'Cerc Complet',
    descRo: 'Stabileste legătură cu 5 supraviețuitori diferiți ai grupului.',
    rewardRo: 'Titlu de Supraviețuitor: Coordonator Brănești',
    icon: '02',
    target: 5,
  },
  {
    id: 'vanator_noptii',
    titleRo: 'Vânătorul Nopții',
    descRo: 'Elimină primul monstru cu Pistolul 9 mm, Pușca 12G sau Pușca AR.',
    rewardRo: 'Deblochează: Constituție "Musculos" (Build Atletic 3D)',
    icon: '03',
    target: 1,
  },
  {
    id: 'calibru_12',
    titleRo: 'Calibru 12',
    descRo: 'Găsește și trage cu Pușcă cu Alică 12G in noaptea din Brănești.',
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
    titleRo: 'Acasă în Brăneșți',
    descRo: 'Setează o Casă Sigură ca ACASĂ (HOME) si folosește Seiful Personal.',
    rewardRo: 'Deblochează: Geaca Camuflaj Silvic "Pustnicu"',
    icon: '06',
    target: 1,
  },
  {
    id: 'sparge_baloane',
    titleRo: 'Campionul Ancăi',
    descRo: 'Finalizează provocarea "Sparge Balonul cu Anca!" in Ora Specială.',
    rewardRo: 'Deblochează: Pălărie Detectiv Noir',
    icon: '07',
    target: 1,
  },
  {
    id: 'vanator_chioara',
    titleRo: 'Ochi de Sticlă',
    descRo: 'Fotografiază-o pe Chioara in Ora Specială cu camera DSLR.',
    rewardRo: 'Deblochează: Vizor Tactic Nocturn (NVG)',
    icon: '08',
    target: 1,
  },
  {
    id: 'aliat_112',
    titleRo: 'Prietenul Poliției',
    descRo: 'Sună la 112 pentru sprijin aliat sau atinge 30 Încredere Poliție.',
    rewardRo: 'Deblochează: Geaca Poliția Română & Sapca de Comisar',
    icon: '09',
    target: 1,
  },
  {
    id: 'spargatorul_postului',
    titleRo: 'Jaf la Rastelul Poliției',
    descRo: 'Fură armamentul din Rastelul Postului de Poliție.',
    rewardRo: 'Deblochează: Cagula Mascați SAS & Vesta Tactică',
    icon: '10',
    target: 1,
  },
  {
    id: 'mestesugar_pro',
    titleRo: 'Inginer de Teren',
    descRo: 'Realizeaza cel puțin 2 Upgrade-uri de echipament în Rucsac [I].',
    rewardRo: 'Deblochează: Mănuși Alb-Titan & Geaca Gri-Oțel',
    icon: '11',
    target: 2,
  },
  {
    id: 'supravietuitor_pana',
    titleRo: 'Lumina in Bezna',
    descRo: 'Supraviețuiește unei Nopți cu Pană de Curent sau 3 nopți în Brăneșți.',
    rewardRo: 'Deblochează: Geaca Alba "Arctic Ilfov" & Fular Auriu',
    icon: '12',
    target: 1,
  },
  {
    id: 'sofer_dn3',
    titleRo: 'Șofer de Logan pe DN3',
    descRo: 'Condu Dacia Logan IF 07 BRN peste 250 m pe străzile din Brănești.',
    rewardRo: 'Titlu de Supraviețuitor: Pilot de Carantina',
    icon: '13',
    target: 250,
  },
  {
    id: 'subteran_branesti',
    titleRo: 'Sub Străzile Brăneștiului',
    descRo: 'Coboară printr-o gura de canal in rețeaua subterană.',
    rewardRo: 'Titlu de Supraviețuitor: Umbra Canalizării',
    icon: '14',
    target: 1,
  },
  {
    id: 'anchetator_pustnicu',
    titleRo: 'Anchetatorul Pustnicu',
    descRo: 'Aduna cel puțin 4 dovezi autentice pentru Dosarul Pustnicu.',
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
    descRo: 'Finalizează oricare dintre cele 5 finaluri ale povestii din Brănești.',
    rewardRo: 'Insignă de Veteran: Supraviețuitor Confirmat',
    icon: '17',
    target: 1,
  },
  {
    id: 'client_fidel',
    titleRo: 'Client Fidel la Cimpoeaș',
    descRo: 'Cumpără sau vinde provizii cu Lei la Magazinul lui Mircea Cimpoeaș.',
    rewardRo: 'Titlu de Supraviețuitor: Negustor de Carantina',
    icon: '18',
    target: 1,
  },
  {
    id: 'bilet_amsterdam',
    titleRo: 'Bilet spre Amsterdam',
    descRo: 'Întâlnește-l pe Connect-R la Gara Brănești-Sat și fumează un Joint "Amsterdam".',
    rewardRo: 'Titlu de Supraviețuitor: Pasager de Peron',
    icon: '19',
    target: 1,
  },
  {
    id: 'muma_padurii_codex',
    titleRo: 'Umbra din Pustnicu',
    descRo: 'Fotografiază sau alungă Muma Pădurii in Pădurea Pustnicu.',
    rewardRo: 'Codex Folclor: Fisa Muma Pădurii + 50 XP',
    icon: '20',
    target: 1,
  },
  {
    id: 'corbi_risipiti',
    titleRo: 'Stol Risipit',
    descRo: 'Împrăștie stolul de Corbi cu blițul DSLR sau un foc de arma.',
    rewardRo: 'Codex Folclor: Fisa Corbii + 50 XP',
    icon: '21',
    target: 1,
  },
  {
    id: 'dublura_demascata',
    titleRo: 'Fără Chip',
    descRo: 'Demasca o Dublura folosind modul IR al camerei DSLR.',
    rewardRo: 'Codex Folclor: Fisa Dublura + 60 XP',
    icon: '22',
    target: 1,
  },
  {
    id: 'doamna_alba_pod',
    titleRo: 'Spectrul Podului',
    descRo: 'Documentează Doamna Alba lângă Podul și Lacul Pustnicu.',
    rewardRo: 'Codex Folclor: Fisa Doamna Alba + 60 XP',
    icon: '23',
    target: 1,
  },
  {
    id: 'sobolanii_canal',
    titleRo: 'Curățire Subterană',
    descRo: 'Respinge un roi de Șobolani in rețeaua de canalizare.',
    rewardRo: 'Codex Folclor: Fisa Șobolanii + 50 XP',
    icon: '24',
    target: 1,
  },
  {
    id: 'capcaun_cordon',
    titleRo: 'Colosul Nopții',
    descRo: 'Înfruntă sau fotografiază Căpcăunul pe străzile Brăneștiului.',
    rewardRo: 'Codex Folclor: Fisa Căpcăunul + 75 XP',
    icon: '25',
    target: 1,
  },
  {
    id: 'bestiar_complet',
    titleRo: 'Enciclopedia Groazei',
    descRo: 'Descoperire completă: toate cele 11 entitati din Bestiarul Brănești.',
    rewardRo: 'Titlu de Supraviețuitor: Cronicar de Eclipsă',
    icon: '26',
    target: 11,
  },
  {
    id: 'misiuni_10',
    titleRo: 'Om de Baza in Comuna',
    descRo: 'Finalizează 10 misiuni secundare pentru locuitorii din Brănești.',
    rewardRo: 'Bonus Reputație Localnici +15 & +100 XP',
    icon: '27',
    target: 10,
  },
  {
    id: 'misiuni_30',
    titleRo: 'Stalpul Brăneștiului',
    descRo: 'Finalizează toate cele 30 de misiuni secundare din comuna.',
    rewardRo: 'Titlu de Supraviețuitor: Erou al Ilfovului',
    icon: '28',
    target: 30,
  },
  {
    id: 'fotojurnalist_elite',
    titleRo: 'Obiectiv de Teren',
    descRo: 'Îndeplinește 6 contracte foto DSLR pentru presa independentă.',
    rewardRo: 'Bonus Reputație Presa +20 & +120 XP',
    icon: '29',
    target: 6,
  },
  {
    id: 'contracte_complete',
    titleRo: 'Premiul Pulitzer de Ilfov',
    descRo: 'Îndeplinește toate cele 12 contracte foto DSLR din Brănești.',
    rewardRo: 'Titlu de Supraviețuitor: Maestru Fotojurnalist',
    icon: '30',
    target: 12,
  },
  {
    id: 'vanator_anomalii_10',
    titleRo: 'Spectru Infraroșu',
    descRo: 'Captureaza 10 anomalii invizibile cu filtrul IR sau blițul Xenon.',
    rewardRo: 'Bonus +150 XP & +15 Credibilitate Presa',
    icon: '31',
    target: 10,
  },
  {
    id: 'anomalii_complete',
    titleRo: 'Toate Semnele Eclipsei',
    descRo: 'Captureaza toate cele 20 de anomalii ascunse din cartierele Brăneștiului.',
    rewardRo: 'Titlu de Supraviețuitor: Cartograf al Umbrelor',
    icon: '32',
    target: 20,
  },
  {
    id: 'cetate_branesti',
    titleRo: 'Bază Fortificată',
    descRo: 'Instalează 6 îmbunătățiri in Casa ta ACASĂ (Home Base).',
    rewardRo: 'Bonus +100 XP & Rezistență Asediu',
    icon: '33',
    target: 6,
  },
  {
    id: 'fortareata_suprema',
    titleRo: 'Fortăreața din Ilfov',
    descRo: 'Finalizează toate cele 12 îmbunătățiri ale Casei ACASĂ.',
    rewardRo: 'Titlu de Supraviețuitor: Arhitect de Carantina',
    icon: '34',
    target: 12,
  },
  {
    id: 'aparator_asediu',
    titleRo: 'Nicio Breșă in Zid',
    descRo: 'Supraviețuiește la 3 Nopți de Asediu în casă ta ACASĂ.',
    rewardRo: 'Bonus +180 XP & +200 Lei',
    icon: '35',
    target: 3,
  },
  {
    id: 'maestru_atelier',
    titleRo: 'Meseriaș Complet',
    descRo: 'Fabrica 15 obiecte în Atelier, Bucătărie sau Stația Medicală.',
    rewardRo: 'Bonus +120 XP & Eficieta Crafting',
    icon: '36',
    target: 15,
  },
  {
    id: 'arhivar_30',
    titleRo: 'Memoria Comunei',
    descRo: 'Găsește 30 din cele 60 de obiecte de colectie (ziare, casete, relicve).',
    rewardRo: 'Bonus +150 XP & Arhiva Extinsă',
    icon: '37',
    target: 30,
  },
  {
    id: 'colector_60',
    titleRo: 'Arhiva Completă Pustnicu',
    descRo: 'Colecteaza toate cele 60 de piese ale arhivei din Brănești.',
    rewardRo: 'Titlu de Supraviețuitor: Păstrătorul Adevărului',
    icon: '38',
    target: 60,
  },
  {
    id: 'supravietuitor_14',
    titleRo: 'Două Săptămâni de Eclipsă',
    descRo: 'Rezistă 14 zile complete în comună Brănești.',
    rewardRo: 'Titlu de Supraviețuitor: Veteran de Carantina',
    icon: '39',
    target: 14,
  },
  {
    id: 'legenda_30',
    titleRo: 'Legenda din Brănești',
    descRo: 'Supraviețuiește 30 de zile sau atinge Nivelul 10 de Supraviețuitor.',
    rewardRo: 'Insignă Suprema: Legenda Dosarului Pustnicu',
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
