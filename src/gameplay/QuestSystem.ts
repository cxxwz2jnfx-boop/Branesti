import type { EventBus } from '../core/EventBus';
import type { ItemId } from '../items/ItemDatabase';

export type QuestTemplate =
  | 'deliver'
  | 'photo_subject'
  | 'explore_district'
  | 'restore_power'
  | 'ward_safehouse'
  | 'scavenge_trunks'
  | 'hunt_entity'
  | 'sewer_recon'
  | 'talk_witness'
  | 'survive_eclipse';

export type QuestFaction = 'localnici' | 'politie' | 'contrabandisti' | 'presa';

export interface SideQuestDef {
  id: string;
  template: QuestTemplate;
  titleRo: string;
  giverRo: string;
  descRo: string;
  targetCount: number;
  matchKey?: string;
  rewardLei: number;
  rewardXp: number;
  rewardItem?: ItemId;
  faction: QuestFaction;
  factionRep: number;
}

export const SIDE_QUESTS: SideQuestDef[] = [
  // 1. deliver (3)
  { id: 'q_01', template: 'deliver', titleRo: 'Baterii pentru Stația 104.7', giverRo: 'Tănăsescu David', descRo: 'Strange 2 baterii AA pentru stația radio din Parcul Brănești.', targetCount: 2, matchKey: 'baterie_aa', rewardLei: 65, rewardXp: 60, faction: 'localnici', factionRep: 12 },
  { id: 'q_02', template: 'deliver', titleRo: 'Pachet Medical la Magazin', giverRo: 'Neagu Andrei', descRo: 'Obtine 2 bandaje sterile pentru supraviețuitorii de pe DN3.', targetCount: 2, matchKey: 'bandaj', rewardLei: 70, rewardXp: 65, faction: 'localnici', factionRep: 12 },
  { id: 'q_03', template: 'deliver', titleRo: 'Sare Sfințită la Biserica', giverRo: 'Anton Teodor', descRo: 'Aduna 2 pungi de sare pentru ritualul de protecție.', targetCount: 2, matchKey: 'sare', rewardLei: 75, rewardXp: 70, rewardItem: 'apa_sfintita', faction: 'localnici', factionRep: 15 },
  // 2. photo_subject (4)
  { id: 'q_04', template: 'photo_subject', titleRo: 'Dovada Vizuală: Pândarul', giverRo: 'Mihai Postolache', descRo: 'Fotografiază-l pe Oliver Varga Leonard cu camera DSLR.', targetCount: 1, matchKey: 'pandar', rewardLei: 140, rewardXp: 120, faction: 'presa', factionRep: 22 },
  { id: 'q_05', template: 'photo_subject', titleRo: 'Spiritele Lacului in IR', giverRo: 'Chirea Radu', descRo: 'Prinde Ielele sau Doamna Alba pe Lacul Pustnicu in modul IR [N].', targetCount: 1, matchKey: 'iele', rewardLei: 130, rewardXp: 110, faction: 'presa', factionRep: 20 },
  { id: 'q_06', template: 'photo_subject', titleRo: 'Arhiva Foto: Halta CFR', giverRo: 'Manceriu Alex', descRo: 'Fotografiază Halta Brănești-Sat sau Trenul Fantoma.', targetCount: 1, matchKey: 'halta', rewardLei: 85, rewardXp: 75, faction: 'presa', factionRep: 14 },
  { id: 'q_07', template: 'photo_subject', titleRo: 'Fata Ascunsă a Dublurii', giverRo: 'Abujohar Victor', descRo: 'Demasca și fotografiază o Dublura in modul IR.', targetCount: 1, matchKey: 'dublura', rewardLei: 135, rewardXp: 115, faction: 'presa', factionRep: 20 },
  // 3. explore_district (4)
  { id: 'q_08', template: 'explore_district', titleRo: 'Recunoastere Zona Liceelor', giverRo: 'Gherman David', descRo: 'Explorează campusul Colegiului Silvic și Liceului Cezar Nicolau.', targetCount: 1, matchKey: 'LICEELOR', rewardLei: 55, rewardXp: 50, faction: 'localnici', factionRep: 10 },
  { id: 'q_09', template: 'explore_district', titleRo: 'Turnul din Pădurea Pustnicu', giverRo: 'Chirea Radu', descRo: 'Ajungi la Cantonul Silvic și inspecteaza perimetrul pădurii.', targetCount: 1, matchKey: 'CANTON', rewardLei: 90, rewardXp: 85, faction: 'localnici', factionRep: 15 },
  { id: 'q_10', template: 'explore_district', titleRo: 'Traversarea Podului Pustnicu', giverRo: 'Mircea Cimpoeaș', descRo: 'Verifică starea podului pietonal peste Lacul Pustnicu.', targetCount: 1, matchKey: 'PODUL', rewardLei: 60, rewardXp: 55, faction: 'localnici', factionRep: 10 },
  { id: 'q_11', template: 'explore_district', titleRo: 'Perimetrul Primăriei', giverRo: 'Mihai Postolache', descRo: 'Inspecteaza piata Primăriei și avizierul oficial.', targetCount: 1, matchKey: 'PRIMARIA', rewardLei: 55, rewardXp: 50, faction: 'politie', factionRep: 12 },
  // 4. restore_power (3)
  { id: 'q_12', template: 'restore_power', titleRo: 'Aprinde Strada Centrală', giverRo: 'Abujohar Victor', descRo: 'Reporneste un generator sau panou electric în Brăneșți.', targetCount: 1, rewardLei: 95, rewardXp: 85, faction: 'localnici', factionRep: 14 },
  { id: 'q_13', template: 'restore_power', titleRo: 'Rețeaua de Iluminat', giverRo: 'Mihai Postolache', descRo: 'Stabilizează 2 panouri sau generatoare pentru patrulele 112.', targetCount: 2, rewardLei: 150, rewardXp: 130, faction: 'politie', factionRep: 18 },
  { id: 'q_14', template: 'restore_power', titleRo: 'Curent la Marginea Parcului', giverRo: 'Mircea Cimpoeaș', descRo: 'Reporneste curentul in sectorul central.', targetCount: 1, rewardLei: 80, rewardXp: 70, faction: 'localnici', factionRep: 12 },
  // 5. ward_safehouse (3)
  { id: 'q_15', template: 'ward_safehouse', titleRo: 'Adăpost Sigur în Brăneșți', giverRo: 'Anton Teodor', descRo: 'Stabileste o Casă Sigură ca ACASĂ (HOME) sau protejează o casa.', targetCount: 1, rewardLei: 90, rewardXp: 80, faction: 'localnici', factionRep: 14 },
  { id: 'q_16', template: 'ward_safehouse', titleRo: 'Cerc de Protecție', giverRo: 'Anton Teodor', descRo: 'Deseneaza 2 cercuri de sare sau aprinde tămâie in teren.', targetCount: 2, rewardLei: 85, rewardXp: 75, faction: 'localnici', factionRep: 14 },
  { id: 'q_17', template: 'ward_safehouse', titleRo: 'Fortăreață Nocturnă', giverRo: 'Tănăsescu David', descRo: 'Instalează 2 upgrade-uri la baza ta ACASĂ.', targetCount: 2, rewardLei: 145, rewardXp: 125, faction: 'localnici', factionRep: 18 },
  // 6. scavenge_trunks (3)
  { id: 'q_18', template: 'scavenge_trunks', titleRo: 'Recuperare de pe Strada', giverRo: 'Baroian Sergiu', descRo: 'Forțează și verifică portbagajul a 2 mașini abandonate.', targetCount: 2, rewardLei: 110, rewardXp: 90, faction: 'contrabandisti', factionRep: 16 },
  { id: 'q_19', template: 'scavenge_trunks', titleRo: 'Piese pentru Dacia Logan', giverRo: 'Cărăușu Stefanno', descRo: 'Recuperează provizii din 4 portbagaje abandonate în comună.', targetCount: 4, rewardLei: 175, rewardXp: 140, rewardItem: 'piese_upgrade', faction: 'contrabandisti', factionRep: 22 },
  { id: 'q_20', template: 'scavenge_trunks', titleRo: 'Stocul Contrabandistilor', giverRo: 'Bejenaru Andreea', descRo: 'Deschide 3 lazi sau seifuri de provizii pe harta.', targetCount: 3, rewardLei: 130, rewardXp: 110, faction: 'contrabandisti', factionRep: 18 },
  // 7. hunt_entity (3)
  { id: 'q_21', template: 'hunt_entity', titleRo: 'Curatarea Străzilor', giverRo: 'Mihai Postolache', descRo: 'Elimină 2 entitati ostile care ameninta patrulele.', targetCount: 2, rewardLei: 140, rewardXp: 120, rewardItem: 'munitie_9mm', faction: 'politie', factionRep: 20 },
  { id: 'q_22', template: 'hunt_entity', titleRo: 'Vanatoare în Pustnicu', giverRo: 'Chirea Radu', descRo: 'Alungă sau elimină 3 creaturi nocturne din Brănești.', targetCount: 3, rewardLei: 190, rewardXp: 160, rewardItem: 'piese_upgrade', faction: 'politie', factionRep: 24 },
  { id: 'q_23', template: 'hunt_entity', titleRo: 'Bariera de la Halta', giverRo: 'Connect-R', descRo: 'Elimină 1 amenințare grea sau 5 creaturi in total.', targetCount: 5, rewardLei: 240, rewardXp: 210, rewardItem: 'munitie_ar', faction: 'localnici', factionRep: 25 },
  // 8. sewer_recon (2)
  { id: 'q_24', template: 'sewer_recon', titleRo: 'Subteranul Brăneștiului', giverRo: 'Miron Constantin', descRo: 'Coboară printr-o gura de canal și verifică tunelurile.', targetCount: 1, rewardLei: 105, rewardXp: 95, faction: 'contrabandisti', factionRep: 16 },
  { id: 'q_25', template: 'sewer_recon', titleRo: 'Cartografiere Canalizare', giverRo: 'Dragne Mihai', descRo: 'Folosește 2 guri de canal diferite pentru rute rapide.', targetCount: 2, rewardLei: 155, rewardXp: 130, faction: 'contrabandisti', factionRep: 20 },
  // 9. talk_witness (3)
  { id: 'q_26', template: 'talk_witness', titleRo: 'Rețeaua de Martori', giverRo: 'Tănăsescu David', descRo: 'Vorbește cu 4 localnici numiti din Brănești.', targetCount: 4, rewardLei: 85, rewardXp: 80, faction: 'localnici', factionRep: 15 },
  { id: 'q_27', template: 'talk_witness', titleRo: 'Contactele Strazii', giverRo: 'Bonta Patrick', descRo: 'Discuta cu 8 supraviețuitori și contrabandiști din comuna.', targetCount: 8, rewardLei: 150, rewardXp: 135, faction: 'contrabandisti', factionRep: 20 },
  { id: 'q_28', template: 'talk_witness', titleRo: 'Interviu Complet in Carantina', giverRo: 'Gherman David', descRo: 'Aduna marturii de la 12 personaje distincte din Brănești.', targetCount: 12, rewardLei: 220, rewardXp: 200, faction: 'presa', factionRep: 28 },
  // 10. survive_eclipse (2)
  { id: 'q_29', template: 'survive_eclipse', titleRo: 'Prima Săptămână in Cordon', giverRo: 'Mihai Postolache', descRo: 'Supraviețuiește până la Ziua 7 în Brăneșți.', targetCount: 7, rewardLei: 210, rewardXp: 190, faction: 'politie', factionRep: 25 },
  { id: 'q_30', template: 'survive_eclipse', titleRo: 'Veteran al Eclipsei', giverRo: 'Connect-R', descRo: 'Supraviețuiește 15 zile in Mod Infinit (fără să renunti!).', targetCount: 15, rewardLei: 380, rewardXp: 320, rewardItem: 'piese_upgrade', faction: 'localnici', factionRep: 35 },
];

export interface QuestSaveState {
  progress: Record<string, number>;
  completed: string[];
}

export class QuestSystem {
  public progress: Record<string, number> = {};
  public completed = new Set<string>();

  constructor(
    private bus: EventBus,
    private onReward?: (q: SideQuestDef) => void
  ) {}

  public reset(): void {
    this.progress = {};
    this.completed.clear();
  }

  public recordProgress(template: QuestTemplate, amount = 1, matchKey?: string, absolute = false): void {
    const keyUpper = matchKey?.toUpperCase() ?? '';
    for (const q of SIDE_QUESTS) {
      if (q.template !== template || this.completed.has(q.id)) continue;
      if (q.matchKey && (!matchKey || !keyUpper.includes(q.matchKey.toUpperCase()))) continue;
      const prev = this.progress[q.id] ?? 0;
      const next = absolute ? Math.max(prev, amount) : prev + amount;
      this.progress[q.id] = Math.min(q.targetCount, next);
      if (this.progress[q.id] >= q.targetCount) {
        this.completed.add(q.id);
        this.onReward?.(q);
        this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.6 });
        this.bus.emit('toast', {
          text: `Misiune Secundara Completă: "${q.titleRo}" (+${q.rewardLei} Lei, +${q.rewardXp} XP)`,
          kind: 'success',
        });
      }
    }
  }

  public getActiveQuests(): { def: SideQuestDef; current: number }[] {
    return SIDE_QUESTS.filter((q) => !this.completed.has(q.id)).map((def) => ({
      def,
      current: this.progress[def.id] ?? 0,
    }));
  }

  public getCompletedCount(): number {
    return this.completed.size;
  }

  public serialize(): QuestSaveState {
    return {
      progress: { ...this.progress },
      completed: Array.from(this.completed),
    };
  }

  public deserialize(state?: QuestSaveState): void {
    this.reset();
    if (!state) return;
    this.progress = { ...(state.progress ?? {}) };
    for (const id of state.completed ?? []) this.completed.add(id);
  }
}
