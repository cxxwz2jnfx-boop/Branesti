import { CONSTANTS } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import type { BranestiGIS } from '../gis/BranestiGIS';

export interface MinimapRenderData {
  visible: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  carX: number;
  carZ: number;
  gpsScrambled: boolean;
  timeSec: number;
  npcs: { x: number; z: number; name: string }[];
  officers: { x: number; z: number; isMascati: boolean; isStrict?: boolean }[];
  creatures: { x: number; z: number; type: string }[];
  creatureRadarRange?: number;
  safeHouses?: { x: number; z: number }[];
  homeCoords?: { x: number; z: number } | null;
  customPin?: { x: number; z: number } | null;
  isWanted?: boolean;
  waypoint?: { x: number; z: number };
  specialEvent?: { x: number; z: number; color: string; icon: string } | null;
}

/**
 * High-Clarity Pre-Rendered Live Corner Minimap HUD (no per-frame OSM redraw CPU lag).
 * Pre-renders the full Branesti topographic terrain, Lake Pustnicu, Padurea Pustnicu, village building blocks,
 * cased roads (amber DN3) and CFR railway once onto an offscreen 1024x1024 canvas, then blits cleanly every frame
 * with Safe Houses , Named Friends (cyan), Police Posts, Active Mission Star + dashed guidance line
 */
export class MinimapHUD {
  private root: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private baseCanvas: HTMLCanvasElement;
  private readonly baseSize = 1024;
  private frameSkip = 0;

  constructor(
    uiRoot: HTMLElement,
    private gis: BranestiGIS,
    onClickExpand?: () => void
  ) {
    this.root = document.createElement('div');
    this.root.className = 'minimap-wrap hidden';
    this.root.innerHTML = `
      <div class="minimap-header">
        <span>${RO.SMARTPHONE.MINIMAP_TITLE}</span>
        <span style="color:#9cb0c8;">N ↑</span>
      </div>
      <canvas class="minimap-canvas" width="186" height="186"></canvas>
      <div class="minimap-legend">
        <span><strong style="color:#ffd43b;">★</strong> Țintă</span>
        <span><strong style="color:#ffb84d;">⌂</strong> Casă</span>
        <span><strong style="color:#4ce8ff;">●</strong> Prieten</span>
        <span>[Tab]</span>
      </div>
    `;

    this.canvas = this.root.querySelector('canvas')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.baseCanvas = document.createElement('canvas');
    this.baseCanvas.width = this.baseSize;
    this.baseCanvas.height = this.baseSize;
    this.bakeStaticBaseMap();

    this.root.addEventListener('click', (e) => {
      e.stopPropagation();
      onClickExpand?.();
    });
    uiRoot.appendChild(this.root);
  }

  private bakeStaticBaseMap(): void {
    const ctx = this.baseCanvas.getContext('2d')!;
    const sz = this.baseSize;
    const half = CONSTANTS.WORLD.HALF_EXTENT;
    const toPx = (wx: number, wz: number): [number, number] => [
      ((wx + half) / (half * 2)) * sz,
      ((wz + half) / (half * 2)) * sz,
    ];

    // Deep slate night topographic ground + subtle tactical grid
    ctx.fillStyle = '#0e1622';
    ctx.fillRect(0, 0, sz, sz);
    ctx.strokeStyle = 'rgba(130, 155, 185, 0.07)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= sz; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, sz);
      ctx.moveTo(0, g);
      ctx.lineTo(sz, g);
      ctx.stroke();
    }

    // 1. Forests (rich dark emerald with subtle border)
    ctx.fillStyle = 'rgba(28, 72, 46, 0.72)';
    ctx.strokeStyle = 'rgba(56, 122, 78, 0.45)';
    ctx.lineWidth = 2;
    for (const f of this.gis.forests) {
      ctx.beginPath();
      for (let j = 0; j < f.outer.length; j++) {
        const [px, py] = toPx(f.outer[j][0], f.outer[j][1]);
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 2. Water (Lake Pustnicu & Pasarea channel with crisp shoreline)
    ctx.fillStyle = '#185f78';
    ctx.strokeStyle = '#38a3c4';
    ctx.lineWidth = 2.5;
    for (const w of this.gis.water) {
      ctx.beginPath();
      for (let j = 0; j < w.outer.length; j++) {
        const [px, py] = toPx(w.outer[j][0], w.outer[j][1]);
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 3. Village house blocks (clearly visible warm-slate footprints)
    ctx.fillStyle = 'rgba(110, 128, 152, 0.56)';
    ctx.strokeStyle = 'rgba(160, 182, 208, 0.28)';
    ctx.lineWidth = 1;
    for (const b of this.gis.buildings) {
      const [bx, by] = toPx(b.cx, b.cz);
      const s = Math.max(5, Math.min(18, (b.radius / (half * 2)) * sz * 1.9));
      ctx.fillRect(bx - s * 0.5, by - s * 0.5, s, s);
      ctx.strokeRect(bx - s * 0.5, by - s * 0.5, s, s);
    }

    // 4. Roads: dark casing pass, then crisp core (DN3 bright amber, secondary slate-white, residential clean grey)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const pass of ['casing', 'core'] as const) {
      for (const r of this.gis.roads) {
        const isDn3 = r.cls === 'primary' || r.ref === 'DN3';
        const isSec = r.cls === 'secondary' || r.cls === 'tertiary';
        if (pass === 'casing') {
          ctx.strokeStyle = '#070b12';
          ctx.lineWidth = isDn3 ? 11 : isSec ? 7 : 4.2;
        } else {
          ctx.strokeStyle = isDn3 ? '#ff9f43' : isSec ? '#a8bfd6' : 'rgba(162, 182, 205, 0.65)';
          ctx.lineWidth = isDn3 ? 7.2 : isSec ? 4.2 : 2.2;
        }
        ctx.beginPath();
        for (let j = 0; j < r.pts.length; j++) {
          const [px, py] = toPx(r.pts[j][0], r.pts[j][1]);
          if (j === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }

    // 5. CFR Railway (high-contrast sleepers)
    ctx.strokeStyle = '#1b1d24';
    ctx.lineWidth = 6;
    for (const rail of this.gis.railways) {
      ctx.beginPath();
      for (let j = 0; j < rail.pts.length; j++) {
        const [px, py] = toPx(rail.pts[j][0], rail.pts[j][1]);
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = '#e3b37a';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    for (const rail of this.gis.railways) {
      ctx.beginPath();
      for (let j = 0; j < rail.pts.length; j++) {
        const [px, py] = toPx(rail.pts[j][0], rail.pts[j][1]);
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  public update(d: MinimapRenderData): void {
    this.root.classList.toggle('hidden', !d.visible);
    if (!d.visible) return;

    // 20 Hz lightweight blit (zero CPU stutter)
    if (++this.frameSkip % 3 !== 0 && !d.gpsScrambled) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.fillStyle = '#0c131d';
    ctx.fillRect(0, 0, w, h);

    if (d.gpsScrambled) {
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,48,58,0.28)' : 'rgba(125,255,176,0.16)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 24 + Math.random() * 68, 2 + Math.random() * 4);
      }
      ctx.fillStyle = '#ff5252';
      ctx.font = '800 11px Bahnschrift, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('GPS BRUIAT', cx, cy + 4);
      return;
    }

    const half = CONSTANTS.WORLD.HALF_EXTENT;
    const viewRadius = 140;
    const scale = (w * 0.5) / viewRadius;
    const toPx = (wx: number, wz: number): [number, number] => [
      cx + (wx - d.playerX) * scale,
      cy + (wz - d.playerZ) * scale,
    ];

    // 1. Instant single drawImage blit of pre-rendered static map
    const pxPerMeter = this.baseSize / (half * 2);
    const srcCenterX = (d.playerX + half) * pxPerMeter;
    const srcCenterY = (d.playerZ + half) * pxPerMeter;
    const srcHalf = viewRadius * pxPerMeter;
    ctx.drawImage(
      this.baseCanvas,
      srcCenterX - srcHalf,
      srcCenterY - srcHalf,
      srcHalf * 2,
      srcHalf * 2,
      0,
      0,
      w,
      h
    );

    // 2. Safe Houses (golden house icon ) & Designated HOME Base (glowing emerald ACASA)
    if (d.safeHouses) {
      for (let i = 0; i < d.safeHouses.length; i++) {
        const sh = d.safeHouses[i];
        const [sx, sy] = toPx(sh.x, sh.z);
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        drawMiniHouse(ctx, sx, sy, '#ffd43b');
      }
    }
    if (d.homeCoords) {
      const [rawHx, rawHy] = toPx(d.homeCoords.x, d.homeCoords.z);
      const hx = Math.max(10, Math.min(w - 10, rawHx));
      const hy = Math.max(10, Math.min(h - 10, rawHy));
      drawMiniHouse(ctx, hx, hy, '#52ff9a');
      ctx.fillStyle = '#52ff9a';
      ctx.font = '800 8px Bahnschrift, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ACASĂ', hx, hy - 7);
      ctx.textAlign = 'left';
    }
    if (d.customPin) {
      const [rawPx, rawPy] = toPx(d.customPin.x, d.customPin.z);
      const ux = Math.max(8, Math.min(w - 8, rawPx));
      const uy = Math.max(8, Math.min(h - 8, rawPy));
      ctx.fillStyle = '#ff5fa2';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ux, uy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Compact non-overlapping landmarks
    const miniMeta: Record<string, { text: string; dy: number }> = {
      parc: { text: 'PARC', dy: -6 },
      licee: { text: 'LICEU', dy: 10 },
      magazin: { text: 'MAGAZIN', dy: 4 },
      primarie: { text: 'PRIMĂRIE', dy: -6 },
      politie: { text: 'POLIȚIE', dy: 9 },
      halta: { text: 'HALTA CFR', dy: 4 },
      pod: { text: 'POD', dy: 10 },
      canton: { text: 'CANTON', dy: -6 },
      biserica: { text: 'BISERICĂ', dy: 4 },
      cordon_vest: { text: 'DN3 VEST', dy: 10 },
      cordon_est: { text: 'DN3 EST', dy: -6 },
      gura_evacuare: { text: 'EVACUARE', dy: 4 },
    };
    ctx.font = '700 8.5px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    for (const lm of this.gis.landmarks.values()) {
      const [px, py] = toPx(lm.x, lm.z);
      if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;
      ctx.fillStyle = '#74c0fc';
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fill();
      const meta = miniMeta[lm.id] ?? { text: lm.nameRo.split('·')[0].trim().slice(0, 10), dy: 3 };
      ctx.fillStyle = 'rgba(7, 10, 16, 0.9)';
      ctx.fillText(meta.text, px + 5.5, py + meta.dy + 0.5);
      ctx.fillStyle = '#e5f0fc';
      ctx.fillText(meta.text, px + 5, py + meta.dy);
    }

    const pulse = 0.5 + 0.5 * Math.sin(d.timeSec * 4.2);

    // 4. Active Mission Waypoint (dashed golden guidance line + pulsing )
    if (d.waypoint) {
      const [rawWx, rawWy] = toPx(d.waypoint.x, d.waypoint.z);
      const wx = Math.max(10, Math.min(w - 10, rawWx));
      const wy = Math.max(10, Math.min(h - 10, rawWy));
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.5)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = `rgba(255, 212, 59, ${(0.45 + pulse * 0.55).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(wx, wy, 6.2 + pulse * 2.2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffd43b';
      ctx.font = '800 12px Bahnschrift, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', wx, wy + 4.2);
      ctx.textAlign = 'left';
    }

    // 5. Story Friend NPCs (cyan glowing pin)
    for (const npc of d.npcs) {
      const [px, py] = toPx(npc.x, npc.z);
      if (px < 4 || px > w - 4 || py < 4 || py > h - 4) continue;
      ctx.strokeStyle = `rgba(76, 232, 255, ${(0.4 + pulse * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, 5 + pulse * 1.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#4ce8ff';
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5b. Active Special Hour Event marker (pulsing beacon)
    if (d.specialEvent) {
      const [rawEx, rawEy] = toPx(d.specialEvent.x, d.specialEvent.z);
      const ex = Math.max(10, Math.min(w - 10, rawEx));
      const ey = Math.max(10, Math.min(h - 10, rawEy));
      ctx.strokeStyle = d.specialEvent.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey, 6.5 + pulse * 3.0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(ex, ey, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = d.specialEvent.color;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Police Romana posts (allied blue normally; pulsing red/blue sirens when WANTED)
    const strobe = Math.floor(d.timeSec * 5.0) % 2 === 0;
    for (const off of d.officers) {
      const [px, py] = toPx(off.x, off.z);
      if (px < 4 || px > w - 4 || py < 4 || py > h - 4) continue;
      if (d.isWanted || off.isMascati) {
        ctx.strokeStyle = strobe ? '#ff3842' : '#4c8bff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, 5.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = strobe ? '#ff3842' : '#3b82ff';
      } else {
        ctx.fillStyle = '#4c96ff';
      }
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Nearby creatures (55 m default, 115 m with Chioara glass eye)
    const radarMax = d.creatureRadarRange ?? 55;
    for (const cr of d.creatures) {
      if (Math.hypot(cr.x - d.playerX, cr.z - d.playerZ) > radarMax) continue;
      const [px, py] = toPx(cr.x, cr.z);
      if (px < 4 || px > w - 4 || py < 4 || py > h - 4) continue;
      ctx.fillStyle = '#ff2e3b';
      ctx.beginPath();
      ctx.arc(px, py, 3.4 + pulse * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Hatchback IF 07 BRN
    const [rawCx, rawCy] = toPx(d.carX, d.carZ);
    const carPx = Math.max(6, Math.min(w - 6, rawCx));
    const carPy = Math.max(6, Math.min(h - 6, rawCy));
    ctx.fillStyle = '#ff9b3d';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.4;
    ctx.fillRect(carPx - 4, carPy - 4, 8, 8);
    ctx.strokeRect(carPx - 4, carPy - 4, 8, 8);

    // 9. Player FOV cone & directional arrow
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-d.playerYaw);
    ctx.fillStyle = 'rgba(125, 255, 176, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 26, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#7dffb0';
    ctx.strokeStyle = '#07140d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.8, 6.2);
    ctx.lineTo(0, 3.2);
    ctx.lineTo(-5.8, 6.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  public dispose(): void {
    this.root.remove();
  }
}

function drawMiniHouse(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.fillStyle = '#090e16';
  ctx.beginPath();
  ctx.arc(x, y, 5.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 4.2);
  ctx.lineTo(x + 4.2, y - 0.5);
  ctx.lineTo(x + 3, y - 0.5);
  ctx.lineTo(x + 3, y + 3.5);
  ctx.lineTo(x - 3, y + 3.5);
  ctx.lineTo(x - 3, y - 0.5);
  ctx.lineTo(x - 4.2, y - 0.5);
  ctx.closePath();
  ctx.fill();
}
