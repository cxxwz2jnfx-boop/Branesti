import type { EventBus } from '../core/EventBus';

export class Toasts {
  private container: HTMLDivElement;

  constructor(uiRoot: HTMLElement, bus: EventBus) {
    this.container = document.createElement('div');
    this.container.className = 'toast-stack';
    uiRoot.appendChild(this.container);

    bus.on('toast', (ev) => this.show(ev.text, ev.kind ?? 'info'));
  }

  public show(text: string, kind: 'info' | 'warn' | 'danger' | 'success' = 'info'): void {
    const item = document.createElement('div');
    item.className = `toast-item ${kind}`;
    item.textContent = text;
    this.container.appendChild(item);
    window.setTimeout(() => item.remove(), 4200);
  }

  public dispose(): void {
    this.container.remove();
  }
}
