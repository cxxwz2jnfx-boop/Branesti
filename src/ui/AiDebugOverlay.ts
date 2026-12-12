import * as THREE from 'three';
import type { ScareBudgetSnapshot } from '../gameplay/ScareBudget';

export interface AiDebugRow {
  label: string;
  state: string;
  hp: number;
  maxHp: number;
  dist: number;
  waypoints: [number, number][];
  x: number;
  y: number;
  z: number;
}

/**
 * [F3] AI & Ecology Debug Overlay:
 * - Displays active entity cap (<=12), pacing phase, eclipse perception scale, scare budget cooldowns,
 *   and per-entity state/HP/distance table
 * - Renders live 3D A* NavGrid path polylines in cyan for active entities & patrols
 */
export class AiDebugOverlay {
  public visible = false;
  private root: HTMLDivElement;
  private pathLines: THREE.LineSegments;
  private pathGeo: THREE.BufferGeometry;
  private pathMat: THREE.LineBasicMaterial;

  constructor(uiRoot: HTMLElement, scene: THREE.Scene) {
    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:fixed;top:64px;left:14px;z-index:48;pointer-events:none;display:none;' +
      'background:rgba(10,14,20,0.86);border:1px solid rgba(90,196,255,0.45);border-radius:4px;' +
      'padding:10px 12px;font-family:var(--font-mono,monospace);font-size:11px;color:#d6e8f8;min-width:310px;max-width:440px;';
    uiRoot.appendChild(this.root);

    this.pathGeo = new THREE.BufferGeometry();
    this.pathMat = new THREE.LineBasicMaterial({ color: 0x45e6ff, transparent: true, opacity: 0.78 });
    this.pathLines = new THREE.LineSegments(this.pathGeo, this.pathMat);
    this.pathLines.visible = false;
    this.pathLines.frustumCulled = false;
    scene.add(this.pathLines);
  }

  public toggle(): boolean {
    this.visible = !this.visible;
    this.root.style.display = this.visible ? 'block' : 'none';
    this.pathLines.visible = this.visible;
    return this.visible;
  }

  public update(data: {
    pacingPhase: string;
    eclipsePhase: string;
    eclipseFactor: number;
    activeEntities: number;
    maxEntities: number;
    policeActive: number;
    budget: ScareBudgetSnapshot;
    rows: AiDebugRow[];
    getHeight: (x: number, z: number) => number;
  }): void {
    if (!this.visible) return;

    const b = data.budget;
    const rowsHtml =
      data.rows.length === 0
        ? `<div style="color:#7f93a8;">Nicio entitate activa in zona</div>`
        : data.rows
            .slice(0, 14)
            .map(
              (r) =>
                `<div style="display:flex;justify-content:space-between;gap:8px;border-top:1px solid rgba(255,255,255,0.06);padding-top:2px;">
                  <span style="color:#ffd166;">${r.label}</span>
                  <span style="color:#7ef2c8;">${r.state}</span>
                  <span>${Math.round(r.hp)}/${Math.round(r.maxHp)}</span>
                  <span style="color:#9eb5cc;">${Math.round(r.dist)}m (${r.waypoints.length}w)</span>
                </div>`
            )
            .join('');

    this.root.innerHTML = `
      <div style="font-weight:800;color:#58d8ff;margin-bottom:4px;">[F3] AI ECOLOGY & NAVGRID DEBUG</div>
      <div>PACING: <b>${data.pacingPhase}</b> · ECLIPSA: <b>${data.eclipsePhase}</b> (${data.eclipseFactor.toFixed(2)})</div>
      <div>ENTITATI ACTIVE: <b>${data.activeEntities}/${data.maxEntities}</b> · POLITIE ACTIVA: <b>${data.policeActive}</b></div>
      <div style="margin:4px 0;color:#c3d4e8;">
        SCARE BUDGET · Major: ${Math.ceil(b.majorCooldownLeft)}s | Minor: ${Math.ceil(b.minorCooldownLeft)}s | JS: ${Math.ceil(b.jumpscareCooldownLeft)}s | Calm: ${Math.ceil(b.postChaseCalmLeft)}s
      </div>
      <div style="margin-top:4px;">${rowsHtml}</div>
    `;

    // Rebuild 3D NavGrid path lines for all entities with active waypoints
    const pts: number[] = [];
    for (const r of data.rows) {
      if (r.waypoints.length === 0) continue;
      let prevX = r.x;
      let prevY = r.y + 0.45;
      let prevZ = r.z;
      for (const [wx, wz] of r.waypoints) {
        const wy = data.getHeight(wx, wz) + 0.45;
        pts.push(prevX, prevY, prevZ, wx, wy, wz);
        prevX = wx;
        prevY = wy;
        prevZ = wz;
      }
    }
    this.pathGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.pathGeo.computeBoundingSphere();
  }

  public dispose(): void {
    this.pathLines.parent?.remove(this.pathLines);
    this.pathGeo.dispose();
    this.pathMat.dispose();
    this.root.remove();
  }
}
