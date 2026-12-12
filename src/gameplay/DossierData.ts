import { RO } from '../config/Strings_RO';

export type ClueId = keyof typeof RO.CLUES;

export interface ClueDefinition {
  id: ClueId;
  number: number;
  act: 1 | 2 | 3;
  titleRo: string;
  locationRo: string;
  hintRo: string;
  summaryRo: string;
  steps: [string, string, string];
  revealsManholes?: boolean;
}

export const DOSSIER_CLUES: ClueDefinition[] = [
  {
    id: 'clue_1',
    number: 1,
    act: 1,
    titleRo: RO.CLUES.clue_1.title,
    locationRo: RO.CLUES.clue_1.location,
    hintRo: RO.CLUES.clue_1.hint,
    summaryRo: RO.CLUES.clue_1.summary,
    steps: [
      'Vorbeste cu Tanasescu David in Parcul Branesti despre blocada de pe DN3.',
      'Localizeaza avizierul iluminat din fata Primariei Branesti.',
      'Recupereaza ordinul oficial si inregistreaza-l in Dosarul Pustnicu.',
    ],
  },
  {
    id: 'clue_2',
    number: 2,
    act: 1,
    titleRo: RO.CLUES.clue_2.title,
    locationRo: RO.CLUES.clue_2.location,
    hintRo: RO.CLUES.clue_2.hint,
    summaryRo: RO.CLUES.clue_2.summary,
    steps: [
      'Afla de la Neagu Andrei unde a fost ascuns DVR-ul magazinului.',
      'Intra in Magazinul Mixt de pe DN3 si verifica camera din spate.',
      'Recupereaza caseta DVR care confirma ora exacta a blocarii eclipsei.',
    ],
  },
  {
    id: 'clue_3',
    number: 3,
    act: 2,
    titleRo: RO.CLUES.clue_3.title,
    locationRo: RO.CLUES.clue_3.location,
    hintRo: RO.CLUES.clue_3.hint,
    summaryRo: RO.CLUES.clue_3.summary,
    steps: [
      'Intalneste-l pe Gherman David langa campusul Colegiului Silvic.',
      'Cerceteaza arhivele liceului si hartile topografice ale comunei.',
      'Extrage fisa anomaliei electromagnetice din 1978.',
    ],
  },
  {
    id: 'clue_4',
    number: 4,
    act: 2,
    titleRo: RO.CLUES.clue_4.title,
    locationRo: RO.CLUES.clue_4.location,
    hintRo: RO.CLUES.clue_4.hint,
    summaryRo: RO.CLUES.clue_4.summary,
    steps: [
      'Vorbeste cu padurarul Chirea Radu la capatul Podului Pustnicu.',
      'Scaneaza malul lacului in modul IR [N] al camerei DSLR.',
      'Documenteaza aparitia spiritelor de pe lac pentru Dosarul Pustnicu.',
    ],
  },
  {
    id: 'clue_5',
    number: 5,
    act: 2,
    titleRo: RO.CLUES.clue_5.title,
    locationRo: RO.CLUES.clue_5.location,
    hintRo: RO.CLUES.clue_5.hint,
    summaryRo: RO.CLUES.clue_5.summary,
    steps: [
      'Discuta cu Manceriu Alex pe peronul Haltei Branesti-Sat.',
      'Verifica registrul de trafic CFR de langa bariera si orarul luminos.',
      'Noteaza orarul trenului de la 03:17 si disparitia mecanicilor.',
    ],
  },
  {
    id: 'clue_6',
    number: 6,
    act: 3,
    titleRo: RO.CLUES.clue_6.title,
    locationRo: RO.CLUES.clue_6.location,
    hintRo: RO.CLUES.clue_6.hint,
    summaryRo: RO.CLUES.clue_6.summary,
    steps: [
      'Patrunde in Padurea Pustnicu spre Cantonul Silvic.',
      'Inspecteaza foisorul de supraveghere si cabana forestiera.',
      'Recupereaza dosarul disparitiilor legate de Oliver Varga Leonard.',
    ],
  },
  {
    id: 'clue_7',
    number: 7,
    act: 3,
    titleRo: RO.CLUES.clue_7.title,
    locationRo: RO.CLUES.clue_7.location,
    hintRo: RO.CLUES.clue_7.hint,
    summaryRo: RO.CLUES.clue_7.summary,
    steps: [
      'Afla traseul gurilor de canal de la Anton Teodor sau Abujohar Victor.',
      'Coboara in reteaua de canalizare si fotografiaza marcajele subterane.',
      'Finalizeaza harta completa a iesirii de evacuare spre lac.',
    ],
    revealsManholes: true,
  },
];
