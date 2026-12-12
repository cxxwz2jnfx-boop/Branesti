import { CONSTANTS } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import { uiIcon } from './UiIcons';

export interface ViewfinderState {
  visible: boolean;
  nightVision: boolean;
  focalMm: number;
  zoomLevel: number;
  day: number;
  timeStr: string;
  zoneName: string;
  battery: number;
  flashCooldown: number;
  afLocked: boolean;
  lockedLabel: string;
}

/**
 * Full-Screen Outlast-Style DSLR Viewfinder Overlay.
 */
export class CameraViewfinderUI {
  private root: HTMLDivElement;
  private topLeftEl: HTMLDivElement;
  private topRightEl: HTMLDivElement;
  private afBoxEl: HTMLDivElement;
  private afTagEl: HTMLDivElement;
  private zoomThumbEl: HTMLDivElement;
  private zoomLabelEl: HTMLDivElement;
  private telemetryEl: HTMLDivElement;

  constructor(uiRoot: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'viewfinder-overlay hidden';
    this.root.innerHTML = `
      <div class="vf-corner vf-tl"></div>
      <div class="vf-corner vf-tr"></div>
      <div class="vf-corner vf-bl"></div>
      <div class="vf-corner vf-br"></div>

      <div class="vf-top-bar">
        <div data-vf-tl></div>
        <div data-vf-tr></div>
      </div>

      <div class="vf-af-box" data-vf-af></div>
      <div class="vf-af-tag" data-vf-aftag></div>

      <div class="vf-zoom-bar">
        <span>120mm</span>
        <div class="vf-zoom-track"><div class="vf-zoom-thumb" data-vf-thumb style="bottom:0%"></div></div>
        <span data-vf-zval>24mm</span>
      </div>

      <div class="vf-bottom-bar">
        <div class="vf-telemetry-row" data-vf-tel></div>
        <div class="vf-hint-row">${RO.CAMERA.HINTS}</div>
      </div>
    `;

    this.topLeftEl = this.root.querySelector('[data-vf-tl]')!;
    this.topRightEl = this.root.querySelector('[data-vf-tr]')!;
    this.afBoxEl = this.root.querySelector('[data-vf-af]')!;
    this.afTagEl = this.root.querySelector('[data-vf-aftag]')!;
    this.zoomThumbEl = this.root.querySelector('[data-vf-thumb]')!;
    this.zoomLabelEl = this.root.querySelector('[data-vf-zval]')!;
    this.telemetryEl = this.root.querySelector('[data-vf-tel]')!;

    uiRoot.appendChild(this.root);
  }

  public update(s: ViewfinderState): void {
    this.root.classList.toggle('hidden', !s.visible);
    if (!s.visible) return;

    this.root.classList.toggle('ir-mode', s.nightVision);
    const irBadge = s.nightVision ? RO.CAMERA.IR_ON : RO.CAMERA.IR_OFF;
    this.topLeftEl.innerHTML = `<span class="vf-rec-dot"></span>${RO.CAMERA.VIEWFINDER_BRAND} · ${irBadge}`;

    // 4-segment battery bar
    const segs = Math.ceil((s.battery / 100) * 4);
    const batGlyph = '▮'.repeat(Math.max(0, segs)) + '▯'.repeat(Math.max(0, 4 - segs));
    const flashText =
      s.flashCooldown <= 0.05
        ? `${uiIcon('bolt', 13, '#ffd43b')} ${RO.CAMERA.FLASH_READY}`
        : `${uiIcon('bolt', 13, '#94a3b8')} ${RO.CAMERA.FLASH_CHARGING} (${Math.ceil(s.flashCooldown)}s)`;
    this.topRightEl.innerHTML = `${flashText} &nbsp;|&nbsp; BAT [${batGlyph}] ${Math.round(s.battery)}%`;

    this.afBoxEl.classList.toggle('locked', s.afLocked);
    this.afTagEl.textContent = s.afLocked ? `${RO.CAMERA.AF_LOCKED} · SUBIECT: ${s.lockedLabel}` : '';

    const zPct =
      ((s.zoomLevel - CONSTANTS.CAMERA_DSLR.MIN_ZOOM) /
        (CONSTANTS.CAMERA_DSLR.MAX_ZOOM - CONSTANTS.CAMERA_DSLR.MIN_ZOOM)) *
      100;
    this.zoomThumbEl.style.bottom = `${Math.max(0, Math.min(96, zPct))}%`;
    this.zoomLabelEl.textContent = `${s.focalMm}mm (${s.zoomLevel.toFixed(1)}×)`;

    const iso = s.nightVision ? 6400 : 3200;
    this.telemetryEl.innerHTML = `
      <span>${s.focalMm} mm · f/1.8 · 1/60 · ISO ${iso}</span>
      <span>BRĂNEȘTI, IF · ${RO.HUD.DAY_PREFIX} ${s.day} · ${s.timeStr} · ${s.zoneName}</span>
    `;
  }

  public dispose(): void {
    this.root.remove();
  }
}
