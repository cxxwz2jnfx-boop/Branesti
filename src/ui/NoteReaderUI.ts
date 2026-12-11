import { RO } from '../config/Strings_RO';

/**
 * Weathered-Paper Lore Document / Field Note Reader UI.
 */
export class NoteReaderUI {
  private root: HTMLDivElement;
  private titleEl: HTMLElement;
  private metaEl: HTMLElement;
  private bodyEl: HTMLElement;
  private onCloseCb: (() => void) | null = null;

  constructor(uiRoot: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="note-paper-card">
        <div class="note-paper-stamp">${RO.INTERACTABLES.NOTE_HEADER}</div>
        <h2 class="note-paper-title" data-note-title></h2>
        <div class="note-paper-meta" data-note-meta></div>
        <div class="note-paper-body" data-note-body></div>
        <div style="margin-top:20px;text-align:right;">
          <button class="btn btn-primary" data-note-close>${RO.INTERACTABLES.NOTE_CLOSE}</button>
        </div>
      </div>
    `;
    this.titleEl = this.root.querySelector('[data-note-title]')!;
    this.metaEl = this.root.querySelector('[data-note-meta]')!;
    this.bodyEl = this.root.querySelector('[data-note-body]')!;
    this.root.querySelector('[data-note-close]')!.addEventListener('click', () => this.close());
    uiRoot.appendChild(this.root);
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(title: string, meta: string, body: string, onClose: () => void): void {
    this.titleEl.textContent = title;
    this.metaEl.textContent = meta;
    this.bodyEl.textContent = body;
    this.onCloseCb = onClose;
    this.root.classList.remove('hidden');
  }

  public close(): void {
    if (!this.isOpen) return;
    this.root.classList.add('hidden');
    const cb = this.onCloseCb;
    this.onCloseCb = null;
    cb?.();
  }

  public dispose(): void {
    this.root.remove();
  }
}
