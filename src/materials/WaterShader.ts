import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import { PALETTE } from '../config/Palette';
import { SeededRandom } from '../core/Random';
import type { BranestiGIS } from '../gis/BranestiGIS';
import type { StylizedPalette } from './StylizedPalette';

/**
 * Lake Pustnicu stylized water shader:
 * Moody dark-teal water, low-frequency ripples, Fresnel reflections of sky/moon/lamps,
 * drifting low mist sheets, instanced swaying reeds (stufaris), boat wreck & wooden pontoons.
 */
export class WaterShader {
  public readonly group = new THREE.Group();
  private uniforms: {
    uTime: { value: number };
    uDeepColor: { value: THREE.Color };
    uShallowColor: { value: THREE.Color };
    uSkyColor: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
    uFogDensity: { value: number };
    uNightFactor: { value: number };
  };
  private waterMat: THREE.ShaderMaterial;
  private mistMat: THREE.MeshBasicMaterial;
  private mistPlanes: THREE.Mesh[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private reedsMesh: THREE.InstancedMesh | null = null;

  constructor(gis: BranestiGIS, palette: StylizedPalette) {
    this.group.name = 'LaculPustnicu';
    const rng = new SeededRandom(91204);

    this.uniforms = {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(PALETTE.lakeWater) },
      uShallowColor: { value: new THREE.Color(0x274d52) },
      uSkyColor: { value: new THREE.Color(PALETTE.skyDuskHorizon) },
      uFogColor: { value: new THREE.Color(PALETTE.skyNightHorizon) },
      uFogDensity: { value: 0.004 },
      uNightFactor: { value: 0.4 },
    };

    this.waterMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float w = sin(wp.x * 0.14 + uTime * 1.1) * 0.045 + cos(wp.z * 0.17 - uTime * 0.85) * 0.04;
          wp.y += w;
          vWave = w;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSkyColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uNightFactor;
        varying vec3 vWorldPos;
        varying float vWave;

        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          // Multi-octave stylized Carpathian lake ripples
          float w1 = cos(vWorldPos.x * 0.34 + uTime * 1.45) * 0.08 + sin(vWorldPos.z * 0.42 - uTime * 1.05) * 0.07;
          float w2 = sin((vWorldPos.x + vWorldPos.z) * 0.85 + uTime * 2.1) * 0.045;
          float nx = w1 + w2;
          float nz = sin(vWorldPos.z * 0.31 - uTime * 1.25) * 0.08 + cos((vWorldPos.x - vWorldPos.z) * 0.72 - uTime * 1.7) * 0.045;
          vec3 N = normalize(vec3(nx, 1.0, nz));

          float ndv = max(dot(viewDir, N), 0.0);
          float fresnel = pow(1.0 - ndv, 3.6);

          // Rich dark teal-emerald deep water with subtle crest highlights (never milky grey-white)
          vec3 deepTone = uDeepColor * mix(0.85, 0.42, uNightFactor);
          vec3 shallowTone = uShallowColor * mix(0.95, 0.48, uNightFactor);
          vec3 baseCol = mix(deepTone, shallowTone, clamp(0.32 + vWave * 4.5 + w2 * 3.0, 0.0, 1.0));

          // Tinted sky reflection + animated moon/corona specular glints
          vec3 reflCol = mix(uSkyColor * 0.58, vec3(0.35, 0.52, 0.62), 0.3);
          vec3 col = mix(baseCol, reflCol, clamp(fresnel * 0.55 + 0.06, 0.0, 0.62));

          vec3 lightDir = normalize(vec3(0.35, 0.62, 0.58));
          vec3 halfVec = normalize(lightDir + viewDir);
          float spec = pow(max(dot(N, halfVec), 0.0), 48.0);
          col += mix(vec3(0.72, 0.84, 0.92), vec3(0.95, 0.65, 0.45), uNightFactor) * spec * 0.45;

          // Exponential squared fog matching Three.js FogExp2
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, 0.95);
        }
      `,
    });

    this.mistMat = new THREE.MeshBasicMaterial({
      color: 0xc2d4db,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const reedPositions: [number, number, number][] = [];

    for (const poly of gis.water) {
      if (poly.outer.length < 3) continue;
      const shape = new THREE.Shape();
      poly.outer.forEach(([x, z], idx) => {
        if (idx === 0) shape.moveTo(x, -z);
        else shape.lineTo(x, -z);
      });
      shape.closePath();

      const geo = new THREE.ShapeGeometry(shape, 1);
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, this.waterMat);
      mesh.position.y = CONSTANTS.WORLD.WATER_LEVEL;
      mesh.receiveShadow = false;
      this.group.add(mesh);
      this.geometries.push(geo);

      // Sample shore points for swaying reeds (stufaris) & low lake mist sheets
      let cx = 0;
      let cz = 0;
      for (let i = 0; i < poly.outer.length; i++) {
        const [x, z] = poly.outer[i];
        cx += x;
        cz += z;
        if (Math.abs(x) > 640 || Math.abs(z) > 640) continue;
        if (i % 2 === 0 && reedPositions.length < 720) {
          for (let k = 0; k < 4; k++) {
            const rx = x + rng.range(-3.2, 3.2);
            const rz = z + rng.range(-3.2, 3.2);
            const ry = gis.elevation.getHeight(rx, rz);
            // Strictly keep shoreline reeds along the wet mud bank, NEVER out in open deep water
            if (ry > CONSTANTS.WORLD.WATER_LEVEL - 0.14 && ry < CONSTANTS.WORLD.WATER_LEVEL + 0.45) {
              reedPositions.push([rx, ry, rz]);
            }
          }
        }
      }

      cx /= poly.outer.length;
      cz /= poly.outer.length;
      if (Math.abs(cx) < 560 && Math.abs(cz) < 560) {
        const mistGeo = new THREE.PlaneGeometry(66, 66);
        mistGeo.rotateX(-Math.PI / 2);
        const mist = new THREE.Mesh(mistGeo, this.mistMat);
        mist.position.set(cx, CONSTANTS.WORLD.WATER_LEVEL + 0.65, cz);
        this.group.add(mist);
        this.mistPlanes.push(mist);
        this.geometries.push(mistGeo);
      }
    }

    // Build slender multi-stalk swaying shoreline reeds (no thick spiky cones)
    if (reedPositions.length > 0) {
      const reedGeo = new THREE.CylinderGeometry(0.015, 0.032, 1.15, 4);
      reedGeo.translate(0, 0.56, 0);
      this.reedsMesh = new THREE.InstancedMesh(reedGeo, palette.reedMat, reedPositions.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < reedPositions.length; i++) {
        const [x, y, z] = reedPositions[i];
        dummy.position.set(x, y - 0.1, z);
        dummy.rotation.set(rng.range(-0.12, 0.12), rng.range(0, Math.PI * 2), rng.range(-0.12, 0.12));
        const s = rng.range(0.75, 1.45);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        this.reedsMesh.setMatrixAt(i, dummy.matrix);
      }
      this.reedsMesh.instanceMatrix.needsUpdate = true;
      this.group.add(this.reedsMesh);
      this.geometries.push(reedGeo);
    }

    // Add stylized wooden fishing pontoon & boat wreck near Bridge Pustnicu shore
    const pod = gis.getLandmark('pod');
    this.buildLakeShoreProps(pod.x + 16, pod.z - 22, gis, palette);
  }

  private buildLakeShoreProps(x: number, z: number, gis: BranestiGIS, palette: StylizedPalette): void {
    const wy = CONSTANTS.WORLD.WATER_LEVEL;
    const pontoonGroup = new THREE.Group();
    pontoonGroup.position.set(x, wy + 0.25, z);

    const deckGeo = new THREE.BoxGeometry(6.5, 0.16, 2.2);
    const deck = new THREE.Mesh(deckGeo, palette.woodMat);
    deck.castShadow = true;
    deck.receiveShadow = true;
    pontoonGroup.add(deck);
    this.geometries.push(deckGeo);

    const postGeo = new THREE.CylinderGeometry(0.09, 0.09, 2.0, 6);
    for (const px of [-2.8, 0, 2.8]) {
      for (const pz of [-0.9, 0.9]) {
        const p = new THREE.Mesh(postGeo, palette.woodMat);
        p.position.set(px, -0.7, pz);
        pontoonGroup.add(p);
      }
    }
    this.geometries.push(postGeo);

    // Tilted wooden rowboat wreck half-submerged beside the pontoon
    const hullGeo = new THREE.BoxGeometry(3.2, 0.55, 1.25);
    const hull = new THREE.Mesh(hullGeo, palette.woodMat);
    hull.position.set(-4.5, -0.18, 3.2);
    hull.rotation.set(0.18, 0.52, -0.22);
    pontoonGroup.add(hull);
    this.geometries.push(hullGeo);

    this.group.add(pontoonGroup);
    void gis;
  }

  public update(
    timeSec: number,
    skyColor: THREE.Color,
    fogColor: THREE.Color,
    fogDensity: number,
    nightFactor: number
  ): void {
    this.uniforms.uTime.value = timeSec;
    this.uniforms.uSkyColor.value.copy(skyColor);
    this.uniforms.uFogColor.value.copy(fogColor);
    this.uniforms.uFogDensity.value = fogDensity;
    this.uniforms.uNightFactor.value = nightFactor;

    this.mistMat.opacity = 0.06 + nightFactor * 0.12;
    for (let i = 0; i < this.mistPlanes.length; i++) {
      this.mistPlanes[i].position.y = CONSTANTS.WORLD.WATER_LEVEL + 0.55 + Math.sin(timeSec * 0.35 + i) * 0.18;
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    this.waterMat.dispose();
    this.mistMat.dispose();
    this.reedsMesh?.dispose();
    this.geometries = [];
  }
}
