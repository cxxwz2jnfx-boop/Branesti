import type { EventBus, PhotoCapturedEvent } from '../core/EventBus';

export interface PhotoContractDef {
  id: string;
  titleRo: string;
  clientRo: string;
  descRo: string;
  matchTag: string;
  requireIR?: boolean;
  rewardLei: number;
  credibilityGain: number;
}

export const PHOTO_CONTRACTS: PhotoContractDef[] = [
  { id: 'pc_01', titleRo: 'Portretul Pandarului', clientRo: 'Redacțiile Ilfov', descRo: 'Capteaza o fotografie clara cu Oliver Varga Leonard.', matchTag: 'OLIVER|PÂNDAR', rewardLei: 140, credibilityGain: 90 },
  { id: 'pc_02', titleRo: 'Ochiul de Sticlă al Chioarei', clientRo: 'Arhiva Paranormala', descRo: 'Fotografiază Chioara în timpul Orei Speciale.', matchTag: 'CHIOAR', rewardLei: 150, credibilityGain: 100 },
  { id: 'pc_03', titleRo: 'Dansul Ielelor in IR', clientRo: 'Institutul de Folclor', descRo: 'Fotografiază Ielele pe Lacul Pustnicu in modul IR [N].', matchTag: 'IELE', requireIR: true, rewardLei: 135, credibilityGain: 85 },
  { id: 'pc_04', titleRo: 'Muma Pădurii în Pustnicu', clientRo: 'Ocolul Silvic Brănești', descRo: 'Documentează silueta Mumei Pădurii lângă Canton.', matchTag: 'MUMA', rewardLei: 130, credibilityGain: 80 },
  { id: 'pc_05', titleRo: 'Doamna Alba pe Mal', clientRo: 'Gazeta de Ilfov', descRo: 'Surprinde aparitia Doamnei Albe lângă Podul Pustnicu.', matchTag: 'DOAMNA ALBA', rewardLei: 130, credibilityGain: 80 },
  { id: 'pc_06', titleRo: 'Demascarea Dublurii (IR)', clientRo: 'Comisar-Șef Postolache', descRo: 'Fotografiază o Dublura in modul IR pentru a-i dovedi natura.', matchTag: 'DUBLURA', requireIR: true, rewardLei: 145, credibilityGain: 95 },
  { id: 'pc_07', titleRo: 'Căpcăunul de la Halta', clientRo: 'Sindicat CFR', descRo: 'Fotografiază colosul industrial din zona Haltei CFR.', matchTag: 'CAPCAUN', rewardLei: 160, credibilityGain: 105 },
  { id: 'pc_08', titleRo: 'Stolul de Corbi', clientRo: 'Tănăsescu David', descRo: 'Fotografiază stolul de corbi care da alarma pe cerul eclipsei.', matchTag: 'CORB', rewardLei: 90, credibilityGain: 55 },
  { id: 'pc_09', titleRo: 'Trenul Fantoma 03:17', clientRo: 'Manceriu Alex', descRo: 'Prinde trenul fantoma trecând prin Halta Brănești-Sat.', matchTag: 'TREN|HALTA', rewardLei: 120, credibilityGain: 75 },
  { id: 'pc_10', titleRo: 'Pricolicii in Ceata', clientRo: 'Chirea Radu', descRo: 'Fotografiază haita de Pricolici in Pădurea Pustnicu.', matchTag: 'PRICOLIC', rewardLei: 115, credibilityGain: 70 },
  { id: 'pc_11', titleRo: 'Patrula Poliției in Carantina', clientRo: 'Presa Nationala', descRo: 'Fotografiază un echipaj al Poliției Romane pe DN3.', matchTag: 'POLITI', rewardLei: 80, credibilityGain: 45 },
  { id: 'pc_12', titleRo: 'Anomalie Ascunsă IR', clientRo: 'Dosarul Pustnicu', descRo: 'Capteaza o anomalie invizibila cu senzorul IR sau Bliț Xenon.', matchTag: 'ANOMALIE', rewardLei: 110, credibilityGain: 75 },
];

export interface PressRankInfo {
  rankIndex: number;
  titleRo: string;
  minPoints: number;
}

export const PRESS_RANKS: PressRankInfo[] = [
  { rankIndex: 0, titleRo: 'Stagiar Local', minPoints: 0 },
  { rankIndex: 1, titleRo: 'Fotojurnalist Ilfov', minPoints: 150 },
  { rankIndex: 2, titleRo: 'Corespondent Special', minPoints: 350 },
  { rankIndex: 3, titleRo: 'Reporter de Investigație', minPoints: 600 },
  { rankIndex: 4, titleRo: 'Maestru Dosarul Pustnicu', minPoints: 880 },
];

export class PhotoContractSystem {
  public completed = new Set<string>();
  public credibility = 0;

  constructor(
    private bus: EventBus,
    private onReward?: (c: PhotoContractDef) => void
  ) {}

  public reset(): void {
    this.completed.clear();
    this.credibility = 0;
  }

  public addCredibility(pts: number): void {
    this.credibility = Math.min(1200, this.credibility + Math.max(0, pts));
  }

  public getPressRank(): PressRankInfo {
    let cur = PRESS_RANKS[0];
    for (const r of PRESS_RANKS) {
      if (this.credibility >= r.minPoints) cur = r;
    }
    return cur;
  }

  public evaluatePhoto(photo: PhotoCapturedEvent): PhotoContractDef[] {
    const haystack = `${photo.subjectTag} ${photo.detectedEntity ?? ''} ${photo.detectedLandmarkId ?? ''} ${photo.zoneName}`.toUpperCase();
    const newlyCompleted: PhotoContractDef[] = [];
    for (const c of PHOTO_CONTRACTS) {
      if (this.completed.has(c.id)) continue;
      if (c.requireIR && !photo.nightVision) continue;
      const re = new RegExp(c.matchTag, 'i');
      if (re.test(haystack)) {
        this.completed.add(c.id);
        this.addCredibility(c.credibilityGain);
        newlyCompleted.push(c);
        this.onReward?.(c);
        this.bus.emit('toast', {
          text: `Contract Foto Complet: "${c.titleRo}" (+${c.rewardLei} Lei · +${c.credibilityGain} Credibilitate Presa)`,
          kind: 'success',
        });
      }
    }
    return newlyCompleted;
  }

  public serialize(): { completed: string[]; credibility: number } {
    return { completed: Array.from(this.completed), credibility: this.credibility };
  }

  public deserialize(state?: { completed?: string[]; credibility?: number }): void {
    this.reset();
    if (!state) return;
    this.credibility = state.credibility ?? 0;
    for (const id of state.completed ?? []) this.completed.add(id);
  }
}
