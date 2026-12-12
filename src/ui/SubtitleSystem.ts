import type { EventBus } from '../core/EventBus';

export class SubtitleSystem {
  private box: HTMLDivElement;
  private hideTimer = 0;
  private suppressed = false;

  constructor(uiRoot: HTMLElement, bus: EventBus) {
    this.box = document.createElement('div');
    this.box.className = 'subtitle-box hidden';
    uiRoot.appendChild(this.box);

    bus.on('subtitle', (ev) => {
      this.box.textContent = ev.speaker ? `${ev.speaker}: ${ev.text}` : ev.text;
      this.hideTimer = ev.duration ?? 4.5;
      this.box.classList.toggle('hidden', this.suppressed);
    });
  }

  public setSuppressed(suppressed: boolean): void {
    this.suppressed = suppressed;
    this.box.classList.toggle('hidden', this.suppressed || this.hideTimer <= 0);
  }

  public setSize(size: 'small' | 'medium' | 'large'): void {
    this.box.style.fontSize = size === 'small' ? '13px' : size === 'large' ? '20px' : '16px';
  }

  public update(dt: number): void {
    if (this.hideTimer > 0) {
      this.hideTimer -= dt;
      if (this.hideTimer <= 0) {
        this.box.classList.add('hidden');
      }
    }
  }

  public dispose(): void {
    this.box.remove();
  }
}
