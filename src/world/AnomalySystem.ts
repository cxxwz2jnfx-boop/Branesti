import * as THREE from 'three';
import type { BranestiGIS } from '../gis/BranestiGIS';
import { createSignTexture } from '../materials/StylizedPalette';
import type { SubjectRecognitionCandidate } from '../player/HandheldCameraSystem';

export interface HiddenAnomalySpot {
  id: string;
  labelRo: string;
  x: number;
  y: number;
  z: number;
  captured: boolean;
}

/**
 * 20 Hidden IR & Xenon-Flash Anomalies scattered across all Branesti districts (Phase 4.2):
 * - Invisible to the naked eye; materialize vividly under DSLR Night Vision IR [N] or for 2.8 s after Xenon Flash
 * - Photographing them unlocks anomalies progress, Press Credibility & Lei rewards
 */
export class AnomalySystem {
  public readonly group = new THREE.Group();
  public readonly spots: HiddenAnomalySpot[] = [];

  private meshes: THREE.Mesh[] = [];
  private mat: THREE.MeshBasicMaterial;
  private geo: THREE.PlaneGeometry;
  private tex: THREE.CanvasTexture;
  private flashRevealTimer = 0;

  constructor(gis: BranestiGIS) {
    this.group.name = 'HiddenIRAnomalies';

    this.tex = createSignTexture(128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = '#52ff9a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w / 2, 8);
      ctx.lineTo(w / 2, h - 8);
      ctx.moveTo(8, h / 2);
      ctx.lineTo(w - 8, h / 2);
      ctx.stroke();
      ctx.fillStyle = '#a8ffd0';
      ctx.font = '800 13px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PUSTNICU', w / 2, h / 2 + 4);
    });

    this.mat = new THREE.MeshBasicMaterial({
      map: this.tex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.geo = new THREE.PlaneGeometry(1.45, 1.45);

    const parc = gis.getLandmark('parc');
    const prim = gis.getLandmark('primarie');
    const mag = gis.getLandmark('magazin');
    const licee = gis.getLandmark('licee');
    const halta = gis.getLandmark('halta');
    const pod = gis.getLandmark('pod');
    const canton = gis.getLandmark('canton');
    const biserica = gis.getLandmark('biserica');
    const politie = gis.getLandmark('politie');

    const rawSpecs: { label: string; x: number; z: number }[] = [
      { label: 'Sigiliul Foisorului (Parc)', x: parc.x + 6, z: parc.z - 5 },
      { label: 'Amprenta Termica DN3 Centru', x: parc.x + 18, z: parc.z + 14 },
      { label: 'Marcaj Arhiva Primarie', x: prim.x - 5, z: prim.z + 8 },
      { label: 'Cod Cordon Vest', x: prim.x - 28, z: prim.z + 2 },
      { label: 'Reflexie DVR Magazin', x: mag.x + 5, z: mag.z - 7 },
      { label: 'Simbol Alee Comerciala', x: mag.x + 22, z: mag.z + 10 },
      { label: 'Ecuatia Eclipsei (Licee)', x: licee.x - 8, z: licee.z + 11 },
      { label: 'Urma Teren Baschet', x: licee.x + 12, z: licee.z - 9 },
      { label: 'Orar Fantoma Peron CFR', x: halta.x - 7, z: halta.z + 5 },
      { label: 'Semaforul Blocat CFR', x: halta.x + 15, z: halta.z - 8 },
      { label: 'Vortex Podul Pustnicu', x: pod.x + 4, z: pod.z + 3 },
      { label: 'Inscriptie Ponton Lac', x: pod.x - 14, z: pod.z - 12 },
      { label: 'Cerc Runic Liziera Nord', x: pod.x + 26, z: pod.z + 18 },
      { label: 'Coordonate Foisor Canton', x: canton.x + 6, z: canton.z + 5 },
      { label: 'Trunchiul Arborelui Mort', x: canton.x - 18, z: canton.z - 14 },
      { label: 'Semn Silvic 1994', x: canton.x + 20, z: canton.z - 16 },
      { label: 'Crucea Inversata Biserica', x: biserica.x - 6, z: biserica.z + 8 },
      { label: 'Piatra Cimitirului', x: biserica.x + 14, z: biserica.z - 10 },
      { label: 'Dosar Sigilat Politie', x: politie.x + 5, z: politie.z + 8 },
      { label: 'Frecventa 104.7 Nord', x: parc.x - 24, z: parc.z - 22 },
    ];

    rawSpecs.forEach((sp, i) => {
      const y = gis.elevation.getWalkableHeight(sp.x, sp.z) + 1.45;
      const spot: HiddenAnomalySpot = {
        id: `anomaly_${String(i + 1).padStart(2, '0')}`,
        labelRo: `ANOMALIE IR: ${sp.label}`,
        x: sp.x,
        y,
        z: sp.z,
        captured: false,
      };
      this.spots.push(spot);

      const mesh = new THREE.Mesh(this.geo, this.mat);
      mesh.position.set(spot.x, spot.y, spot.z);
      this.group.add(mesh);
      this.meshes.push(mesh);
    });
    this.group.visible = false;
  }

  public notifyFlashFired(): void {
    this.flashRevealTimer = 2.8;
  }

  public markCaptured(id: string): boolean {
    const sp = this.spots.find((s) => s.id === id);
    if (!sp || sp.captured) return false;
    sp.captured = true;
    return true;
  }

  public getCapturedCount(): number {
    return this.spots.filter((s) => s.captured).length;
  }

  public collectCameraCandidates(out: SubjectRecognitionCandidate[]): void {
    for (const sp of this.spots) {
      if (sp.captured) continue;
      out.push({
        kind: 'clue',
        id: sp.id,
        labelRo: sp.labelRo,
        position: new THREE.Vector3(sp.x, sp.y, sp.z),
        requiresIR: this.flashRevealTimer <= 0,
        maxDist: 38,
      });
    }
  }

  public update(dt: number, timeSec: number, irActive: boolean, cameraPos: THREE.Vector3): void {
    this.flashRevealTimer = Math.max(0, this.flashRevealTimer - dt);
    const visible = irActive || this.flashRevealTimer > 0;
    this.group.visible = visible;
    if (!visible) return;

    const pulse = 0.62 + Math.sin(timeSec * 4.5) * 0.22;
    this.mat.opacity = irActive ? pulse : Math.min(0.85, (this.flashRevealTimer / 2.8) * 0.9);
    for (let i = 0; i < this.meshes.length; i++) {
      const m = this.meshes[i];
      m.visible = !this.spots[i].captured;
      if (m.visible) {
        m.lookAt(cameraPos.x, m.position.y, cameraPos.z);
      }
    }
  }

  public serializeCaptured(): string[] {
    return this.spots.filter((s) => s.captured).map((s) => s.id);
  }

  public deserializeCaptured(ids?: string[]): void {
    const set = new Set(ids ?? []);
    for (const s of this.spots) s.captured = set.has(s.id);
  }

  public dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
    this.tex.dispose();
  }
}
