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
      'Vorbește cu Tănăsescu David in Parcul Brănești despre blocada de pe DN3.',
      'Localizeaza avizierul iluminat din fata Primăriei Brănești.',
      'Recuperează ordinul oficial și inregistreaza-l in Dosarul Pustnicu.',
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
      'Intra in Magazinul Mixt de pe DN3 și verifică camera din spate.',
      'Recuperează caseta DVR care confirmă ora exacta a blocarii eclipsei.',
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
      'Întâlnește-l pe Gherman David lângă campusul Colegiului Silvic.',
      'Cerceteaza arhivele liceului și hartile topografice ale comunei.',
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
      'Vorbește cu pădurarul Chirea Radu la capătul Podului Pustnicu.',
      'Scaneaza malul lacului in modul IR [N] al camerei DSLR.',
      'Documentează aparitia spiritelor de pe lac pentru Dosarul Pustnicu.',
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
      'Discuta cu Manceriu Alex pe peronul Haltei Brănești-Sat.',
      'Verifică registrul de trafic CFR de lângă bariera și orarul luminos.',
      'Notează orarul trenului de la 03:17 și disparitia mecanicilor.',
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
      'Patrunde in Pădurea Pustnicu spre Cantonul Silvic.',
      'Inspecteaza foisorul de supraveghere și cabana forestiera.',
      'Recuperează dosarul disparitiilor legate de Oliver Varga Leonard.',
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
      'Coboară in rețeaua de canalizare și fotografiază marcajele subterane.',
      'Finalizează harta completă a iesirii de evacuare spre lac.',
    ],
    revealsManholes: true,
  },
];
