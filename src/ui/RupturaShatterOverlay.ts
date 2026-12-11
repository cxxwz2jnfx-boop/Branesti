import { CONSTANTS } from '../config/Constants';
import { RO } from '../config/Strings_RO';

interface GlassShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  pts: [number, number][];
  color: string;
  alpha: number;
}

/**
 * Signature Shattering "Day 8" Overlay:
 * - 0.0 s - 1.8 s: Giant crimson "Day 8" (or "Day N") violently detaches center-screen as jagged spiderweb cracks spread across it
 * - 1.8 s: Deafening shatter bursts the typography into 42+ physics-driven falling crimson/glass shards across the viewport
 */
export class RupturaShatterOverlay {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private active = false;
  private elapsed = 0;
  private bursted = false;
  private dayNumber = 8;
  private shards: GlassShard[] = [];
  private cracks: { x1: number; y1: number; x2: number; y2: number; appearAt: number }[] = [];
  private onBurstCallback: (() => void) | null = null;

  constructor(uiRoot: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'ruptura-canvas hidden';
    this.ctx = this.canvas.getContext('2d')!;
    uiRoot.appendChild(this.canvas);
  }

  public start(dayNumber: number, onBurst: () => void): void {
    this.dayNumber = dayNumber;
    this.active = true;
    this.elapsed = 0;
    this.bursted = false;
    this.onBurstCallback = onBurst;
    this.shards = [];

    this.resize();
    this.canvas.classList.remove('hidden');

    // Generate deterministic spiderweb crack lines radiating across center typography
    const cx = this.canvas.width * 0.5;
    const cy = this.canvas.height * 0.48;
    this.cracks = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + (i % 3) * 0.11;
      const len = 70 + (i % 5) * 65;
      const x1 = cx + Math.cos(a) * 14;
      const y1 = cy + Math.sin(a) * 10;
      const x2 = cx + Math.cos(a) * len;
      const y2 = cy + Math.sin(a) * (len * 0.48);
      this.cracks.push({ x1, y1, x2, y2, appearAt: 0.25 + (i / 26) * 1.4 });
    }
  }

  public hide(): void {
    this.active = false;
    this.canvas.classList.add('hidden');
  }

  private resize(): void {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private spawnShards(): void {
    const cx = this.canvas.width * 0.5;
    const cy = this.canvas.height * 0.48;
    const count = CONSTANTS.RUPTURA.SHARD_COUNT; // 42 jagged shards
    const colors = ['#e03131', '#ff4d4d', '#9e131b', '#f2f5fa', '#ff9b9b'];

    for (let i = 0; i < count; i++) {
      const spreadX = (Math.random() - 0.5) * 440;
      const spreadY = (Math.random() - 0.5) * 115;
      const size = 16 + Math.random() * 44;
      const sides = 3 + Math.floor(Math.random() * 3);
      const pts: [number, number][] = [];
      for (let s = 0; s < sides; s++) {
        const ang = (s / sides) * Math.PI * 2 + Math.random() * 0.5;
        const r = size * (0.45 + Math.random() * 0.65);
        pts.push([Math.cos(ang) * r, Math.sin(ang) * r]);
      }
      this.shards.push({
        x: cx + spreadX,
        y: cy + spreadY,
        vx: spreadX * 1.55 + (Math.random() - 0.5) * 320,
        vy: -140 - Math.random() * 290,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        pts,
        color: colors[i % colors.length],
        alpha: 0.96,
      });
    }
  }

  public update(dt: number): void {
    if (!this.active) return;
    this.resize();
    this.elapsed += dt;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle crimson flash vignette during crack & burst
    const flashAlpha =
      this.elapsed < CONSTANTS.RUPTURA.SHATTER_BURST_SEC
        ? 0.28 + (this.elapsed / CONSTANTS.RUPTURA.SHATTER_BURST_SEC) * 0.25
        : Math.max(0, 0.55 - (this.elapsed - CONSTANTS.RUPTURA.SHATTER_BURST_SEC) * 0.25);

    if (flashAlpha > 0.01) {
      const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w * 0.65);
      grad.addColorStop(0, `rgba(180, 14, 24, ${flashAlpha * 0.35})`);
      grad.addColorStop(1, `rgba(12, 4, 8, ${flashAlpha})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    if (this.elapsed < CONSTANTS.RUPTURA.SHATTER_BURST_SEC) {
      // Phase 1a: Massive crimson "Day 8" shaking with spreading spiderweb cracks
      const t = this.elapsed / CONSTANTS.RUPTURA.SHATTER_BURST_SEC;
      const shake = (1 + t * 8) * (Math.random() - 0.5);
      const scale = 0.88 + Math.min(1, t * 2.5) * 0.22;

      ctx.save();
      ctx.translate(w * 0.5 + shake, h * 0.48 + shake * 0.6);
      ctx.scale(scale, scale);

      ctx.font = '900 132px Bahnschrift, "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(255, 24, 38, 0.85)';
      ctx.shadowBlur = 28;
      ctx.fillStyle = '#e6242f';
      ctx.fillText(`${RO.RUPTURA.LABEL} ${this.dayNumber}`, 0, 0);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffd0d4';
      ctx.strokeText(`${RO.RUPTURA.LABEL} ${this.dayNumber}`, 0, 0);
      ctx.restore();

      // Draw spiderweb glass cracks
      ctx.strokeStyle = 'rgba(248, 252, 255, 0.9)';
      ctx.lineWidth = 2.4;
      for (const c of this.cracks) {
        if (this.elapsed >= c.appearAt) {
          ctx.beginPath();
          ctx.moveTo(c.x1, c.y1);
          ctx.lineTo((c.x1 + c.x2) * 0.5 + 8, (c.y1 + c.y2) * 0.5 - 6);
          ctx.lineTo(c.x2, c.y2);
          ctx.stroke();
        }
      }
    } else {
      // Phase 1b: Shatter burst at 1.8 s
      if (!this.bursted) {
        this.bursted = true;
        this.spawnShards();
        this.onBurstCallback?.();
      }

      // Brief bright white-crimson impact flash right at 1.8 s
      const sinceBurst = this.elapsed - CONSTANTS.RUPTURA.SHATTER_BURST_SEC;
      if (sinceBurst < 0.18) {
        ctx.fillStyle = `rgba(255, 225, 228, ${0.75 * (1 - sinceBurst / 0.18)})`;
        ctx.fillRect(0, 0, w, h);
      }

      // Physics-driven falling crimson/glass shards
      let anyVisible = false;
      for (const sh of this.shards) {
        sh.vy += 1280 * dt; // Gravity
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.rot += sh.vrot * dt;
        sh.alpha = Math.max(0, sh.alpha - dt * 0.24);
        if (sh.y < h + 120 && sh.alpha > 0.02) {
          anyVisible = true;
          ctx.save();
          ctx.translate(sh.x, sh.y);
          ctx.rotate(sh.rot);
          ctx.globalAlpha = sh.alpha;
          ctx.fillStyle = sh.color;
          ctx.strokeStyle = 'rgba(255,255,255,0.8)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          sh.pts.forEach(([px, py], idx) => {
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      if (!anyVisible && sinceBurst > 1.8) {
        this.hide();
      }
    }
  }

  public dispose(): void {
    this.canvas.remove();
  }
}
