import { RO } from '../config/Strings_RO';
import type { ActiveMissionInfo } from '../gameplay/MissionDirector';
import { uiIcon, type UiIconName } from './UiIcons';

/**
 * Interactive In-Game Survival Guide ([H] key or HUD/Pause button).
 * Helps players immediately whenever they feel stuck:
 * - Current live mission step & exact personal tip from Tanasescu David
 * - How Safe Houses , Beds & World Saving work
 * - Visual cheat-sheet explaining what every backpack item does
 * - Story overview of the Branesti group
 */
export class GuideUI {
  private root: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private onCloseCb: (() => void) | null = null;

  constructor(uiRoot: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card settings-card" style="width:min(860px,94vw);max-height:88vh;display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <div style="font-size:20px;font-weight:800;letter-spacing:0.08em;color:#ff9b3d;">${RO.GUIDE_UI.TITLE}</div>
            <div style="font-size:12.5px;color:#9aa7b8;margin-top:2px;">${RO.GUIDE_UI.SUBTITLE}</div>
          </div>
          <button class="btn btn-primary" data-guide-close>${RO.GUIDE_UI.CLOSE}</button>
        </div>
        <div data-guide-body style="overflow-y:auto;display:flex;flex-direction:column;gap:12px;padding-right:4px;"></div>
      </div>
    `;

    this.bodyEl = this.root.querySelector('[data-guide-body]')!;
    this.root.querySelector('[data-guide-close]')!.addEventListener('click', () => this.close());
    uiRoot.appendChild(this.root);
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(mission: ActiveMissionInfo, cluesFound: number, onClose: () => void): void {
    this.onCloseCb = onClose;

    const itemCards = RO.GUIDE_UI.ITEMS_ROWS.map(
      (it) => `
        <div style="padding:9px 11px;border-radius:6px;background:rgba(16,22,34,0.88);border:1px solid var(--panel-border);display:flex;gap:10px;align-items:flex-start;">
          <div style="width:24px;height:24px;display:flex;align-items:center;justify-content:center;color:#ff9b3d;flex-shrink:0;">${uiIcon(it.icon as UiIconName, 20, '#ff9b3d')}</div>
          <div>
            <div style="font-size:13px;font-weight:800;color:#eef3fa;">${it.name}</div>
            <div style="font-size:12px;color:#b8c6d8;line-height:1.4;margin-top:2px;">${it.desc}</div>
          </div>
        </div>
      `
    ).join('');

    this.bodyEl.innerHTML = `
      <div style="padding:13px 15px;border-radius:7px;background:linear-gradient(135deg,rgba(255,155,61,0.16),rgba(18,24,36,0.92));border:1px solid rgba(255,155,61,0.55);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:11.5px;font-weight:800;letter-spacing:0.12em;color:#ffd093;">★ ${RO.GUIDE_UI.CURRENT_OBJECTIVE} (PAS ${mission.stepNumber}/${mission.totalSteps})</span>
          <span style="font-size:12px;font-weight:700;color:#7dffb0;">Dovezi Dosar: ${cluesFound} / 7</span>
        </div>
        <div style="font-size:16px;font-weight:800;color:#ffffff;margin-top:5px;">${mission.titleRo}</div>
        <div style="font-size:13px;color:#dce6f2;margin-top:4px;line-height:1.45;">${mission.hintRo}</div>
        <div style="margin-top:9px;padding:8px 10px;border-radius:5px;background:rgba(10,16,26,0.75);border-left:3px solid #4ce8ff;font-size:12.5px;color:#c9f2ff;">
          <strong style="color:#4ce8ff;">${RO.GUIDE_UI.DAVID_TIP_HEADER}:</strong> "${mission.davidRadioTipRo}"
        </div>
      </div>

      <div style="padding:12px 14px;border-radius:7px;background:rgba(16,24,36,0.88);border:1px solid rgba(255,212,59,0.4);">
        <div style="font-size:13px;font-weight:800;letter-spacing:0.08em;color:#ffd43b;margin-bottom:5px;">⌂ ${RO.GUIDE_UI.SAFEHOUSE_TITLE}</div>
        <div style="font-size:13px;color:#d6e0ec;line-height:1.5;">${RO.GUIDE_UI.SAFEHOUSE_BODY}</div>
      </div>

      <div>
        <div style="font-size:12.5px;font-weight:800;letter-spacing:0.1em;color:#ff9b3d;margin-bottom:8px;">${RO.GUIDE_UI.ITEMS_TITLE}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:8px;">${itemCards}</div>
      </div>

      <div style="padding:11px 14px;border-radius:7px;background:rgba(14,20,30,0.85);border:1px solid var(--panel-border);">
        <div style="font-size:12.5px;font-weight:800;letter-spacing:0.1em;color:#74c0fc;margin-bottom:4px;">${RO.GUIDE_UI.FRIENDS_TITLE}</div>
        <div style="font-size:12.5px;color:#c9d6e6;line-height:1.5;">${RO.GUIDE_UI.FRIENDS_BODY}</div>
      </div>
    `;

    this.root.classList.remove('hidden');
  }

  public close(): void {
    if (this.root.classList.contains('hidden')) return;
    this.root.classList.add('hidden');
    const cb = this.onCloseCb;
    this.onCloseCb = null;
    cb?.();
  }

  public dispose(): void {
    this.root.remove();
  }
}
