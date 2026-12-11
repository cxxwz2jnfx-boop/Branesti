import { RO } from '../config/Strings_RO';
import type { PhotoCapturedEvent } from '../core/EventBus';
import { DOSSIER_CLUES } from '../gameplay/DossierData';
import type { DossierManager } from '../gameplay/DossierManager';

/**
 * Forest Ranger Cabin Investigative Corkboard UI:
 * Visually pins every collected Clue card and captured DSLR photo onto the ranger cabin corkboard.
 */
export class DossierBoardUI {
  private root: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private onCloseCb: (() => void) | null = null;

  constructor(uiRoot: HTMLElement, private dossier: DossierManager) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card photo-modal-card" style="background:linear-gradient(160deg,#3d2a1c,#241810);border-color:#8b5e3c;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:19px;font-weight:800;letter-spacing:0.1em;color:#ffd8a8;">${RO.BOARD.TITLE}</div>
            <div style="font-size:12.5px;color:#d6bea3;">${RO.BOARD.SUBTITLE}</div>
          </div>
          <button class="btn" data-board-close>${RO.BOARD.CLOSE}</button>
        </div>
        <div data-board-grid style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;max-height:64vh;overflow-y:auto;padding:8px;"></div>
      </div>
    `;
    this.bodyEl = this.root.querySelector('[data-board-grid]')!;
    this.root.querySelector('[data-board-close]')!.addEventListener('click', () => this.close());
    uiRoot.appendChild(this.root);
  }

  public open(photos: PhotoCapturedEvent[], onClose: () => void): void {
    this.onCloseCb = onClose;
    const clueHtml = DOSSIER_CLUES.map((c) => {
      const ok = this.dossier.isCollected(c.id);
      return `
        <div style="padding:12px;border-radius:4px;background:${ok ? '#f4ead5' : 'rgba(20,14,10,0.65)'};color:${ok ? '#1d1610' : '#8c7a69'};border:1px solid ${ok ? '#c9a678' : '#543c29'};">
          <div style="font-size:11px;font-weight:800;color:${ok ? '#a82222' : '#7a624f'};">DOVADA #${c.number}</div>
          <div style="font-weight:800;font-size:14px;margin-top:2px;">${ok ? c.titleRo : '???'}</div>
          <div style="font-size:12px;margin-top:6px;line-height:1.4;">${ok ? c.summaryRo : c.hintRo}</div>
        </div>
      `;
    }).join('');

    const photoHtml = photos
      .slice(0, 6)
      .map(
        (p) => `
        <div style="padding:8px;background:#f4f4f0;color:#181c22;border-radius:3px;">
          <img src="${p.dataUrl}" style="width:100%;height:110px;object-fit:cover;display:block;" />
          <div style="font-size:11px;font-weight:700;margin-top:5px;">${p.subjectTag}</div>
        </div>
      `
      )
      .join('');

    this.bodyEl.innerHTML = clueHtml + photoHtml;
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
