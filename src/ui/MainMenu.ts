import type { DifficultyId, GameModeId } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import type { SaveSlotSummary } from '../core/SaveManager';
import { getDesktopAPI } from './PhotoFullscreenModal';

export type MenuCameraView = 'logan' | 'park' | 'police' | 'lake';

export interface MainMenuCallbacks {
  hasSave: () => boolean;
  getSaveSlots: () => SaveSlotSummary[];
  getCharacterName: () => string;
  getAchievementSummary: () => { unlocked: number; total: number };
  onOpenCharacterCreator: () => void;
  onContinue: (slot: number) => void;
  onStartNew: (
    mode: GameModeId,
    difficulty: DifficultyId,
    exploreOpts: { creaturesEnabled: boolean; policeEnabled: boolean },
    slot: number,
    permadeath?: boolean
  ) => void;
  onOpenSettings: () => void;
  onOpenGallery: () => void;
  onCameraViewChange?: (view: MenuCameraView) => void;
  onHoverSound?: () => void;
}

/**
 * Interactive atmospheric horror title screen anchored to the left rail
 * so the live 3D foggy nocturnal Branesti backdrop and Dacia Logan remain in view.
 */
export class MainMenu {
  private root: HTMLDivElement;
  private continueBtn: HTMLButtonElement;
  private mainStack: HTMLDivElement;
  private newGamePanel: HTMLDivElement;
  private guideDrawer: HTMLDivElement;
  private aboutPanel: HTMLDivElement;
  private saveListEl: HTMLDivElement;
  private stampEl: HTMLDivElement;
  private viewButtons: HTMLButtonElement[] = [];

  private selectedMode: GameModeId = 'infinite';
  private selectedDiff: DifficultyId = 'normal';
  private selectedSlot = 0;
  private permadeath = false;
  private exploreCreatures = false;
  private explorePolice = false;
  private activeView: MenuCameraView = 'park';

  public mouseNormX = 0;
  public mouseNormY = 0;

  constructor(uiRoot: HTMLElement, private cb: MainMenuCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'main-menu hidden';

    const isDesktop = Boolean(getDesktopAPI()?.isDesktop);
    const keyRows = RO.MENU.GUIDE_KEYS.map(
      (k) => `<div class="guide-key-row"><kbd class="guide-kbd">${k.key}</kbd><span>${k.label}</span></div>`
    ).join('');
    const ruleRows = RO.MENU.GUIDE_RULES.map((r) => `<div class="guide-rule">- ${r}</div>`).join('');

    this.root.innerHTML = `
      <div class="menu-letterbox-top"></div>
      <div class="menu-letterbox-bot"></div>
      <div class="menu-film-grain"></div>
      <div class="main-menu-layout">
        <div class="main-menu-col">
          <div class="menu-location-tag">${RO.APP_KICKER}</div>
          <h1 class="menu-title">BRĂNEȘTI</h1>
          <div class="menu-title-subline">ZILE SUPRAVIEȚUITE</div>
          <div class="menu-title-rule"></div>
          <div class="menu-subtitle">${RO.APP_SUBTITLE}</div>

          <nav class="menu-nav-rail" data-main-stack>
            <button class="menu-rail-item menu-rail-primary hidden" data-btn-continue>
              <span class="menu-rail-bar"></span>
              <span data-continue-label>${RO.MENU.CONTINUE}</span>
            </button>
            <div class="menu-save-slots" data-save-list></div>
            <button class="menu-rail-item menu-rail-primary" data-btn-new data-cam-view="park">
              <span class="menu-rail-bar"></span>
              <span>${RO.MENU.NEW_GAME}</span>
            </button>
            <button class="menu-rail-item" data-btn-character data-cam-view="police">
              <span class="menu-rail-bar"></span>
              <span data-char-label>Personaj &amp; Realizări</span>
            </button>
            <button class="menu-rail-item" data-btn-settings data-cam-view="logan">
              <span class="menu-rail-bar"></span>
              <span>${RO.MENU.SETTINGS}</span>
            </button>
            <button class="menu-rail-item" data-btn-gallery data-cam-view="lake">
              <span class="menu-rail-bar"></span>
              <span>${RO.MENU.GALLERY}</span>
            </button>
            <button class="menu-rail-item" data-btn-guide data-cam-view="park">
              <span class="menu-rail-bar"></span>
              <span>${RO.MENU.GUIDE_TITLE}</span>
            </button>
            <button class="menu-rail-item" data-btn-about data-cam-view="lake">
              <span class="menu-rail-bar"></span>
              <span>${RO.MENU.ABOUT}</span>
            </button>
            ${isDesktop ? `<button class="menu-rail-item menu-rail-danger" data-btn-quit><span class="menu-rail-bar"></span><span>${RO.MENU.QUIT_DESKTOP}</span></button>` : ''}
          </nav>

          <div class="menu-drawer hidden" data-new-panel></div>

          <div class="menu-drawer hidden" data-guide-drawer>
            <div class="guide-header">${RO.MENU.GUIDE_TITLE}</div>
            <div class="guide-keys">${keyRows}</div>
            <div class="guide-divider"></div>
            <div class="guide-rules">${ruleRows}</div>
            <button class="btn" data-guide-back style="margin-top:6px;">${RO.MENU.BACK}</button>
          </div>

          <div class="menu-drawer hidden" data-about-panel>
            <div class="guide-header">${RO.MENU.ABOUT}</div>
            <div style="font-size:13px;line-height:1.58;color:#cfd9e5;">${RO.MENU.ABOUT_BODY}</div>
            <div class="menu-disclaimer">${RO.DISCLAIMER}</div>
            <button class="btn" data-about-back>${RO.MENU.BACK}</button>
          </div>

          <div class="menu-disclaimer">${RO.DISCLAIMER}</div>
        </div>

        <div class="menu-ambient-footer">
          <div class="menu-survivor-stamp" data-survivor-stamp></div>
          <div class="menu-cam-switcher" data-cam-switcher>
            <span class="menu-cam-label">CAMERA LIVE</span>
            <button class="menu-cam-btn" data-view="logan">Dacia Logan</button>
            <button class="menu-cam-btn active" data-view="park">Parc &amp; Eclipsă</button>
            <button class="menu-cam-btn" data-view="police">Poliție</button>
            <button class="menu-cam-btn" data-view="lake">Lacul Pustnicu</button>
          </div>
          <div class="menu-coords">44.4636° N · 26.3348° E · COMUNA BRĂNEȘTI, ILFOV</div>
        </div>
      </div>
    `;

    this.continueBtn = this.root.querySelector('[data-btn-continue]')!;
    this.saveListEl = this.root.querySelector('[data-save-list]')!;
    this.mainStack = this.root.querySelector('[data-main-stack]')!;
    this.newGamePanel = this.root.querySelector('[data-new-panel]')!;
    this.guideDrawer = this.root.querySelector('[data-guide-drawer]')!;
    this.aboutPanel = this.root.querySelector('[data-about-panel]')!;
    this.stampEl = this.root.querySelector('[data-survivor-stamp]')!;
    this.viewButtons = Array.from(this.root.querySelectorAll('[data-view]'));

    // Smooth mouse parallax while on title screen
    this.root.addEventListener('mousemove', (e) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      this.mouseNormX = (e.clientX / w) * 2 - 1;
      this.mouseNormY = (e.clientY / h) * 2 - 1;
    });

    this.root.querySelectorAll('.menu-rail-item').forEach((item) => {
      item.addEventListener('mouseenter', () => {
        this.cb.onHoverSound?.();
        const v = (item as HTMLElement).dataset.camView as MenuCameraView | undefined;
        if (v) this.setCameraView(v);
      });
    });

    this.viewButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.view as MenuCameraView;
        this.setCameraView(v);
      });
    });

    this.continueBtn.addEventListener('click', () => {
      const slots = this.cb.getSaveSlots().filter((s) => s.exists).sort((a, b) => b.savedAt - a.savedAt);
      this.cb.onContinue(slots[0]?.slot ?? 0);
    });
    this.root.querySelector('[data-btn-new]')!.addEventListener('click', () => this.showNewGame());
    this.root.querySelector('[data-btn-character]')!.addEventListener('click', () => this.cb.onOpenCharacterCreator());
    this.root.querySelector('[data-btn-settings]')!.addEventListener('click', () => this.cb.onOpenSettings());
    this.root.querySelector('[data-btn-gallery]')!.addEventListener('click', () => this.cb.onOpenGallery());
    this.root.querySelector('[data-btn-guide]')!.addEventListener('click', () => {
      this.mainStack.classList.add('hidden');
      this.guideDrawer.classList.remove('hidden');
    });
    this.root.querySelector('[data-guide-back]')!.addEventListener('click', () => {
      this.guideDrawer.classList.add('hidden');
      this.mainStack.classList.remove('hidden');
    });
    this.root.querySelector('[data-btn-about]')!.addEventListener('click', () => {
      this.mainStack.classList.add('hidden');
      this.aboutPanel.classList.remove('hidden');
    });
    this.root.querySelector('[data-about-back]')!.addEventListener('click', () => {
      this.aboutPanel.classList.add('hidden');
      this.mainStack.classList.remove('hidden');
    });
    this.root.querySelector('[data-btn-quit]')?.addEventListener('click', () => {
      getDesktopAPI()?.quitApp();
    });

    uiRoot.appendChild(this.root);
  }

  public getCameraView(): MenuCameraView {
    return this.activeView;
  }

  private setCameraView(view: MenuCameraView): void {
    this.activeView = view;
    for (const b of this.viewButtons) {
      b.classList.toggle('active', b.dataset.view === view);
    }
    this.cb.onCameraViewChange?.(view);
  }

  public show(): void {
    const ach = this.cb.getAchievementSummary();
    const charName = this.cb.getCharacterName();
    const charLbl = this.root.querySelector('[data-char-label]');
    if (charLbl) {
      charLbl.textContent = `Personaj & Realizări (${ach.unlocked}/${ach.total})`;
    }
    this.stampEl.innerHTML = `
      <span class="stamp-kicker">SUPRAVIEȚUITOR ACTIV</span>
      <span class="stamp-name">${charName}</span>
      <span class="stamp-meta">Realizări deblocate: ${ach.unlocked} / ${ach.total}</span>
    `;

    const slots = this.cb.getSaveSlots();
    const saved = slots.filter((s) => s.exists).sort((a, b) => b.savedAt - a.savedAt);
    this.continueBtn.classList.toggle('hidden', saved.length === 0);
    if (saved.length > 0) {
      const latest = saved[0];
      const lbl = this.continueBtn.querySelector('[data-continue-label]');
      if (lbl) {
        lbl.textContent = `${RO.MENU.CONTINUE} — Lumea ${latest.slot + 1} · Ziua ${latest.day}, ${latest.timeStr}`;
      }
      this.saveListEl.innerHTML = saved
        .map(
          (s) => `
          <button class="menu-slot-chip" data-load-slot="${s.slot}">
            <span>Lumea ${s.slot + 1} · Z${s.day} (${s.timeStr}) · ${s.zoneName}</span>
            <span class="slot-clues">${s.cluesCount}/7 dovezi</span>
          </button>`
        )
        .join('');
      this.saveListEl.querySelectorAll('[data-load-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.cb.onContinue(Number((btn as HTMLElement).dataset.loadSlot));
        });
      });
    } else {
      this.saveListEl.innerHTML = '';
    }
    this.mainStack.classList.remove('hidden');
    this.newGamePanel.classList.add('hidden');
    this.guideDrawer.classList.add('hidden');
    this.aboutPanel.classList.add('hidden');
    this.root.classList.remove('hidden');
  }

  public hide(): void {
    this.root.classList.add('hidden');
  }

  private showNewGame(): void {
    this.mainStack.classList.add('hidden');
    this.guideDrawer.classList.add('hidden');
    this.aboutPanel.classList.add('hidden');
    this.newGamePanel.classList.remove('hidden');
    this.renderNewGamePanel();
  }

  private renderNewGamePanel(): void {
    const modes: GameModeId[] = ['infinite', 'explore'];
    const diffs: DifficultyId[] = ['story', 'normal', 'nightmare'];

    const modeHtml = modes
      .map(
        (m) => `
        <div class="mode-option ${this.selectedMode === m ? 'selected' : ''}" data-mode="${m}">
          <div class="mode-option-title">${RO.MENU.MODES[m].name}</div>
          <div class="mode-option-desc">${RO.MENU.MODES[m].desc}</div>
        </div>`
      )
      .join('');

    const diffHtml = diffs
      .map(
        (d) => `
        <button class="btn ${this.selectedDiff === d ? 'btn-primary' : ''}" data-diff="${d}" style="flex:1;font-size:12.5px;padding:7px 6px;">
          ${RO.MENU.DIFFICULTIES[d].name}
        </button>`
      )
      .join('');

    const exploreHtml =
      this.selectedMode === 'explore'
        ? `<div style="display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid var(--panel-border);">
            <label style="font-size:12.5px;display:flex;gap:8px;align-items:center;">
              <input type="checkbox" data-exp-cr ${this.exploreCreatures ? 'checked' : ''}/> ${RO.MENU.EXPLORE_CREATURES}
            </label>
            <label style="font-size:12.5px;display:flex;gap:8px;align-items:center;">
              <input type="checkbox" data-exp-pol ${this.explorePolice ? 'checked' : ''}/> ${RO.MENU.EXPLORE_POLICE}
            </label>
          </div>`
        : '';

    const slots = this.cb.getSaveSlots();
    const slotHtml = slots
      .map(
        (s) => `
        <button class="btn ${this.selectedSlot === s.slot ? 'btn-primary' : ''}" data-slot="${s.slot}" style="flex:1;font-size:12px;padding:6px 4px;">
          Lumea ${s.slot + 1}${s.exists ? ` (Z${s.day})` : ' (Nou)'}
        </button>`
      )
      .join('');

    this.newGamePanel.innerHTML = `
      <div class="guide-header" style="color:#7dffb0;">SLOT SALVARE LUME (RUN ALEATORIU NOU)</div>
      <div style="display:flex;gap:7px;">${slotHtml}</div>
      <div class="guide-header">${RO.MENU.SELECT_MODE}</div>
      ${modeHtml}
      ${exploreHtml}
      <div class="guide-header">${RO.MENU.SELECT_DIFFICULTY}</div>
      <div style="display:flex;gap:7px;">${diffHtml}</div>
      <div style="font-size:12px;color:#9aa7b8;">${RO.MENU.DIFFICULTIES[this.selectedDiff].desc}</div>
      ${
        this.selectedMode === 'infinite'
          ? `<label style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid rgba(224,49,49,0.4);background:rgba(120,16,24,0.22);border-radius:6px;font-size:12px;color:#ffd0d0;cursor:pointer;">
              <input type="checkbox" data-permadeath ${this.permadeath ? 'checked' : ''} />
              <span><strong>Moarte Permanentă</strong> — salvarea se șterge definitiv dacă mori</span>
            </label>`
          : ''
      }
      <div style="display:flex;gap:10px;margin-top:4px;">
        <button class="btn btn-primary" data-start-go style="flex:1;">${RO.MENU.START_RUN}</button>
        <button class="btn" data-new-back>${RO.MENU.BACK}</button>
      </div>
    `;

    this.newGamePanel.querySelectorAll('[data-slot]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedSlot = Number((el as HTMLElement).dataset.slot);
        this.renderNewGamePanel();
      });
    });

    this.newGamePanel.querySelectorAll('[data-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedMode = (el as HTMLElement).dataset.mode as GameModeId;
        this.renderNewGamePanel();
      });
    });

    this.newGamePanel.querySelectorAll('[data-diff]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedDiff = (el as HTMLElement).dataset.diff as DifficultyId;
        this.renderNewGamePanel();
      });
    });

    this.newGamePanel.querySelector('[data-exp-cr]')?.addEventListener('change', (e) => {
      this.exploreCreatures = (e.target as HTMLInputElement).checked;
    });
    this.newGamePanel.querySelector('[data-exp-pol]')?.addEventListener('change', (e) => {
      this.explorePolice = (e.target as HTMLInputElement).checked;
    });
    this.newGamePanel.querySelector('[data-permadeath]')?.addEventListener('change', (e) => {
      this.permadeath = (e.target as HTMLInputElement).checked;
    });

    this.newGamePanel.querySelector('[data-start-go]')!.addEventListener('click', () => {
      this.cb.onStartNew(
        this.selectedMode,
        this.selectedDiff,
        {
          creaturesEnabled: this.exploreCreatures,
          policeEnabled: this.explorePolice,
        },
        this.selectedSlot,
        this.permadeath
      );
    });

    this.newGamePanel.querySelector('[data-new-back]')!.addEventListener('click', () => {
      this.newGamePanel.classList.add('hidden');
      this.mainStack.classList.remove('hidden');
    });
  }

  public dispose(): void {
    this.root.remove();
  }
}
