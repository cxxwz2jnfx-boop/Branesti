import { RO } from '../config/Strings_RO';
import type { EventBus, PhotoCapturedEvent } from '../core/EventBus';
import type { SettingsManager } from '../core/SettingsManager';
import { getDesktopAPI, type PhotoFullscreenModal } from './PhotoFullscreenModal';

/**
 * In-game photo gallery (P key).
 * Responsive grid of session photos with metadata tags, batch desktop export,
 * and native Electron Desktop/Branesti_Poze/ folder opener.
 */
export class PhotoGalleryUI {
  private root: HTMLDivElement;
  private gridEl: HTMLDivElement;
  private openFolderBtn: HTMLButtonElement;
  private onCloseCb: (() => void) | null = null;
  private photosRef: PhotoCapturedEvent[] = [];

  constructor(
    uiRoot: HTMLElement,
    private modal: PhotoFullscreenModal,
    private settings: SettingsManager,
    private bus: EventBus
  ) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card photo-modal-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div style="font-size:20px;font-weight:800;letter-spacing:0.08em;">${RO.CAMERA.GALLERY_TITLE}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary" data-batch-save>${RO.CAMERA.SAVE_ALL_DESKTOP}</button>
            <button class="btn hidden" data-open-folder>${RO.CAMERA.OPEN_FOLDER}</button>
            <button class="btn" data-gal-close>${RO.MENU.BACK}</button>
          </div>
        </div>
        <div class="gallery-grid" data-gal-grid></div>
      </div>
    `;

    this.gridEl = this.root.querySelector('[data-gal-grid]')!;
    this.openFolderBtn = this.root.querySelector('[data-open-folder]')!;

    if (getDesktopAPI()?.isDesktop) {
      this.openFolderBtn.classList.remove('hidden');
      this.openFolderBtn.addEventListener('click', () => {
        getDesktopAPI()?.openPhotosFolder();
      });
    }

    this.root.querySelector('[data-batch-save]')!.addEventListener('click', async () => {
      if (this.photosRef.length === 0) return;
      const exif = this.settings.get().defaultExifStamp;
      for (const p of this.photosRef) {
        await this.modal.exportPhoto(p, exif, true);
      }
      this.bus.emit('toast', { text: RO.CAMERA.BATCH_SAVED_TOAST, kind: 'success' });
    });

    this.root.querySelector('[data-gal-close]')!.addEventListener('click', () => this.close());
    uiRoot.appendChild(this.root);
  }

  public open(photos: PhotoCapturedEvent[], onClose: () => void): void {
    this.photosRef = photos;
    this.onCloseCb = onClose;
    this.renderGrid();
    this.root.classList.remove('hidden');
  }

  public close(): void {
    if (this.root.classList.contains('hidden')) return;
    this.root.classList.add('hidden');
    const cb = this.onCloseCb;
    this.onCloseCb = null;
    cb?.();
  }

  private renderGrid(): void {
    if (this.photosRef.length === 0) {
      this.gridEl.innerHTML = `<div style="grid-column:1/-1;padding:42px;text-align:center;color:#9aa7b8;">${RO.CAMERA.GALLERY_EMPTY}</div>`;
      return;
    }

    this.gridEl.innerHTML = '';
    for (const p of this.photosRef) {
      const card = document.createElement('div');
      card.className = 'gallery-item';
      card.innerHTML = `
        <img src="${p.dataUrl}" alt="${p.subjectTag}" />
        <div class="gallery-item-meta">
          <div style="font-weight:700;color:#edf1f7;">${p.subjectTag}</div>
          <div style="color:#9aa7b8;margin-top:2px;">${RO.HUD.DAY_PREFIX} ${p.day} · ${p.timeStr} · ${p.zoneName}</div>
        </div>
      `;
      card.addEventListener('click', () => {
        this.root.classList.add('hidden');
        this.modal.open(p, () => {
          this.root.classList.remove('hidden');
        });
      });
      this.gridEl.appendChild(card);
    }
  }

  public dispose(): void {
    this.root.remove();
  }
}
