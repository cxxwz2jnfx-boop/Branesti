import { CONSTANTS } from '../config/Constants';
import type { BranestiGIS } from '../gis/BranestiGIS';
import type { SmartphoneRenderData } from './SmartphoneUI';
import { uiIcon } from './UiIcons';

/**
 * Full-Screen High-Clarity Interactive Cartographic Map of commune Branesti, Ilfov County ([M] key):
 * - Pre-baked high-DPI 1400x1400 topographic base (forests, lake, 285 buildings, cased DN3 + named Branesti streets, CFR railway)
 * - Smooth Mouse-Wheel Zoom (1.0x - 3.2x), Drag-to-Pan, Click-to-Set Custom GPS Pin
 * - Clean non-overlapping Landmark, District, Safe House, HOME, Friend NPC, Police & Special Hour layers + Filter Toggles
 */
export class FullMapUI {
  private root: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sideEl: HTMLDivElement;
  private zoomLabelEl: HTMLElement;
  private baseCanvas: HTMLCanvasElement;
  private readonly baseSize = 1400;

  private zoom = 1.18;
  private panX = 0; // world meters offset from center
  private panZ = 0;
  private isDragging = false;
  private dragMoved = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  private layers = {
    safeHouses: true,
    npcs: true,
    police: true,
    manholes: true,
    landmarks: true,
    fogOfWar: true,
    streets: true,
  };

  public customPin: { x: number; z: number } | null = null;
  private lastData: SmartphoneRenderData | null = null;
  private onCloseCb: (() => void) | null = null;
  private onPinChangedCb: ((pin: { x: number; z: number } | null) => void) | null = null;

  constructor(
    uiRoot: HTMLElement,
    private gis: BranestiGIS
  ) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.style.zIndex = '84';
    this.root.innerHTML = `
      <div class="panel-card fullmap-shell">
        <div class="fullmap-topbar">
          <div>
            <div class="inv-title" style="font-size:18px;letter-spacing:0.14em;">HARTĂ TACTICĂ · COMUNA BRĂNEȘTI, JUD. ILFOV</div>
            <div class="inv-sub">ROTIȚĂ = ZOOM · TRAGE = DEPLASARE · CLICK PE HARTA = PIN GPS PERSONAL</div>
          </div>
          <div style="display:flex;gap:7px;align-items:center;">
            <button class="btn" data-fm-zout style="padding:5px 11px;">−</button>
            <span data-fm-zlabel style="font-family:var(--font-mono);font-size:11.5px;color:#e6c24c;min-width:44px;text-align:center;">1.2×</span>
            <button class="btn" data-fm-zin style="padding:5px 11px;">+</button>
            <button class="btn" data-fm-center style="padding:5px 11px;">◎ Centrează</button>
            <button class="btn" data-fm-clearpin style="padding:5px 11px;">✕ Șterge Pin</button>
            <button class="btn btn-primary" data-fm-close style="padding:5px 13px;">Închide [M / Esc]</button>
          </div>
        </div>

        <div class="fullmap-body">
          <div class="fullmap-canvas-wrap">
            <canvas class="fullmap-canvas" width="960" height="580"></canvas>
            <div class="fullmap-compass-badge">N ↑</div>
            <div class="fullmap-scale-badge">SCARĂ REALĂ · 100 m</div>
          </div>
          <div class="fullmap-sidebar" data-fm-side></div>
        </div>
      </div>
    `;

    this.canvas = this.root.querySelector('.fullmap-canvas')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.sideEl = this.root.querySelector('[data-fm-side]')!;
    this.zoomLabelEl = this.root.querySelector('[data-fm-zlabel]')!;

    this.baseCanvas = document.createElement('canvas');
    this.baseCanvas.width = this.baseSize;
    this.baseCanvas.height = this.baseSize;
    this.bakeHighResBranestiMap();

    this.root.querySelector('[data-fm-close]')!.addEventListener('click', () => this.close());
    this.root.querySelector('[data-fm-zin]')!.addEventListener('click', () => this.adjustZoom(0.32));
    this.root.querySelector('[data-fm-zout]')!.addEventListener('click', () => this.adjustZoom(-0.32));
    this.root.querySelector('[data-fm-center]')!.addEventListener('click', () => {
      if (this.lastData) {
        this.panX = this.lastData.playerX;
        this.panZ = this.lastData.playerZ;
        this.zoom = 1.65;
        this.redraw();
      }
    });
    this.root.querySelector('[data-fm-clearpin]')!.addEventListener('click', () => {
      this.customPin = null;
      this.onPinChangedCb?.(null);
      this.renderSidebar();
      this.redraw();
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.adjustZoom(e.deltaY < 0 ? 0.22 : -0.22);
    }, { passive: false });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.isDragging = true;
      this.dragMoved = false;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging || !this.isOpen) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      if (Math.hypot(dx, dy) > 3) this.dragMoved = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      const scale = this.getPxPerMeter();
      this.panX = Math.max(-420, Math.min(420, this.panX - dx / scale));
      this.panZ = Math.max(-420, Math.min(420, this.panZ - dy / scale));
      this.redraw();
    });
    window.addEventListener('mouseup', (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      if (!this.dragMoved && this.isOpen && e.target === this.canvas) {
        const rect = this.canvas.getBoundingClientRect();
        const cx = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
        const cy = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
        const [wx, wz] = this.pxToWorld(cx, cy);
        this.customPin = { x: Math.round(wx), z: Math.round(wz) };
        this.onPinChangedCb?.(this.customPin);
        this.renderSidebar();
        this.redraw();
      }
    });

    uiRoot.appendChild(this.root);
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(
    data: SmartphoneRenderData,
    onClose: () => void,
    onPinChanged?: (pin: { x: number; z: number } | null) => void
  ): void {
    this.lastData = data;
    this.onCloseCb = onClose;
    this.onPinChangedCb = onPinChanged ?? null;
    this.panX = data.playerX * 0.45;
    this.panZ = data.playerZ * 0.45;
    this.zoom = 1.25;
    this.renderSidebar();
    this.root.classList.remove('hidden');
    this.redraw();
  }

  public close(): void {
    if (this.root.classList.contains('hidden')) return;
    this.root.classList.add('hidden');
    const cb = this.onCloseCb;
    this.onCloseCb = null;
    cb?.();
  }

  public updateLive(data: SmartphoneRenderData): void {
    if (!this.isOpen) return;
    this.lastData = data;
    this.redraw();
  }

  private adjustZoom(delta: number): void {
    this.zoom = Math.max(0.85, Math.min(3.4, this.zoom + delta));
    this.redraw();
  }

  private getPxPerMeter(): number {
    const half = CONSTANTS.WORLD.HALF_EXTENT;
    return (Math.min(this.canvas.width, this.canvas.height) / (half * 2)) * this.zoom;
  }

  private worldToPx(wx: number, wz: number): [number, number] {
    const s = this.getPxPerMeter();
    return [
      this.canvas.width * 0.5 + (wx - this.panX) * s,
      this.canvas.height * 0.5 + (wz - this.panZ) * s,
    ];
  }

  private pxToWorld(px: number, py: number): [number, number] {
    const s = this.getPxPerMeter();
    return [
      this.panX + (px - this.canvas.width * 0.5) / s,
      this.panZ + (py - this.canvas.height * 0.5) / s,
    ];
  }

  private bakeHighResBranestiMap(): void {
    const ctx = this.baseCanvas.getContext('2d')!;
    const sz = this.baseSize;
    const half = CONSTANTS.WORLD.HALF_EXTENT;
    const toPx = (wx: number, wz: number): [number, number] => [
      ((wx + half) / (half * 2)) * sz,
      ((wz + half) / (half * 2)) * sz,
    ];

    // Deep slate nocturnal topographic ground with subtle radial vignette
    const bgGrad = ctx.createRadialGradient(sz * 0.5, sz * 0.5, sz * 0.1, sz * 0.5, sz * 0.5, sz * 0.65);
    bgGrad.addColorStop(0, '#131d2d');
    bgGrad.addColorStop(1, '#090f19');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, sz, sz);

    // Subtle 50m cartographic grid lines
    ctx.strokeStyle = 'rgba(135, 168, 206, 0.075)';
    ctx.lineWidth = 1;
    const stepPx = (50 / (half * 2)) * sz;
    for (let g = 0; g <= sz; g += stepPx) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, sz);
      ctx.moveTo(0, g);
      ctx.lineTo(sz, g);
      ctx.stroke();
    }

    // 1. Padurea Pustnicu & green parks (layered emerald woodland shading)
    ctx.fillStyle = 'rgba(24, 78, 48, 0.76)';
    ctx.strokeStyle = 'rgba(66, 152, 96, 0.55)';
    ctx.lineWidth = 2.6;
    for (const f of this.gis.forests) {
      ctx.beginPath();
      f.outer.forEach(([x, z], idx) => {
        const [px, py] = toPx(x, z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 2. Lake Pustnicu & Pasarea channel (glowing teal bathymetry + crisp shoreline)
    ctx.fillStyle = '#145a74';
    ctx.strokeStyle = '#4ad0f0';
    ctx.lineWidth = 3.2;
    for (const wat of this.gis.water) {
      ctx.beginPath();
      wat.outer.forEach(([x, z], idx) => {
        const [px, py] = toPx(x, z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 3. Village Buildings with subtle drop shadow + architectural roofs
    for (const b of this.gis.buildings) {
      const [bx, by] = toPx(b.cx, b.cz);
      const s = Math.max(6.5, Math.min(22, (b.radius / (half * 2)) * sz * 2.0));
      ctx.fillStyle = 'rgba(4, 7, 12, 0.55)';
      ctx.fillRect(bx - s * 0.5 + 2, by - s * 0.5 + 2, s, s);
      ctx.fillStyle = 'rgba(128, 148, 174, 0.62)';
      ctx.strokeStyle = 'rgba(186, 206, 232, 0.35)';
      ctx.lineWidth = 1;
      ctx.fillRect(bx - s * 0.5, by - s * 0.5, s, s);
      ctx.strokeRect(bx - s * 0.5, by - s * 0.5, s, s);
    }

    // 4. Cased Roads (Glowing Amber DN3, Crisp Secondary Silver-Blue, Clean Residential Streets)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const pass of ['casing', 'core', 'centerline'] as const) {
      for (const r of this.gis.roads) {
        const isDn3 = r.cls === 'primary' || r.ref === 'DN3';
        const isSec = r.cls === 'secondary' || r.cls === 'tertiary';
        if (pass === 'centerline' && !isDn3) continue;
        if (pass === 'casing') {
          ctx.strokeStyle = '#060a10';
          ctx.lineWidth = isDn3 ? 16 : isSec ? 9.5 : 5.2;
          ctx.setLineDash([]);
        } else if (pass === 'core') {
          ctx.strokeStyle = isDn3 ? '#ff9f43' : isSec ? '#b4cce4' : 'rgba(164, 184, 208, 0.62)';
          ctx.lineWidth = isDn3 ? 10.2 : isSec ? 5.6 : 2.6;
          ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = 'rgba(255, 244, 214, 0.68)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([12, 10]);
        }
        ctx.beginPath();
        r.pts.forEach(([x, z], idx) => {
          const [px, py] = toPx(x, z);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    // 5. CFR Railway Line 800
    ctx.strokeStyle = '#14171f';
    ctx.lineWidth = 8;
    for (const rail of this.gis.railways) {
      ctx.beginPath();
      rail.pts.forEach(([x, z], idx) => {
        const [px, py] = toPx(x, z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    ctx.strokeStyle = '#e8ba78';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    for (const rail of this.gis.railways) {
      ctx.beginPath();
      rail.pts.forEach(([x, z], idx) => {
        const [px, py] = toPx(x, z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 6. Real OSM Street Names baked cleanly along major roads
    const drawnNames = new Set<string>();
    ctx.font = '700 13px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const r of this.gis.roads) {
      const nm = (r.name || '').trim();
      if (!nm || drawnNames.has(nm) || r.pts.length < 2) continue;
      if (drawnNames.size > 14) break;
      drawnNames.add(nm);
      const mid = r.pts[Math.floor(r.pts.length / 2)];
      const [mx, my] = toPx(mid[0], mid[1]);
      ctx.fillStyle = 'rgba(6, 10, 16, 0.85)';
      ctx.fillText(nm, mx + 1, my - 7);
      ctx.fillStyle = r.cls === 'primary' ? '#ffe0b2' : '#c6daf0';
      ctx.fillText(nm, mx, my - 8);
    }

    // 7. Distinct District Watermarks
    ctx.font = '800 22px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(130, 214, 158, 0.34)';
    const [fpX, fpY] = toPx(-280, 210);
    ctx.fillText('PĂDUREA PUSTNICU', fpX, fpY);
    ctx.fillStyle = 'rgba(104, 214, 245, 0.44)';
    const [lpX, lpY] = toPx(-290, 290);
    ctx.fillText('LACUL PUSTNICU', lpX, lpY);
    ctx.fillStyle = 'rgba(255, 196, 118, 0.5)';
    const [dnX, dnY] = toPx(-60, 28);
    ctx.fillText('BD. I. C. BRĂTIANU · DN3', dnX, dnY - 20);
    ctx.fillStyle = 'rgba(218, 228, 242, 0.28)';
    const [crX, crY] = toPx(40, 240);
    ctx.fillText('CARTIER HALTA CFR · LINIA 800', crX, crY);
  }

  private renderSidebar(): void {
    const data = this.lastData;
    const toggleBtn = (key: keyof typeof this.layers, label: string, color: string) =>
      `<button class="btn ${this.layers[key] ? 'btn-primary' : ''}" data-fm-layer="${key}" style="padding:5px 8px;font-size:11px;border-left:3px solid ${color};text-align:left;">${this.layers[key] ? '✓' : '○'} ${label}</button>`;

    const quickLandmarks = [
      { id: 'parc', label: 'Parcul Brănești' },
      { id: 'primarie', label: 'Primaria Brănești' },
      { id: 'politie', label: 'Postul de Poliție' },
      { id: 'magazin', label: 'Magazin Mixt' },
      { id: 'biserica', label: 'Biserica & Cimitir' },
      { id: 'halta', label: 'Halta CFR' },
      { id: 'pod', label: 'Podul Pustnicu' },
      { id: 'canton', label: 'Cantonul Silvic' },
    ];

    const pinInfo = this.customPin && data
      ? `Pin activ: ${Math.round(Math.hypot(this.customPin.x - data.playerX, this.customPin.z - data.playerZ))} m`
      : 'Click pe harta ca să pui un Pin GPS';

    this.sideEl.innerHTML = `
      <div class="fm-sec-title">STRATURI HARTĂ</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
        ${toggleBtn('safeHouses', 'Case Sigure ⌂', '#ffd43b')}
        ${toggleBtn('npcs', 'Localnici NPC', '#4ce8ff')}
        ${toggleBtn('police', 'Poliția Română', '#4c8bff')}
        ${toggleBtn('manholes', 'Canalizare', '#c8d4e0')}
        ${toggleBtn('landmarks', 'Repere Brănești', '#ff9b3d')}
        ${toggleBtn('fogOfWar', 'Ceață Explorare', '#94a3b8')}
      </div>

      <div class="fm-sec-title" style="margin-top:10px;">LEGENDA BRĂNEȘTI</div>
      <div class="fm-legend-list">
        <div><span style="color:#7dffb0;">▲</span> Tu (Poziția ta live)</div>
        <div><span style="color:#52ff9a;">⌂</span> <strong>ACASĂ (HOME)</strong> ${data?.homeCoords ? `· ${data.homeCoords.label.split('·')[0]}` : '· Nesetata'}</div>
        <div><span style="color:#ffd43b;">⌂</span> Case Sigure (Pat &amp; Seif)</div>
        <div><span style="color:#ffd43b;">★</span> Obiectiv Misiune Activă</div>
        <div><span style="color:#4ce8ff;">●</span> Prieteni Brănești (9 NPC)</div>
        <div><span style="color:#ff9b3d;">■</span> Mașina IF 07 BRN</div>
        <div><span style="color:#4c8bff;">●</span> Poliția Română ${data?.isWanted ? '<strong style="color:#ff5252;">(CAUTAT!)</strong>' : '(Aliat 112)'}</div>
        <div>${uiIcon('pin', 13, '#ff5fa2')} ${pinInfo}</div>
      </div>

      <div class="fm-sec-title" style="margin-top:10px;">FOCUS RAPID REPERE</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
        ${quickLandmarks
          .map((l) => `<button class="btn" data-fm-focus="${l.id}" style="padding:5px 6px;font-size:10.5px;text-align:left;">${l.label}</button>`)
          .join('')}
      </div>
    `;

    this.sideEl.querySelectorAll('[data-fm-layer]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = (b as HTMLElement).dataset.fmLayer as keyof typeof this.layers;
        this.layers[k] = !this.layers[k];
        this.renderSidebar();
        this.redraw();
      });
    });

    this.sideEl.querySelectorAll('[data-fm-focus]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = (b as HTMLElement).dataset.fmFocus as never;
        const lm = this.gis.landmarks.get(id);
        if (lm) {
          this.panX = lm.x;
          this.panZ = lm.z;
          this.zoom = 1.9;
          this.redraw();
        }
      });
    });
  }

  private redraw(): void {
    const data = this.lastData;
    if (!data) return;
    this.zoomLabelEl.textContent = `${this.zoom.toFixed(1)}×`;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.fillStyle = '#080e17';
    ctx.fillRect(0, 0, w, h);

    if (data.gpsScrambled) {
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,48,58,0.22)' : 'rgba(125,255,176,0.14)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 140, 3 + Math.random() * 6);
      }
      ctx.fillStyle = '#ff4d4d';
      ctx.font = '800 24px Bahnschrift, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SEMNAL GPS BRUIAT — OLIVER VARGA LEONARD IN APROPIERE!', w / 2, h / 2);
      ctx.textAlign = 'left';
      return;
    }

    // 1. Blit zoomed/panned high-res baked Branesti cartography
    const half = CONSTANTS.WORLD.HALF_EXTENT;
    const [topLeftX, topLeftY] = this.worldToPx(-half, -half);
    const [botRightX, botRightY] = this.worldToPx(half, half);
    ctx.drawImage(this.baseCanvas, topLeftX, topLeftY, botRightX - topLeftX, botRightY - topLeftY);

    // 2. Safe Houses
    if (this.layers.safeHouses) {
      for (const sh of data.safeHouses) {
        if (!sh.isSafeHouse) continue;
        const [px, py] = this.worldToPx(sh.x, sh.z);
        if (px < -12 || px > w + 12 || py < -12 || py > h + 12) continue;
        ctx.fillStyle = '#090e16';
        ctx.beginPath();
        ctx.arc(px, py, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd43b';
        ctx.beginPath();
        ctx.moveTo(px, py - 5);
        ctx.lineTo(px + 5, py - 0.5);
        ctx.lineTo(px + 3.4, py - 0.5);
        ctx.lineTo(px + 3.4, py + 4);
        ctx.lineTo(px - 3.4, py + 4);
        ctx.lineTo(px - 3.4, py - 0.5);
        ctx.lineTo(px - 5, py - 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 2b. Designated HOME Base (Emerald badge)
    if (data.homeCoords) {
      const [hx, hy] = this.worldToPx(data.homeCoords.x, data.homeCoords.z);
      ctx.fillStyle = '#061a10';
      ctx.beginPath();
      ctx.arc(hx, hy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#52ff9a';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = '#52ff9a';
      ctx.font = '900 11px Bahnschrift, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⌂ ACASĂ', hx, hy - 14);
      ctx.textAlign = 'left';
    }

    // 3. Sewer Manholes
    if (this.layers.manholes) {
      ctx.strokeStyle = '#d4e0ee';
      ctx.lineWidth = 1.6;
      for (const m of data.manholes) {
        if (!m.revealedOnMap) continue;
        const [px, py] = this.worldToPx(m.x, m.z);
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 4. Crisp non-overlapping Landmark Pills (respects Landmarks filter chip)
    if (this.layers.landmarks) {
      const lmMeta: Record<string, { text: string; dx: number; dy: number }> = {
        parc: { text: 'PARCUL BRĂNEȘTI', dx: -18, dy: -26 },
        licee: { text: 'ZONA LICEELOR', dx: -44, dy: 24 },
        magazin: { text: 'MAGAZIN MIXT', dx: 48, dy: 20 },
        primarie: { text: 'PRIMĂRIA BRĂNEȘTI', dx: -42, dy: -26 },
        politie: { text: 'POSTUL DE POLIȚIE', dx: 46, dy: -26 },
        halta: { text: 'HALTA BRĂNEȘTI-SAT CFR', dx: 0, dy: -22 },
        pod: { text: 'PODUL PUSTNICU', dx: 26, dy: -20 },
        canton: { text: 'CANTONUL SILVIC', dx: -24, dy: -22 },
        biserica: { text: 'BISERICA & CIMITIR', dx: 0, dy: -22 },
        cordon_vest: { text: 'CORDON DN3 VEST', dx: -22, dy: -22 },
        cordon_est: { text: 'CORDON DN3 EST', dx: 0, dy: -22 },
        gura_evacuare: { text: 'GURA DE EVACUARE', dx: 0, dy: -22 },
      };
      ctx.font = '800 10.5px "Barlow Condensed", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      for (const lm of this.gis.landmarks.values()) {
        const [px, py] = this.worldToPx(lm.x, lm.z);
        if (px < -40 || px > w + 40 || py < -20 || py > h + 20) continue;
        ctx.fillStyle = '#74c0fc';
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fill();
        const meta = lmMeta[lm.id] ?? { text: lm.nameRo.split('·')[0].trim(), dx: 0, dy: -22 };
        const tx = px + meta.dx;
        const ty = py + meta.dy;
        const tw = ctx.measureText(meta.text).width + 10;
        ctx.fillStyle = 'rgba(7, 11, 18, 0.9)';
        ctx.fillRect(tx - tw * 0.5, ty - 11, tw, 15);
        ctx.strokeStyle = 'rgba(116, 192, 252, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx - tw * 0.5, ty - 11, tw, 15);
        ctx.fillStyle = '#eef5ff';
        ctx.fillText(meta.text, tx, ty);
      }
    }

    // 4b. Fog-of-War shroud over unexplored districts (feathered punch-out over discovered 60m cells + player)
    if (this.layers.fogOfWar && !data.showAllLandmarks) {
      const fogCanvas = document.createElement('canvas');
      fogCanvas.width = w;
      fogCanvas.height = h;
      const fctx = fogCanvas.getContext('2d');
      if (fctx) {
        fctx.fillStyle = 'rgba(5, 8, 15, 0.68)';
        fctx.fillRect(0, 0, w, h);
        fctx.globalCompositeOperation = 'destination-out';
        const pxPerM = Math.abs(this.worldToPx(60, 0)[0] - this.worldToPx(0, 0)[0]) / 60;
        const revealR = Math.max(26, 95 * pxPerM);
        const punch = (wx: number, wz: number, r: number) => {
          const [cx, cy] = this.worldToPx(wx, wz);
          if (cx < -r || cx > w + r || cy < -r || cy > h + r) return;
          const g = fctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
          g.addColorStop(0, 'rgba(0,0,0,1)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          fctx.fillStyle = g;
          fctx.beginPath();
          fctx.arc(cx, cy, r, 0, Math.PI * 2);
          fctx.fill();
        };
        punch(data.playerX, data.playerZ, revealR * 1.15);
        for (const key of data.discoveredCells ?? []) {
          const [gx, gz] = key.split(',').map(Number);
          if (Number.isFinite(gx) && Number.isFinite(gz)) {
            punch(gx * 60, gz * 60, revealR);
          }
        }
        ctx.drawImage(fogCanvas, 0, 0);
      }
    }

    // 5. Friend NPCs
    if (this.layers.npcs) {
      ctx.font = '700 9.5px Bahnschrift, "Segoe UI", sans-serif';
      for (const npc of data.npcs) {
        const [px, py] = this.worldToPx(npc.x, npc.z);
        ctx.fillStyle = '#08121c';
        ctx.beginPath();
        ctx.arc(px, py, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ce8ff';
        ctx.beginPath();
        ctx.arc(px, py, 4.0, 0, Math.PI * 2);
        ctx.fill();
        const short = npc.name.startsWith('Comisar-Sef') ? 'Mihai Postolache' : npc.name;
        const tw = ctx.measureText(short).width + 8;
        ctx.fillStyle = 'rgba(6, 13, 22, 0.9)';
        ctx.fillRect(px - tw * 0.5, py + 7, tw, 13);
        ctx.fillStyle = '#9cf5ff';
        ctx.fillText(short, px, py + 17);
      }
    }

    // 6. Police Romana
    if (this.layers.police) {
      for (const off of data.officers) {
        const [px, py] = this.worldToPx(off.x, off.z);
        ctx.fillStyle = data.isWanted || off.isMascati ? '#ff3b45' : '#3b82ff';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, py, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    const [plx, ply] = this.worldToPx(data.playerX, data.playerZ);

    // 7. Active Mission Star + Dashed Guidance Line
    if (data.waypoint) {
      const [wx, wy] = this.worldToPx(data.waypoint.x, data.waypoint.z);
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(plx, ply);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(wx, wy, 10.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.font = '800 15px Bahnschrift, sans-serif';
      ctx.fillText('★', wx, wy + 5.5);
    }

    // 7b. Active Special Hour Event Beacon
    if (data.specialEvent) {
      const [ex, ey] = this.worldToPx(data.specialEvent.x, data.specialEvent.z);
      ctx.strokeStyle = data.specialEvent.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ex, ey, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = data.specialEvent.color;
      ctx.beginPath();
      ctx.arc(ex, ey, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '800 11px Bahnschrift, sans-serif';
      const lbl = `${data.specialEvent.icon} ${data.specialEvent.title}`;
      const lw = ctx.measureText(lbl).width + 12;
      ctx.fillStyle = 'rgba(10, 12, 22, 0.94)';
      ctx.fillRect(ex - lw * 0.5, ey - 32, lw, 16);
      ctx.strokeStyle = data.specialEvent.color;
      ctx.strokeRect(ex - lw * 0.5, ey - 32, lw, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(lbl, ex, ey - 20);
    }

    // 7c. Custom Click-to-Set User GPS Pin
    if (this.customPin) {
      const [ux, uy] = this.worldToPx(this.customPin.x, this.customPin.z);
      ctx.strokeStyle = 'rgba(255, 95, 162, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(plx, ply);
      ctx.lineTo(ux, uy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ff5fa2';
      ctx.beginPath();
      ctx.arc(ux, uy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ff9ec8';
      ctx.font = '800 10.5px Bahnschrift, sans-serif';
      ctx.fillText(`PIN (${Math.round(Math.hypot(this.customPin.x - data.playerX, this.customPin.z - data.playerZ))}m)`, ux, uy - 12);
    }

    // 8. Hatchback IF 07 BRN
    const [cx, cy] = this.worldToPx(data.carX, data.carZ);
    ctx.fillStyle = '#ff9b3d';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.6;
    ctx.fillRect(cx - 6, cy - 6, 12, 12);
    ctx.strokeRect(cx - 6, cy - 6, 12, 12);

    // 9. Player Arrow
    ctx.save();
    ctx.translate(plx, ply);
    ctx.rotate(-data.playerYaw);
    ctx.fillStyle = '#7dffb0';
    ctx.strokeStyle = '#07140d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 9);
    ctx.lineTo(0, 4.5);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = 'left';
  }

  public dispose(): void {
    this.root.remove();
  }
}
