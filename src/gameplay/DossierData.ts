import { RO } from '../config/Strings_RO';

export type ClueId = keyof typeof RO.CLUES;

export interface ClueDefinition {
  id: ClueId;
  number: number;
  titleRo: string;
  locationRo: string;
  hintRo: string;
  summaryRo: string;
  revealsManholes?: boolean;
}

export const DOSSIER_CLUES: ClueDefinition[] = [
  {
    id: 'clue_1',
    number: 1,
    titleRo: RO.CLUES.clue_1.title,
    locationRo: RO.CLUES.clue_1.location,
    hintRo: RO.CLUES.clue_1.hint,
    summaryRo: RO.CLUES.clue_1.summary,
  },
  {
    id: 'clue_2',
    number: 2,
    titleRo: RO.CLUES.clue_2.title,
    locationRo: RO.CLUES.clue_2.location,
    hintRo: RO.CLUES.clue_2.hint,
    summaryRo: RO.CLUES.clue_2.summary,
  },
  {
    id: 'clue_3',
    number: 3,
    titleRo: RO.CLUES.clue_3.title,
    locationRo: RO.CLUES.clue_3.location,
    hintRo: RO.CLUES.clue_3.hint,
    summaryRo: RO.CLUES.clue_3.summary,
  },
  {
    id: 'clue_4',
    number: 4,
    titleRo: RO.CLUES.clue_4.title,
    locationRo: RO.CLUES.clue_4.location,
    hintRo: RO.CLUES.clue_4.hint,
    summaryRo: RO.CLUES.clue_4.summary,
  },
  {
    id: 'clue_5',
    number: 5,
    titleRo: RO.CLUES.clue_5.title,
    locationRo: RO.CLUES.clue_5.location,
    hintRo: RO.CLUES.clue_5.hint,
    summaryRo: RO.CLUES.clue_5.summary,
  },
  {
    id: 'clue_6',
    number: 6,
    titleRo: RO.CLUES.clue_6.title,
    locationRo: RO.CLUES.clue_6.location,
    hintRo: RO.CLUES.clue_6.hint,
    summaryRo: RO.CLUES.clue_6.summary,
  },
  {
    id: 'clue_7',
    number: 7,
    titleRo: RO.CLUES.clue_7.title,
    locationRo: RO.CLUES.clue_7.location,
    hintRo: RO.CLUES.clue_7.hint,
    summaryRo: RO.CLUES.clue_7.summary,
    revealsManholes: true,
  },
];
