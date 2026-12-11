import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';

/**
 * Interactive 4-digit Romanian Security Safe Keypad Modal (clickable + keyboard digits).
 */
export class KeypadUI {
  private root: HTMLDivElement;
  private titleEl: HTMLElement;
  private hintEl: HTMLElement;
  private displayEl: HTMLElement;
  private statusEl: HTMLElement;

  private entered = '';
  private expectedCode = '1407';
  private onSuccessCb: (() => void) | null = null;
  private onCloseCb: (() => void) | null = null;
  private onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(uiRoot: HTMLElement, private bus: EventBus) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card keypad-card">
        <div class="keypad-kicker">${RO.INTERACTABLES.KEYPAD_TITLE}</div>
        <div class="keypad-title" data-kp-title></div>
        <div class="keypad-hint" data-kp-hint></div>
        <div class="keypad-display" data-kp-display>_ _ _ _</div>
        <div class="keypad-status" data-kp-status></div>
        <div class="keypad-grid">
          <button class="btn keypad-btn" data-digit="1">1</button>
          <button class="btn keypad-btn" data-digit="2">2</button>
          <button class="btn keypad-btn" data-digit="3">3</button>
          <button class="btn keypad-btn" data-digit="4">4</button>
          <button class="btn keypad-btn" data-digit="5">5</button>
          <button class="btn keypad-btn" data-digit="6">6</button>
          <button class="btn keypad-btn" data-digit="7">7</button>
          <button class="btn keypad-btn" data-digit="8">8</button>
          <button class="btn keypad-btn" data-digit="9">9</button>
          <button class="btn keypad-btn btn-danger" data-kp-clear>${RO.INTERACTABLES.KEYPAD_CLEAR}</button>
          <button class="btn keypad-btn" data-digit="0">0</button>
          <button class="btn keypad-btn btn-primary" data-kp-ok>${RO.INTERACTABLES.KEYPAD_ENTER}</button>
        </div>
        <button class="btn" style="margin-top:6px;" data-kp-close>${RO.INTERACTABLES.KEYPAD_CLOSE}</button>
      </div>
    `;

    this.titleEl = this.root.querySelector('[data-kp-title]')!;
    this.hintEl = this.root.querySelector('[data-kp-hint]')!;
    this.displayEl = this.root.querySelector('[data-kp-display]')!;
    this.statusEl = this.root.querySelector('[data-kp-status]')!;

    this.root.querySelectorAll<HTMLButtonElement>('[data-digit]').forEach((btn) => {
      btn.addEventListener('click', () => this.pushDigit(btn.dataset.digit!));
    });
    this.root.querySelector('[data-kp-clear]')!.addEventListener('click', () => this.clearDigits());
    this.root.querySelector('[data-kp-ok]')!.addEventListener('click', () => this.submit());
    this.root.querySelector('[data-kp-close]')!.addEventListener('click', () => this.close());

    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (!this.isOpen) return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        this.pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        this.entered = this.entered.slice(0, -1);
        this.updateDisplay();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.submit();
      }
    };
    window.addEventListener('keydown', this.onKeyDownBound);
    uiRoot.appendChild(this.root);
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(
    title: string,
    hint: string,
    expectedCode: string,
    onSuccess: () => void,
    onClose: () => void
  ): void {
    this.entered = '';
    this.expectedCode = expectedCode;
    this.onSuccessCb = onSuccess;
    this.onCloseCb = onClose;
    this.titleEl.textContent = title;
    this.hintEl.textContent = hint;
    this.statusEl.textContent = '';
    this.statusEl.style.color = '#9fb0c4';
    this.updateDisplay();
    this.root.classList.remove('hidden');
  }

  public close(): void {
    if (!this.isOpen) return;
    this.root.classList.add('hidden');
    const cb = this.onCloseCb;
    this.onCloseCb = null;
    this.onSuccessCb = null;
    cb?.();
  }

  private pushDigit(d: string): void {
    if (this.entered.length >= 4) return;
    this.entered += d;
    this.bus.emit('sfxTrigger', { id: 'flashlight_click' });
    this.updateDisplay();
    if (this.entered.length === 4) {
      this.submit();
    }
  }

  private clearDigits(): void {
    this.entered = '';
    this.statusEl.textContent = '';
    this.updateDisplay();
  }

  private submit(): void {
    if (this.entered === this.expectedCode) {
      this.statusEl.textContent = RO.INTERACTABLES.KEYPAD_OK;
      this.statusEl.style.color = '#7dffb0';
      this.bus.emit('sfxTrigger', { id: 'pickup' });
      const ok = this.onSuccessCb;
      this.onSuccessCb = null;
      ok?.();
      window.setTimeout(() => this.close(), 420);
    } else {
      this.statusEl.textContent = RO.INTERACTABLES.KEYPAD_ERR;
      this.statusEl.style.color = '#ff5252';
      this.bus.emit('sfxTrigger', { id: 'door_locked' });
      this.entered = '';
      this.updateDisplay();
    }
  }

  private updateDisplay(): void {
    const padded = (this.entered + '____').slice(0, 4).split('').join(' ');
    this.displayEl.textContent = padded;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.root.remove();
  }
}
