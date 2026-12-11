import * as THREE from 'three';

interface BloodDroplet {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  scale: number;
}

interface BloodPuddle {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  targetScale: number;
}

/**
 * Pooled theatrical blood-splatter & ground-puddle particle system
 * triggered when shooting or running over NPCs, police officers, or monsters.
 */
export class BloodSplatterFX {
  public readonly group = new THREE.Group();

  private readonly maxDroplets = 180;
  private droplets: BloodDroplet[] = [];
  private dropletInst: THREE.InstancedMesh;
  private dropletGeo: THREE.BufferGeometry;
  private dropletMat: THREE.MeshBasicMaterial;
  private dummy = new THREE.Object3D();

  private readonly maxPuddles = 32;
  private puddles: BloodPuddle[] = [];
  private puddleCursor = 0;
  private puddleGeo: THREE.BufferGeometry;
  private puddleMat: THREE.MeshBasicMaterial;

  constructor() {
    this.group.name = 'BloodSplatterFX';

    this.dropletGeo = new THREE.SphereGeometry(0.044, 6, 5);
    this.dropletMat = new THREE.MeshBasicMaterial({ color: 0xb50f16 });
    this.dropletInst = new THREE.InstancedMesh(this.dropletGeo, this.dropletMat, this.maxDroplets);
    this.dropletInst.frustumCulled = false;

    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < this.maxDroplets; i++) {
      this.droplets.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 1,
        scale: 1,
      });
      this.dropletInst.setMatrixAt(i, this.dummy.matrix);
    }
    this.dropletInst.instanceMatrix.needsUpdate = true;
    this.group.add(this.dropletInst);

    this.puddleGeo = new THREE.CircleGeometry(0.65, 12);
    this.puddleGeo.rotateX(-Math.PI / 2);
    this.puddleMat = new THREE.MeshBasicMaterial({
      color: 0x7c0b10,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    for (let i = 0; i < this.maxPuddles; i++) {
      const m = new THREE.Mesh(this.puddleGeo, this.puddleMat);
      m.visible = false;
      this.group.add(m);
      this.puddles.push({ mesh: m, age: 0, maxAge: 45, targetScale: 1 });
    }
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    count = 24,
    groundY = y - 1.0,
    isHeavyHit = false
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.maxDroplets && spawned < count; i++) {
      const d = this.droplets[i];
      if (d.active) continue;
      d.active = true;
      d.pos.set(x + (Math.random() - 0.5) * 0.25, y + (Math.random() - 0.5) * 0.25, z + (Math.random() - 0.5) * 0.25);
      const ang = Math.random() * Math.PI * 2;
      const spd = (isHeavyHit ? 3.5 : 1.8) + Math.random() * (isHeavyHit ? 5.8 : 3.4);
      d.vel.set(Math.cos(ang) * spd, (isHeavyHit ? 3.2 : 1.8) + Math.random() * 4.0, Math.sin(ang) * spd);
      d.age = 0;
      d.maxAge = 0.55 + Math.random() * 0.65;
      d.scale = (isHeavyHit ? 1.25 : 0.85) + Math.random() * 0.95;
      spawned++;
    }

    // Stamp a fresh crimson puddle decal onto the ground
    const p = this.puddles[this.puddleCursor % this.maxPuddles];
    this.puddleCursor++;
    p.mesh.position.set(x + (Math.random() - 0.5) * 0.45, groundY + 0.18, z + (Math.random() - 0.5) * 0.45);
    p.mesh.rotation.y = Math.random() * Math.PI * 2;
    p.targetScale = (isHeavyHit ? 1.55 : 0.85) + Math.random() * 0.6;
    p.mesh.scale.set(0.2, 1, 0.2);
    p.mesh.visible = true;
    p.age = 0;
    p.maxAge = 45;
  }

  public clearAll(): void {
    for (const d of this.droplets) d.active = false;
    for (const p of this.puddles) p.mesh.visible = false;
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < this.maxDroplets; i++) {
      this.dropletInst.setMatrixAt(i, this.dummy.matrix);
    }
    this.dropletInst.instanceMatrix.needsUpdate = true;
  }

  public update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.maxDroplets; i++) {
      const d = this.droplets[i];
      if (!d.active) continue;
      dirty = true;
      d.age += dt;
      if (d.age >= d.maxAge) {
        d.active = false;
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.dropletInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      d.vel.y -= 13.5 * dt;
      d.pos.addScaledVector(d.vel, dt);
      const shrink = 1 - d.age / d.maxAge;
      this.dummy.position.copy(d.pos);
      this.dummy.scale.setScalar(d.scale * shrink);
      this.dummy.updateMatrix();
      this.dropletInst.setMatrixAt(i, this.dummy.matrix);
    }
    if (dirty) {
      this.dropletInst.instanceMatrix.needsUpdate = true;
    }

    for (const p of this.puddles) {
      if (!p.mesh.visible) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.mesh.visible = false;
        continue;
      }
      const grow = Math.min(1, p.age * 4.5);
      const sc = p.targetScale * (0.25 + 0.75 * grow);
      p.mesh.scale.set(sc, 1, sc * 0.82);
    }
  }

  public dispose(): void {
    this.dropletGeo.dispose();
    this.dropletMat.dispose();
    this.dropletInst.dispose();
    this.puddleGeo.dispose();
    this.puddleMat.dispose();
  }
}
