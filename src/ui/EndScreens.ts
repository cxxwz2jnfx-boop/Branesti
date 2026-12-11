import { RO } from '../config/Strings_RO';

export type EndOutcome =
  | 'death'
  | 'arrest'
  | 'ruptura_police'
  | 'ruptura_entity'
  | 'ending_truth'
  | 'ending_blind'
  | 'ending_police'
  | 'ending_ritual';

export interface EndStats {
  nightsSurvived: number;
  cluesCollected: number;
  photosTaken: number;
  hasPandarPhoto: boolean;
  rank?: 'S' | 'A' | 'B';
}

/**
 * End & Epilogue Screens covering all Game Over states & both Dosarul Pustnicu Endings.
 */
export class EndScreens {
  private root: HTMLDivElement;
  private titleEl: HTMLHeadingElement;
  private subEl: HTMLParagraphElement;
  private statsEl: HTMLDivElement;

  constructor(
    uiRoot: HTMLElement,
    private onRetry: () => void,
    private onMainMenu: () => void
  ) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card end-screen-card">
        <h2 class="end-screen-title" data-end-title></h2>
        <p data-end-sub style="margin:0;font-size:15.5px;line-height:1.55;color:#d6e0ec;"></p>
        <div data-end-stats style="padding:14px;border-radius:6px;background:rgba(10,14,22,0.75);border:1px solid var(--panel-border);text-align:left;font-size:14px;display:flex;flex-direction:column;gap:6px;"></div>
        <div style="display:flex;gap:12px;justify-content:center;margin-top:8px;">
          <button class="btn btn-primary" data-end-retry>${RO.ENDINGS.RETRY}</button>
          <button class="btn" data-end-menu>${RO.ENDINGS.MAIN_MENU}</button>
        </div>
      </div>
    `;

    this.titleEl = this.root.querySelector('[data-end-title]')!;
    this.subEl = this.root.querySelector('[data-end-sub]')!;
    this.statsEl = this.root.querySelector('[data-end-stats]')!;

    this.root.querySelector('[data-end-retry]')!.addEventListener('click', () => {
      this.hide();
      this.onRetry();
    });
    this.root.querySelector('[data-end-menu]')!.addEventListener('click', () => {
      this.hide();
      this.onMainMenu();
    });

    uiRoot.appendChild(this.root);
  }

  public show(outcome: EndOutcome, stats: EndStats): void {
    const map: Record<EndOutcome, { title: string; sub: string; color: string }> = {
      death: { title: RO.ENDINGS.DEATH_TITLE, sub: RO.ENDINGS.DEATH_SUB, color: '#ff4d4d' },
      arrest: { title: RO.ENDINGS.ARREST_TITLE, sub: RO.ENDINGS.ARREST_SUB, color: '#4d94ff' },
      ruptura_police: { title: RO.ENDINGS.RUPTURA_POLICE_TITLE, sub: RO.ENDINGS.RUPTURA_POLICE_SUB, color: '#4d94ff' },
      ruptura_entity: { title: RO.ENDINGS.RUPTURA_ENTITY_TITLE, sub: RO.ENDINGS.RUPTURA_ENTITY_SUB, color: '#ff3b45' },
      ending_truth: { title: RO.ENDINGS.TRUTH_TITLE, sub: RO.ENDINGS.TRUTH_SUB, color: '#7dffb0' },
      ending_blind: { title: RO.ENDINGS.BLIND_TITLE, sub: RO.ENDINGS.BLIND_SUB, color: '#ff9b3d' },
      ending_police: {
        title: 'FINAL: EVACUARE OFICIALA CU POLITIA ROMANA',
        sub: 'Comisar-Sef Mihai Postolache, impreuna cu agentii Alexandru Gogoasa si Pitea Ariana, au deschis cordonul de pe DN3 cu convoi blindat! Datorita increderii tale in Politie si probelor stranse, tu si locuitorii din Branesti ati fost evacuati in siguranta.',
        color: '#4d94ff',
      },
      ending_ritual: {
        title: 'FINAL: CURATAREA PADURII PUSTNICU',
        sub: 'Alaturi de Anton Teodor, clopotele Bisericii Branesti si relicvele adunate au destramat ceata blestemata a lui Oliver Varga Leonard si a Chioarei. Luminile s-au reaprins definitiv pe DN3, iar Branestiul respira liber!',
        color: '#6ad49a',
      },
    };

    const info = map[outcome];
    this.titleEl.textContent = info.title;
    this.titleEl.style.color = info.color;
    this.subEl.textContent = info.sub;

    const rankRow = stats.rank
      ? `<div style="font-size:18px;font-weight:800;color:#7dffb0;margin-bottom:4px;">${RO.ENDINGS.RANK_LABEL}: ${stats.rank}</div>`
      : '';

    this.statsEl.innerHTML = `
      ${rankRow}
      <div>${RO.ENDINGS.STATS_DAYS}: <strong>${stats.nightsSurvived}</strong></div>
      <div>${RO.ENDINGS.STATS_CLUES}: <strong>${stats.cluesCollected} / 7</strong></div>
      <div>${RO.ENDINGS.STATS_PHOTOS}: <strong>${stats.photosTaken}</strong></div>
      <div>${RO.ENDINGS.STATS_PANDAR_PHOTO}: <strong>${stats.hasPandarPhoto ? RO.ENDINGS.YES : RO.ENDINGS.NO}</strong></div>
    `;

    this.root.classList.remove('hidden');
  }

  public hide(): void {
    this.root.classList.add('hidden');
  }

  public dispose(): void {
    this.root.remove();
  }
}
