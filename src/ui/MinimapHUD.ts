import { CONSTANTS } from '../config/Constants';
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
  npcs: { x: number; z: number; name: string; isDealer?: boolean }[];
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
 * Heading-Up Rotating Live Radar Minimap HUD:
 * - Rotates smoothly with player look yaw so "UP" is always straight ahead
 * - Orbiting N compass badge on the circular bezel
 * - High-visibility pulsing mission & custom GPS waypoints with edge-clamped distance chevrons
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
    this.root.title = 'Apasă [M] pentru Harta Mare';
    this.root.innerHTML = `
      <canvas class="minimap-canvas" width="192" height="192"></canvas>
      <div class="minimap-footer">[M] HARTA</div>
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

    ctx.fillStyle = '#0d1520';
    ctx.fillRect(0, 0, sz, sz);

    // Subtle radar grid
    ctx.strokeStyle = 'rgba(130, 155, 185, 0.06)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= sz; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, sz);
      ctx.moveTo(0, g);
      ctx.lineTo(sz, g);
      ctx.stroke();
    }

    // 1. Forests
    ctx.fillStyle = 'rgba(26, 70, 44, 0.74)';
    ctx.strokeStyle = 'rgba(56, 122, 78, 0.42)';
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

    // 2. Water
    ctx.fillStyle = '#165a74';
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

    // 3. Buildings
    ctx.fillStyle = 'rgba(116, 134, 158, 0.52)';
    ctx.strokeStyle = 'rgba(165, 186, 212, 0.24)';
    ctx.lineWidth = 1;
    for (const b of this.gis.buildings) {
      const [bx, by] = toPx(b.cx, b.cz);
      const s = Math.max(5, Math.min(18, (b.radius / (half * 2)) * sz * 1.9));
      ctx.fillRect(bx - s * 0.5, by - s * 0.5, s, s);
      ctx.strokeRect(bx - s * 0.5, by - s * 0.5, s, s);
    }

    // 4. Roads (cased for crystal readability)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const pass of ['casing', 'core'] as const) {
      for (const r of this.gis.roads) {
        const isDn3 = r.cls === 'primary' || r.ref === 'DN3';
        const isSec = r.cls === 'secondary' || r.cls === 'tertiary';
        if (pass === 'casing') {
          ctx.strokeStyle = '#070b12';
          ctx.lineWidth = isDn3 ? 12 : isSec ? 7.5 : 4.5;
        } else {
          ctx.strokeStyle = isDn3 ? '#ff9f43' : isSec ? '#b4c8dc' : 'rgba(168, 188, 210, 0.65)';
          ctx.lineWidth = isDn3 ? 7.5 : isSec ? 4.4 : 2.3;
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

    // 5. CFR Railway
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

    // 30 Hz smooth heading-up radar refresh
    if (++this.frameSkip % 2 !== 0 && !d.gpsScrambled) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const radarR = w * 0.5 - 6;

    ctx.clearRect(0, 0, w, h);

    // Clip everything inside sleek circular radar lens
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radarR, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#0b121c';
    ctx.fillRect(0, 0, w, h);

    if (d.gpsScrambled) {
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,48,58,0.28)' : 'rgba(125,255,176,0.16)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 24 + Math.random() * 68, 2 + Math.random() * 4);
      }
      ctx.fillStyle = '#ff5252';
      ctx.font = '800 11px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('GPS BRUIAT', cx, cy + 4);
      ctx.restore();
      return;
    }

    const half = CONSTANTS.WORLD.HALF_EXTENT;
    const viewRadius = 128;
    const scale = radarR / viewRadius;
    const cosY = Math.cos(d.playerYaw);
    const sinY = Math.sin(d.playerYaw);

    // Transform world (wx, wz) -> heading-up rotated radar pixel (rx, ry) so player's forward look is ALWAYS straight UP
    const toRadar = (wx: number, wz: number): [number, number] => {
      const dx = (wx - d.playerX) * scale;
      const dz = (wz - d.playerZ) * scale;
      return [cx + dx * cosY - dz * sinY, cy + dx * sinY + dz * cosY];
    };

    const clampToRim = (px: number, py: number, margin = 12): { x: number; y: number; clamped: boolean; ang: number } => {
      const vx = px - cx;
      const vy = py - cy;
      const dist = Math.hypot(vx, vy);
      const maxR = radarR - margin;
      if (dist <= maxR) {
        return { x: px, y: py, clamped: false, ang: Math.atan2(vy, vx) };
      }
      const k = maxR / Math.max(0.001, dist);
      return { x: cx + vx * k, y: cy + vy * k, clamped: true, ang: Math.atan2(vy, vx) };
    };

    // 1. Draw rotated static base map centered on player
    const pxPerMeter = this.baseSize / (half * 2);
    const mapScale = scale / pxPerMeter;
    const pBaseX = (d.playerX + half) * pxPerMeter;
    const pBaseY = (d.playerZ + half) * pxPerMeter;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(d.playerYaw);
    ctx.scale(mapScale, mapScale);
    ctx.drawImage(this.baseCanvas, -pBaseX, -pBaseY);
    ctx.restore();

    // Subtle distance rings inside radar
    ctx.strokeStyle = 'rgba(180, 208, 238, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radarR * 0.45, 0, Math.PI * 2);
    ctx.arc(cx, cy, radarR * 0.85, 0, Math.PI * 2);
    ctx.stroke();

    const pulse = 0.5 + 0.5 * Math.sin(d.timeSec * 4.5);

    // 2. Safe Houses & HOME Base
    if (d.safeHouses) {
      for (const sh of d.safeHouses) {
        const [sx, sy] = toRadar(sh.x, sh.z);
        if (Math.hypot(sx - cx, sy - cy) > radarR - 5) continue;
        drawMiniHouse(ctx, sx, sy, '#e6b84c');
      }
    }
    if (d.homeCoords) {
      const [hx, hy] = toRadar(d.homeCoords.x, d.homeCoords.z);
      const c = clampToRim(hx, hy, 11);
      drawMiniHouse(ctx, c.x, c.y, '#52ff9a');
    }

    // 3. Clean upright Landmark Labels (stay horizontally readable even while map rotates!)
    const miniMeta: Record<string, string> = {
      parc: 'PARC',
      licee: 'LICEU',
      magazin: 'MAGAZIN',
      primarie: 'PRIMARIE',
      politie: 'POLIȚIE',
      halta: 'GARA CFR',
      pod: 'POD',
      canton: 'CANTON',
      biserica: 'BISERICA',
      cordon_vest: 'DN3 V',
      cordon_est: 'DN3 E',
      gura_evacuare: 'EVAC',
    };
    ctx.font = '700 8px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const lm of this.gis.landmarks.values()) {
      const [px, py] = toRadar(lm.x, lm.z);
      if (Math.hypot(px - cx, py - cy) > radarR - 14) continue;
      ctx.fillStyle = '#74c0fc';
      ctx.beginPath();
      ctx.arc(px, py, 2.3, 0, Math.PI * 2);
      ctx.fill();
      const label = miniMeta[lm.id] ?? '';
      if (label) {
        ctx.fillStyle = 'rgba(7, 11, 18, 0.88)';
        ctx.fillText(label, px + 0.8, py - 4.2);
        ctx.fillStyle = '#dbe9f7';
        ctx.fillText(label, px, py - 5);
      }
    }

    // 4. NPCs (Friends = cyan, Contraband Dealers = warm orange diamond)
    for (const npc of d.npcs) {
      const [px, py] = toRadar(npc.x, npc.z);
      if (Math.hypot(px - cx, py - cy) > radarR - 6) continue;
      ctx.fillStyle = npc.isDealer ? '#ff922b' : '#4ce8ff';
      ctx.beginPath();
      ctx.arc(px, py, npc.isDealer ? 3.1 : 2.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Police Officers (blue normally; strobing red/blue when Wanted)
    const strobe = Math.floor(d.timeSec * 5.5) % 2 === 0;
    for (const off of d.officers) {
      const [px, py] = toRadar(off.x, off.z);
      if (Math.hypot(px - cx, py - cy) > radarR - 5) continue;
      if (d.isWanted || off.isMascati) {
        ctx.strokeStyle = strobe ? '#ff3842' : '#4c8bff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = strobe ? '#ff3842' : '#3b82ff';
      } else {
        ctx.fillStyle = '#4c96ff';
      }
      ctx.beginPath();
      ctx.arc(px, py, 3.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Nearby Threats / Ghosts
    const radarMax = d.creatureRadarRange ?? 55;
    for (const cr of d.creatures) {
      if (Math.hypot(cr.x - d.playerX, cr.z - d.playerZ) > radarMax) continue;
      const [px, py] = toRadar(cr.x, cr.z);
      if (Math.hypot(px - cx, py - cy) > radarR - 5) continue;
      ctx.fillStyle = '#ff2e3b';
      ctx.beginPath();
      ctx.arc(px, py, 3.3 + pulse * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Dacia Logan IF 07 BRN
    const [carX, carY] = toRadar(d.carX, d.carZ);
    const carC = clampToRim(carX, carY, 9);
    ctx.fillStyle = '#ffa94d';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.4;
    ctx.fillRect(carC.x - 3.6, carC.y - 3.6, 7.2, 7.2);
    ctx.strokeRect(carC.x - 3.6, carC.y - 3.6, 7.2, 7.2);

    // 8. HIGH-VISIBILITY Active Mission Waypoint (dashed glowing beam + big pulsing star OR edge arrow)
    if (d.waypoint) {
      const [rawWx, rawWy] = toRadar(d.waypoint.x, d.waypoint.z);
      const wp = clampToRim(rawWx, rawWy, 13);
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(wp.x, wp.y);
      ctx.stroke();
      ctx.setLineDash([]);

      if (wp.clamped) {
        drawRimChevron(ctx, wp.x, wp.y, wp.ang, '#ffd43b');
      } else {
        ctx.strokeStyle = `rgba(255, 212, 59, ${(0.5 + pulse * 0.5).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(wp.x, wp.y, 7 + pulse * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd43b';
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', wp.x, wp.y + 4.5);
      }
    }

    // 9. Custom User GPS Pin (bright magenta beacon + edge chevron)
    if (d.customPin) {
      const [rawPx, rawPy] = toRadar(d.customPin.x, d.customPin.z);
      const pin = clampToRim(rawPx, rawPy, 13);
      if (pin.clamped) {
        drawRimChevron(ctx, pin.x, pin.y, pin.ang, '#ff5fa2');
      } else {
        ctx.fillStyle = '#ff5fa2';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 10. Special Hour Event Beacon
    if (d.specialEvent) {
      const [rawEx, rawEy] = toRadar(d.specialEvent.x, d.specialEvent.z);
      const ev = clampToRim(rawEx, rawEy, 13);
      ctx.strokeStyle = d.specialEvent.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ev.x, ev.y, 6 + pulse * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = d.specialEvent.color;
      ctx.beginPath();
      ctx.arc(ev.x, ev.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 11. Center Player Vision Cone + Crisp Upward Arrow (Always points straight UP!)
    ctx.fillStyle = 'rgba(110, 245, 170, 0.16)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 34, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#6ef5aa';
    ctx.strokeStyle = '#06140c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8.5);
    ctx.lineTo(cx + 6, cy + 6);
    ctx.lineTo(cx, cy + 2.8);
    ctx.lineTo(cx - 6, cy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Outer sleek circular bezel + orbiting North ("N") indicator
    ctx.strokeStyle = d.isWanted ? (strobe ? '#ff4d4d' : '#4c8bff') : 'rgba(180, 206, 232, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radarR, 0, Math.PI * 2);
    ctx.stroke();

    // North is world (0, -1) -> rotated by playerYaw: (sin(yaw), -cos(yaw))
    const nX = cx + Math.sin(d.playerYaw) * radarR;
    const nY = cy - Math.cos(d.playerYaw) * radarR;
    ctx.fillStyle = '#0e1520';
    ctx.strokeStyle = '#e6b84c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(nX, nY, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd43b';
    ctx.font = '800 9px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nX, nY + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  public dispose(): void {
    this.root.remove();
  }
}

function drawMiniHouse(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.fillStyle = '#090e16';
  ctx.beginPath();
  ctx.arc(x, y, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 3.6);
  ctx.lineTo(x + 3.4, y - 0.5);
  ctx.lineTo(x + 2.5, y - 0.5);
  ctx.lineTo(x + 2.5, y + 3.0);
  ctx.lineTo(x - 2.5, y + 3.0);
  ctx.lineTo(x - 2.5, y - 0.5);
  ctx.lineTo(x - 3.4, y - 0.5);
  ctx.closePath();
  ctx.fill();
}

function drawRimChevron(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#070a10';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-4.5, 5.5);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-4.5, -5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
