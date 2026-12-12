import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import { uiIcon } from './UiIcons';

/**
 * Romanian RO-ALERT emergency interstitial modal on run start.
 */
export class RoAlertModal {
  private root: HTMLDivElement;
  private onAck: (() => void) | null = null;

  constructor(uiRoot: HTMLElement, private bus: EventBus) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card ro-alert-card">
        <div style="color:#ff5252;font-weight:800;letter-spacing:0.12em;font-size:16px;margin-bottom:12px;display:flex;align-items:center;gap:8px;">
          ${uiIcon('alert', 18, '#ff5252')} ${RO.RO_ALERT.HEADER}
        </div>
        <p style="margin:0 0 22px;line-height:1.55;font-size:15px;color:#f4eaea;">
          ${RO.RO_ALERT.BODY}
        </p>
        <div style="display:flex;justify-content:flex-end;">
          <button class="btn btn-primary" data-ro-ack>${RO.RO_ALERT.ACK}</button>
        </div>
      </div>
    `;
    this.root.querySelector('[data-ro-ack]')!.addEventListener('click', () => {
      this.hide();
      this.onAck?.();
    });
    uiRoot.appendChild(this.root);
  }

  public show(onAck: () => void): void {
    this.onAck = onAck;
    this.root.classList.remove('hidden');
    this.bus.emit('sfxTrigger', { id: 'ro_alert' });
  }

  public hide(): void {
    this.root.classList.add('hidden');
  }

  public dispose(): void {
    this.root.remove();
  }
}
