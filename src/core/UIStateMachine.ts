import { RO } from '../config/Strings_RO';
import type { EventBus, UIState } from './EventBus';

/**
 * Single owner of Pointer Lock and modal UI state.
 * Handles pointerlockchange, pointerlockerror, focus loss auto-pause, and click-to-resume overlay.
 */
export class UIStateMachine {
  private current: UIState = 'loading';
  private previousBeforeSettings: UIState = 'main_menu';
  private canvas: HTMLCanvasElement;
  private bus: EventBus;
  private resumeOverlay: HTMLDivElement;
  private pauseInQuickMenus = false;
  private isPointerLocked = false;
  private qaBypassLock = false;
  private onPointerLockEscapeCb: (() => void) | null = null;

  private onPointerLockChangeBound: () => void;
  private onPointerLockErrorBound: () => void;
  private onWindowBlurBound: () => void;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement, bus: EventBus) {
    this.canvas = canvas;
    this.bus = bus;

    this.resumeOverlay = document.createElement('div');
    this.resumeOverlay.className = 'pointer-resume-overlay hidden';
    this.resumeOverlay.innerHTML = `<div class="pointer-resume-pill">${RO.PAUSE.CLICK_TO_RESUME}</div>`;
    this.resumeOverlay.addEventListener('click', () => {
      if (this.current === 'playing') {
        this.requestPointerLock();
      }
    });
    uiRoot.appendChild(this.resumeOverlay);

    this.onPointerLockChangeBound = () => this.handlePointerLockChange();
    this.onPointerLockErrorBound = () => this.handlePointerLockError();
    this.onWindowBlurBound = () => this.handleWindowBlur();

    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.addEventListener('pointerlockerror', this.onPointerLockErrorBound);
    window.addEventListener('blur', this.onWindowBlurBound);
  }

  public get state(): UIState {
    return this.current;
  }

  public get pointerLocked(): boolean {
    return this.isPointerLocked;
  }

  public setPauseInQuickMenus(enabled: boolean): void {
    this.pauseInQuickMenus = enabled;
  }

  public setPointerLockEscapeHandler(cb: (() => void) | null): void {
    this.onPointerLockEscapeCb = cb;
  }

  public setQABypassLock(enabled: boolean): void {
    this.qaBypassLock = enabled;
    if (enabled) {
      this.resumeOverlay.classList.add('hidden');
    }
  }

  public isSimulationPaused(): boolean {
    switch (this.current) {
      case 'loading':
      case 'main_menu':
      case 'paused':
      case 'ro_alert':
      case 'day_card':
      case 'photo_review':
      case 'gallery':
      case 'settings':
      case 'rest_modal':
      case 'end_screen':
        return true;
      case 'phone':
      case 'inventory':
      case 'board':
        return this.pauseInQuickMenus;
      case 'playing':
      case 'cinematic':
        return false;
    }
  }

  public isGameplayInputActive(): boolean {
    return this.current === 'playing';
  }

  public setState(next: UIState): void {
    if (this.current === next) return;
    if (next === 'settings' && this.current !== 'settings') {
      this.previousBeforeSettings = this.current;
    }
    this.current = next;

    if (next === 'playing') {
      this.requestPointerLock();
    } else {
      this.releasePointerLock();
      this.resumeOverlay.classList.add('hidden');
    }

    this.bus.emit('uiStateChanged', { state: next });
  }

  public closeSettings(): void {
    const target =
      this.previousBeforeSettings === 'paused' ||
      this.previousBeforeSettings === 'main_menu' ||
      this.previousBeforeSettings === 'playing'
        ? this.previousBeforeSettings
        : 'playing';
    this.setState(target);
  }

  public requestPointerLock(): void {
    if (this.qaBypassLock) return;
    if (document.pointerLockElement === this.canvas) {
      this.isPointerLocked = true;
      this.resumeOverlay.classList.add('hidden');
      return;
    }
    try {
      const promise = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          if (this.current === 'playing' && !this.qaBypassLock) {
            this.resumeOverlay.classList.remove('hidden');
          }
        });
      }
    } catch {
      if (this.current === 'playing' && !this.qaBypassLock) {
        this.resumeOverlay.classList.remove('hidden');
      }
    }
  }

  public releasePointerLock(): void {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore if already unlocked
      }
    }
    this.isPointerLocked = false;
  }

  private handlePointerLockChange(): void {
    const wasLocked = this.isPointerLocked;
    this.isPointerLocked = document.pointerLockElement === this.canvas;
    if (this.isPointerLocked) {
      this.resumeOverlay.classList.add('hidden');
    } else if (this.current === 'playing' && !this.qaBypassLock) {
      // Pressing Esc while pointer-locked exits pointer lock without firing keydown('Escape') in Chromium/Electron
      // Immediately open the full Pause Menu (Settings, Save, Guide) instead of getting stuck on "Click to resume".
      if (wasLocked && this.onPointerLockEscapeCb) {
        this.onPointerLockEscapeCb();
      } else {
        this.resumeOverlay.classList.remove('hidden');
      }
    }
  }

  private handlePointerLockError(): void {
    this.isPointerLocked = false;
    if (this.current === 'playing' && !this.qaBypassLock) {
      this.resumeOverlay.classList.remove('hidden');
    }
  }

  private handleWindowBlur(): void {
    if (this.current === 'playing' && !this.qaBypassLock) {
      this.setState('paused');
    }
  }

  public dispose(): void {
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.removeEventListener('pointerlockerror', this.onPointerLockErrorBound);
    window.removeEventListener('blur', this.onWindowBlurBound);
    this.resumeOverlay.remove();
  }
}
