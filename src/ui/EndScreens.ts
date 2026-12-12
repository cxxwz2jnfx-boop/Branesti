import { RO } from '../config/Strings_RO';

export type EndOutcome =
  | 'death'
  | 'arrest'
  | 'ending_truth'
  | 'ending_blind'
  | 'ending_police'
  | 'ending_ritual'
  | 'ending_friends';

export interface EndStats {
  nightsSurvived: number;
  cluesCollected: number;
  photosTaken: number;
  hasPandarPhoto: boolean;
  rank?: 'S' | 'A' | 'B';
}

interface EpilogueSpec {
  title: string;
  color: string;
  isVictory: boolean;
  slides: [string, string, string];
}

const EPILOGUES: Record<EndOutcome, EpilogueSpec> = {
  death: {
    title: RO.ENDINGS.DEATH_TITLE,
    color: '#ff4d4d',
    isVictory: false,
    slides: [
      RO.ENDINGS.DEATH_SUB,
      'Camera ta DSLR a ramas cazuta pe asfaltul umed din Branesti. Eclipsa continua nestingherita.',
      'Poti relua aventura sau schimba tactica in jurul caselor sigure si al patrulelor 112.',
    ],
  },
  arrest: {
    title: RO.ENDINGS.ARREST_TITLE,
    color: '#4d94ff',
    isVictory: false,
    slides: [
      RO.ENDINGS.ARREST_SUB,
      'Echipajul de interventie ti-a confiscat cardul SD si te-a transferat in afara perimetrului Ilfov.',
      'Dosarul Pustnicu ramane neterminat in arhivele inchise ale cordonului.',
    ],
  },
  ending_truth: {
    title: RO.ENDINGS.TRUTH_TITLE,
    color: '#7dffb0',
    isVictory: true,
    slides: [
      'Ai trecut dincolo de barajele DN3 cu toate cele 7 probe din Dosarul Pustnicu intacte pe cardul SD.',
      'La 48 de ore dupa publicarea fotografiilor DSLR, carantina ilegala de la Branesti ajunge pe prima pagina in toata tara.',
      'Coroana eclipsei incepe sa se crape deasupra Lacului Pustnicu — dar adevarata supravietuire poate continua oricat alegi tu.',
    ],
  },
  ending_blind: {
    title: RO.ENDINGS.BLIND_TITLE,
    color: '#ff9b3d',
    isVictory: true,
    slides: [
      'Ai reusit sa evadezi din zona rosie Branesti inainte ca Totalitatea sa te inghita.',
      'Fara toate cele 7 probe din Dosarul Pustnicu, autoritatile neaga totul si mentin cordonul inchis in spatele tau.',
      'Poti ramane in Branesti in Mod Infinit pentru a strange restul probelor si a debloca Finalul Adevarului.',
    ],
  },
  ending_police: {
    title: 'FINAL: EVACUARE OFICIALA CU POLITIA ROMANA',
    color: '#4d94ff',
    isVictory: true,
    slides: [
      'Comisar-Sef Mihai Postolache, impreuna cu agentii Alexandru Gogoasa si Pitea Ariana, au deschis cordonul de pe DN3 cu un convoi blindat.',
      'Datorita increderii tale in Politie si probelor predate din Dosarul Pustnicu, civilii din centrul Branestiului au fost scosi in siguranta.',
      'Ai primit legitimatie permanenta de acces in zona rosie — poti ramane sa investighezi fenomenul pe termen nelimitat.',
    ],
  },
  ending_ritual: {
    title: 'FINAL: CURATAREA PADURII PUSTNICU',
    color: '#6ad49a',
    isVictory: true,
    slides: [
      'Alaturi de preotul Anton Teodor, clopotele Bisericii Branesti au batut neincetat pana cand ceata lui Oliver Varga Leonard s-a destramat.',
      'Fumul de tamaie si cercurile de sare de pe podul Lacului Pustnicu au impins spiritele inapoi in adancuri.',
      'Stalpii de iluminat s-au reaprins definitiv pe DN3, iar tu ramai paznicul comunei daca alegi sa continui aventura.',
    ],
  },
  ending_friends: {
    title: 'FINAL: EVADAREA GRUPULUI CU TANASESCU DAVID',
    color: '#f5c842',
    isVictory: true,
    slides: [
      'Tanasescu David, Neagu Andrei, Abujohar Victor, Mircea Cimpoeas si prietenii din Branesti s-au regrupat la semnalul de pe 104.7 FM.',
      'Impreuna cu Manceriu Alex si Connect-R de la Halta Branesti-Sat, ati spart blocajul noptii si ati scos intregul grup din carantina.',
      'Legatura ramane deschisa pe 104.7 FM — poti continua sa supravietuiesti in Branesti si sa-ti extinzi baza cat doresti.',
    ],
  },
};

/**
 * Atmospheric 24-second 3-slide Epilogue & End Screens covering Game Over + all 5 Dosarul Pustnicu Endings,
 * with "Continua sa supravietuiesti" endless post-ending continuation on every victory outcome.
 */
export class EndScreens {
  private root: HTMLDivElement;
  private titleEl: HTMLHeadingElement;
  private slideBadgeEl: HTMLDivElement;
  private subEl: HTMLParagraphElement;
  private statsEl: HTMLDivElement;
  private continueBtn: HTMLButtonElement;
  private nextSlideBtn: HTMLButtonElement;
  private slideTimer: number | null = null;
  private currentSlides: string[] = [];
  private slideIndex = 0;

  constructor(
    uiRoot: HTMLElement,
    private onRetry: () => void,
    private onMainMenu: () => void,
    private onContinueSurviving?: () => void
  ) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.style.zIndex = '65';
    this.root.innerHTML = `
      <div class="panel-card end-screen-card" style="max-width:660px;">
        <div data-end-slide-badge style="font-family:var(--font-mono);font-size:11px;letter-spacing:0.14em;color:#9eb5cc;margin-bottom:4px;">EPILOG · 1 / 3</div>
        <h2 class="end-screen-title" data-end-title></h2>
        <p data-end-sub style="margin:6px 0 12px 0;font-size:15.5px;line-height:1.6;color:#e2ebf5;min-height:74px;"></p>
        <div style="display:flex;justify-content:center;margin-bottom:10px;">
          <button class="btn" data-end-next-slide style="font-size:12px;padding:5px 12px;">Urmatorul cadru epilog →</button>
        </div>
        <div data-end-stats style="padding:14px;border-radius:6px;background:rgba(10,14,22,0.75);border:1px solid var(--panel-border);text-align:left;font-size:14px;display:flex;flex-direction:column;gap:6px;"></div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:14px;">
          <button class="btn btn-primary hidden" data-end-continue style="background:#1c7c54;border-color:#52ff9a;">Continua sa supravietuiesti (Mod Infinit)</button>
          <button class="btn btn-primary" data-end-retry>${RO.ENDINGS.RETRY}</button>
          <button class="btn" data-end-menu>${RO.ENDINGS.MAIN_MENU}</button>
        </div>
      </div>
    `;

    this.titleEl = this.root.querySelector('[data-end-title]')!;
    this.slideBadgeEl = this.root.querySelector('[data-end-slide-badge]')!;
    this.subEl = this.root.querySelector('[data-end-sub]')!;
    this.statsEl = this.root.querySelector('[data-end-stats]')!;
    this.continueBtn = this.root.querySelector('[data-end-continue]')!;
    this.nextSlideBtn = this.root.querySelector('[data-end-next-slide]')!;

    this.nextSlideBtn.addEventListener('click', () => this.advanceSlide());
    this.continueBtn.addEventListener('click', () => {
      this.hide();
      this.onContinueSurviving?.();
    });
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

  private renderSlide(): void {
    const total = this.currentSlides.length;
    this.slideBadgeEl.textContent = `EPILOG · ${this.slideIndex + 1} / ${total}`;
    this.subEl.textContent = this.currentSlides[this.slideIndex] ?? '';
    this.nextSlideBtn.style.display = this.slideIndex < total - 1 ? 'inline-flex' : 'none';
  }

  private advanceSlide(): void {
    if (this.slideIndex < this.currentSlides.length - 1) {
      this.slideIndex++;
      this.renderSlide();
    } else if (this.slideTimer !== null) {
      window.clearInterval(this.slideTimer);
      this.slideTimer = null;
    }
  }

  public show(outcome: EndOutcome, stats: EndStats): void {
    const info = EPILOGUES[outcome];
    this.titleEl.textContent = info.title;
    this.titleEl.style.color = info.color;
    this.currentSlides = [...info.slides];
    this.slideIndex = 0;
    this.renderSlide();

    if (this.slideTimer !== null) window.clearInterval(this.slideTimer);
    // Auto-advance 3 atmospheric epilogue cards over 24 seconds (8s per slide)
    this.slideTimer = window.setInterval(() => this.advanceSlide(), 8000);

    this.continueBtn.classList.toggle('hidden', !info.isVictory || !this.onContinueSurviving);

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
    if (this.slideTimer !== null) {
      window.clearInterval(this.slideTimer);
      this.slideTimer = null;
    }
    this.root.classList.add('hidden');
  }

  public dispose(): void {
    this.hide();
    this.root.remove();
  }
}
