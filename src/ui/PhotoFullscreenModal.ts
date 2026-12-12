import { RO } from '../config/Strings_RO';
import type { EventBus, PhotoCapturedEvent } from '../core/EventBus';
import { sanitizePhotoFilename } from '../core/SaveManager';
import type { SettingsManager } from '../core/SettingsManager';

interface DesktopAPI {
  isDesktop: boolean;
  savePhotoToDesktop: (base64Png: string, filename: string) => Promise<{ ok: boolean; path?: string; error?: string }>;
  openPhotosFolder: () => Promise<boolean>;
  toggleFullscreen: () => Promise<boolean>;
  setFullscreen?: (enabled: boolean) => Promise<boolean>;
  quitApp: () => void;
}

export function getDesktopAPI(): DesktopAPI | undefined {
  return (window as unknown as { desktopAPI?: DesktopAPI }).desktopAPI;
}

/**
 * Full-Screen Captured Photo Review Modal & Real Desktop PNG Export.
 * Composites optional DSLR Date & EXIF telemetry strip onto an offscreen 2D canvas,
 * writes real .png into Desktop/Branesti_Poze/ in Electron (or browser download fallback).
 */
export class PhotoFullscreenModal {
  private root: HTMLDivElement;
  private imgEl: HTMLImageElement;
  private titleEl: HTMLDivElement;
  private metaEl: HTMLDivElement;
  private exifCheckbox: HTMLInputElement;
  private currentPhoto: PhotoCapturedEvent | null = null;
  private onCloseCb: (() => void) | null = null;
  private keyHandler: (e: KeyboardEvent) => void;

  constructor(uiRoot: HTMLElement, private settings: SettingsManager, private bus: EventBus) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card photo-modal-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <div style="font-size:12px;letter-spacing:0.2em;color:#ff9b3d;">${RO.CAMERA.MODAL_TITLE}</div>
            <div data-photo-title style="font-size:20px;font-weight:800;margin-top:2px;"></div>
          </div>
          <div data-photo-meta style="font-family:var(--font-mono);font-size:12.5px;color:#b2c0d2;text-align:right;"></div>
        </div>

        <div class="photo-preview-wrap">
          <img data-photo-img alt="${RO.CAMERA.MODAL_TITLE}" />
        </div>

        <div class="photo-modal-actions">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:14px;">
            <input type="checkbox" data-exif-toggle />
            <span>${RO.CAMERA.TOGGLE_EXIF}</span>
          </label>
          <div style="display:flex;gap:10px;">
            <button class="btn btn-primary" data-save-btn>${RO.CAMERA.SAVE_DESKTOP}</button>
            <button class="btn" data-close-btn>${RO.CAMERA.BACK_GAME}</button>
          </div>
        </div>
      </div>
    `;

    this.imgEl = this.root.querySelector('[data-photo-img]')!;
    this.titleEl = this.root.querySelector('[data-photo-title]')!;
    this.metaEl = this.root.querySelector('[data-photo-meta]')!;
    this.exifCheckbox = this.root.querySelector('[data-exif-toggle]')!;

    this.exifCheckbox.addEventListener('change', () => {
      this.settings.update({ defaultExifStamp: this.exifCheckbox.checked });
      this.refreshPreview();
    });

    this.root.querySelector('[data-save-btn]')!.addEventListener('click', () => {
      if (this.currentPhoto) {
        this.exportPhoto(this.currentPhoto, this.exifCheckbox.checked);
      }
    });

    this.root.querySelector('[data-close-btn]')!.addEventListener('click', () => this.close());

    this.keyHandler = (e: KeyboardEvent) => {
      if (this.root.classList.contains('hidden')) return;
      if (e.code === 'KeyS') {
        e.preventDefault();
        if (this.currentPhoto) this.exportPhoto(this.currentPhoto, this.exifCheckbox.checked);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        this.close();
      }
    };
    window.addEventListener('keydown', this.keyHandler);

    uiRoot.appendChild(this.root);
  }

  public open(photo: PhotoCapturedEvent, onClose: () => void): void {
    this.currentPhoto = photo;
    this.onCloseCb = onClose;
    this.exifCheckbox.checked = this.settings.get().defaultExifStamp;
    this.titleEl.textContent = photo.subjectTag;
    this.metaEl.textContent = `${photo.zoneName} · ${RO.HUD.DAY_PREFIX} ${photo.day} · ${photo.timeStr} · ${photo.focalMm} mm · f/1.8 · ISO ${photo.iso}`;
    this.root.classList.remove('hidden');
    this.refreshPreview();
  }

  public close(): void {
    if (this.root.classList.contains('hidden')) return;
    this.root.classList.add('hidden');
    const cb = this.onCloseCb;
    this.onCloseCb = null;
    cb?.();
  }

  private async refreshPreview(): Promise<void> {
    if (!this.currentPhoto) return;
    const url = await composePhotoCanvas(this.currentPhoto, this.exifCheckbox.checked);
    this.imgEl.src = url;
  }

  public async exportPhoto(photo: PhotoCapturedEvent, includeExif: boolean, silent = false): Promise<boolean> {
    const finalDataUrl = await composePhotoCanvas(photo, includeExif);
    const stamp = `Branesti_Z${photo.day}_${photo.timeStr.replace(':', '')}_${photo.id.slice(-4)}.png`;
    const safeName = sanitizePhotoFilename(stamp);

    const api = getDesktopAPI();
    if (api?.isDesktop && typeof api.savePhotoToDesktop === 'function') {
      try {
        const res = await api.savePhotoToDesktop(finalDataUrl, safeName);
        if (res.ok) {
          if (!silent) this.bus.emit('toast', { text: RO.CAMERA.SAVED_TOAST, kind: 'success' });
          return true;
        }
      } catch {
        // Fall through to error toast
      }
      if (!silent) this.bus.emit('toast', { text: RO.CAMERA.SAVE_ERROR_TOAST, kind: 'danger' });
      return false;
    }

    // Clean browser fallback download when running in Vite dev
    try {
      const a = document.createElement('a');
      a.href = finalDataUrl;
      a.download = safeName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (!silent) this.bus.emit('toast', { text: RO.CAMERA.SAVED_BROWSER_TOAST, kind: 'success' });
      return true;
    } catch {
      if (!silent) this.bus.emit('toast', { text: RO.CAMERA.SAVE_ERROR_TOAST, kind: 'danger' });
      return false;
    }
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.keyHandler);
    this.root.remove();
  }
}

export function composePhotoCanvas(photo: PhotoCapturedEvent, includeExif: boolean): Promise<string> {
  if (!includeExif) return Promise.resolve(photo.dataUrl);

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width || 1280;
      canvas.height = img.height || 720;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Subtle crisp DSLR EXIF bar along bottom edge
      const barH = Math.max(46, Math.round(canvas.height * 0.068));
      ctx.fillStyle = 'rgba(8, 10, 16, 0.78)';
      ctx.fillRect(0, canvas.height - barH, canvas.width, barH);
      ctx.fillStyle = photo.nightVision ? '#7dffb0' : '#ff9b3d';
      ctx.fillRect(0, canvas.height - barH, canvas.width, 2);

      const fontSize = Math.max(15, Math.round(barH * 0.36));
      ctx.font = `700 ${fontSize}px Bahnschrift, "Segoe UI", Consolas, monospace`;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f2f5fa';
      ctx.textAlign = 'left';
      ctx.fillText(
        `${photo.subjectTag}  ·  ${photo.zoneName}`,
        18,
        canvas.height - barH * 0.5
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = photo.nightVision ? '#7dffb0' : '#d0dbe8';
      ctx.fillText(
        `BRĂNEȘTI, IF · ${RO.HUD.DAY_PREFIX} ${photo.day} · ${photo.timeStr} · ${photo.focalMm}mm f/1.8 ISO ${photo.iso}`,
        canvas.width - 18,
        canvas.height - barH * 0.5
      );

      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(photo.dataUrl);
    img.src = photo.dataUrl;
  });
}
