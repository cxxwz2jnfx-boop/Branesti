import type { ActionName, SettingsManager } from './SettingsManager';

export class InputManager {
  private keysDown = new Set<string>();
  private keysPressed = new Set<string>();
  private mouseButtonsDown = new Set<number>();
  private mouseButtonsPressed = new Set<number>();
  private mouseDX = 0;
  private mouseDY = 0;
  private wheelDelta = 0;
  private settings: SettingsManager;
  private rebindCallback: ((code: string) => void) | null = null;

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onBlurBound: () => void;

  constructor(settings: SettingsManager) {
    this.settings = settings;

    this.onKeyDownBound = (e) => {
      if (this.rebindCallback) {
        e.preventDefault();
        const cb = this.rebindCallback;
        this.rebindCallback = null;
        cb(e.code);
        return;
      }
      if (e.code === 'Tab' || e.code === 'F3' || e.code === 'F11') {
        e.preventDefault();
      }
      if (!this.keysDown.has(e.code)) {
        this.keysPressed.add(e.code);
      }
      this.keysDown.add(e.code);
    };

    this.onKeyUpBound = (e) => {
      this.keysDown.delete(e.code);
    };

    this.onMouseMoveBound = (e) => {
      if (document.pointerLockElement) {
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      }
    };

    this.onMouseDownBound = (e) => {
      if (!this.mouseButtonsDown.has(e.button)) {
        this.mouseButtonsPressed.add(e.button);
      }
      this.mouseButtonsDown.add(e.button);
    };

    this.onMouseUpBound = (e) => {
      this.mouseButtonsDown.delete(e.button);
    };

    this.onWheelBound = (e) => {
      this.wheelDelta += e.deltaY;
    };

    this.onContextMenuBound = (e) => {
      e.preventDefault();
    };

    this.onBlurBound = () => {
      this.keysDown.clear();
      this.mouseButtonsDown.clear();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('wheel', this.onWheelBound, { passive: true });
    window.addEventListener('contextmenu', this.onContextMenuBound);
    window.addEventListener('blur', this.onBlurBound);
  }

  public startRebind(callback: (code: string) => void): void {
    this.rebindCallback = callback;
  }

  public cancelRebind(): void {
    this.rebindCallback = null;
  }

  public isCodeDown(code: string): boolean {
    return this.keysDown.has(code);
  }

  public wasCodePressed(code: string): boolean {
    return this.keysPressed.has(code);
  }

  public isActionDown(action: ActionName): boolean {
    const code = this.settings.get().keybinds[action];
    if (action === 'crouch') {
      return this.keysDown.has(code) || this.keysDown.has('ControlLeft') || this.keysDown.has('ControlRight');
    }
    if (action === 'sprint') {
      return this.keysDown.has(code) || this.keysDown.has('ShiftRight');
    }
    return this.keysDown.has(code);
  }

  public wasActionPressed(action: ActionName): boolean {
    const code = this.settings.get().keybinds[action];
    if (action === 'crouch') {
      return this.keysPressed.has(code) || this.keysPressed.has('ControlLeft');
    }
    return this.keysPressed.has(code);
  }

  public isMouseDown(button: number): boolean {
    return this.mouseButtonsDown.has(button);
  }

  public wasMousePressed(button: number): boolean {
    return this.mouseButtonsPressed.has(button);
  }

  public consumeMouseDelta(): { dx: number; dy: number } {
    const out = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = 0;
    this.mouseDY = 0;
    return out;
  }

  public consumeWheelDelta(): number {
    const w = this.wheelDelta;
    this.wheelDelta = 0;
    return w;
  }

  public endFrame(): void {
    this.keysPressed.clear();
    this.mouseButtonsPressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheelDelta = 0;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('wheel', this.onWheelBound);
    window.removeEventListener('contextmenu', this.onContextMenuBound);
    window.removeEventListener('blur', this.onBlurBound);
  }
}
