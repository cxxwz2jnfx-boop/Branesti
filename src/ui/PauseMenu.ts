import { RO } from '../config/Strings_RO';
import { getDesktopAPI } from './PhotoFullscreenModal';

export interface PauseCallbacks {
  onResume: () => void;
  onGuide: () => void;
  onInventory: () => void;
  onMap: () => void;
  onSettings: () => void;
  onGallery: () => void;
  onManualSave: () => void;
  onSaveAndMenu: () => void;
  onSaveAndQuit: () => void;
}

export class PauseMenu {
  private root: HTMLDivElement;

  constructor(uiRoot: HTMLElement, private cb: PauseCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    const isDesktop = Boolean(getDesktopAPI()?.isDesktop);

    this.root.innerHTML = `
      <div class="panel-card" style="width:min(440px,92vw);padding:24px;display:flex;flex-direction:column;gap:10px;">
        <div style="font-size:22px;font-weight:800;letter-spacing:0.2em;color:#f5c842;text-align:center;margin-bottom:4px;">
          ${RO.PAUSE.TITLE}
        </div>
        <button class="btn btn-primary" data-p-resume>${RO.PAUSE.RESUME}</button>
        <button class="btn" data-p-settings>${RO.PAUSE.SETTINGS}</button>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button class="btn" data-p-inv>${RO.PAUSE.PAUSE_INVENTORY}</button>
          <button class="btn" data-p-map>${RO.PAUSE.PAUSE_MAP}</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button class="btn" data-p-save style="border-color:rgba(125,255,176,0.45);color:#b7ffd4;">${RO.PAUSE.SAVE_NOW}</button>
          <button class="btn" data-p-gallery>${RO.PAUSE.GALLERY}</button>
        </div>
        <button class="btn" data-p-guide style="border-color:rgba(245,200,66,0.38);color:#ffe4a8;">${RO.PAUSE.GUIDE}</button>
        <button class="btn" data-p-menu>${RO.PAUSE.SAVE_AND_MENU}</button>
        ${isDesktop ? `<button class="btn btn-danger" data-p-quit>${RO.PAUSE.QUIT_DESKTOP}</button>` : ''}
        <div style="margin-top:6px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);font-family:var(--font-mono);font-size:10.5px;color:#8fa2ba;text-align:center;line-height:1.6;">
          [1-9 / Rotiță] Slot · [Click St] Folosește/Trage · [F] Lanterna<br>
          [I] Rucsac · [M] Harta · [T] Telefon 112 · [B] DSLR · [R] Încarcă
        </div>
      </div>
    `;

    this.root.querySelector('[data-p-resume]')!.addEventListener('click', () => this.cb.onResume());
    this.root.querySelector('[data-p-guide]')!.addEventListener('click', () => this.cb.onGuide());
    this.root.querySelector('[data-p-inv]')!.addEventListener('click', () => this.cb.onInventory());
    this.root.querySelector('[data-p-map]')!.addEventListener('click', () => this.cb.onMap());
    this.root.querySelector('[data-p-settings]')!.addEventListener('click', () => this.cb.onSettings());
    this.root.querySelector('[data-p-gallery]')!.addEventListener('click', () => this.cb.onGallery());
    this.root.querySelector('[data-p-save]')!.addEventListener('click', () => this.cb.onManualSave());
    this.root.querySelector('[data-p-menu]')!.addEventListener('click', () => this.cb.onSaveAndMenu());
    this.root.querySelector('[data-p-quit]')?.addEventListener('click', () => this.cb.onSaveAndQuit());

    uiRoot.appendChild(this.root);
  }

  public show(): void {
    this.root.classList.remove('hidden');
  }

  public hide(): void {
    this.root.classList.add('hidden');
  }

  public dispose(): void {
    this.root.remove();
  }
}
