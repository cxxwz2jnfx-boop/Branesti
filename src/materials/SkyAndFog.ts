import * as THREE from 'three';
import { PALETTE } from '../config/Palette';

/**
 * Stylized sky dome (gradient, stars, moon disc, low drifting clouds) + synchronized scene FogExp2.
 */
export class SkyAndFog {
  public readonly group = new THREE.Group();
  public readonly domeMesh: THREE.Mesh;
  public readonly moonMesh: THREE.Mesh;
  public readonly uniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uStarIntensity: { value: number };
    uTime: { value: number };
    uCloudDensity: { value: number };
    uMoonDir: { value: THREE.Vector3 };
    uEclipseFactor: { value: number };
    uGodRays: { value: number };
  };

  private domeGeo: THREE.SphereGeometry;
  private domeMat: THREE.ShaderMaterial;
  private moonGeo: THREE.SphereGeometry;
  private moonMat: THREE.MeshBasicMaterial;
  private moonOrbitRadius = 1900;

  constructor() {
    this.group.name = 'SkyAndFog';

    this.uniforms = {
      uTopColor: { value: new THREE.Color(PALETTE.skyDayTop) },
      uHorizonColor: { value: new THREE.Color(PALETTE.skyDayHorizon) },
      uStarIntensity: { value: 0.0 },
      uTime: { value: 0.0 },
      uCloudDensity: { value: 0.35 },
      uMoonDir: { value: new THREE.Vector3(0.4, 0.36, -0.78).normalize() },
      uEclipseFactor: { value: 0.65 },
      uGodRays: { value: 1.0 },
    };

    this.domeGeo = new THREE.SphereGeometry(2400, 32, 20);
    this.domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform float uStarIntensity;
        uniform float uTime;
        uniform float uCloudDensity;
        uniform vec3 uMoonDir;
        uniform float uEclipseFactor;
        uniform float uGodRays;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.56));

          // Brooding storm-cloud ceiling
          float cloudMask = 0.0;
          if (h > 0.02) {
            vec2 uv = dir.xz / (h + 0.22) * 1.65 + vec2(uTime * 0.012, uTime * 0.005);
            float c = noise(uv) * 0.6 + noise(uv * 2.3 + 3.7) * 0.4;
            cloudMask = smoothstep(0.42 - uCloudDensity * 0.22, 0.82, c) * smoothstep(0.02, 0.24, h);
            vec3 darkCloud = mix(uTopColor * 0.56, uHorizonColor * 0.9, 0.44);
            col = mix(col, darkCloud, cloudMask * 0.64 * uCloudDensity);
          }

          // Iconic Branesti Eclipsed Black Sun + Crimson-Gold Corona + Radial God Rays
          vec3 sunDir = normalize(uMoonDir);
          float sunDot = clamp(dot(dir, sunDir), -1.0, 1.0);
          float ang = acos(sunDot);
          float discRadius = 0.052;
          vec3 coronaGold = vec3(1.0, 0.64, 0.26);
          vec3 coronaCrimson = vec3(0.92, 0.22, 0.26);
          vec3 coronaTint = mix(coronaGold, coronaCrimson, clamp((uEclipseFactor - 0.35) / 0.65, 0.0, 1.0));

          // Sharp fiery corona ring right outside the black solar disc + wide atmospheric halo
          float ringDist = abs(ang - discRadius);
          float ringGlow = exp(-ringDist * 68.0) * 1.45 + exp(-max(0.0, ang - discRadius) * 14.0) * 0.42;
          float outerHalo = pow(max(sunDot, 0.0), 12.0) * 0.26;

          // Radial volumetric god rays radiating out through the clouds (High+)
          float rayBoost = 0.0;
          if (uGodRays > 0.5 && sunDot > 0.55) {
            vec3 upRef = abs(sunDir.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
            vec3 sRight = normalize(cross(upRef, sunDir));
            vec3 sUp = cross(sunDir, sRight);
            float rayAng = atan(dot(dir, sUp), dot(dir, sRight));
            float rays = 0.5 + 0.5 * sin(rayAng * 12.0 + uTime * 0.14) * cos(rayAng * 5.0 - uTime * 0.08);
            float rayFade = smoothstep(0.55, 0.985, sunDot) * smoothstep(discRadius * 0.9, discRadius * 2.1, ang);
            rayBoost = rays * rayFade * 0.32 * (1.0 - cloudMask * 0.35);
          }

          col += coronaTint * (ringGlow + outerHalo + rayBoost) * (1.0 - cloudMask * 0.28);

          // Pitch-black occulted sun core
          float discMask = 1.0 - smoothstep(discRadius - 0.004, discRadius + 0.003, ang);
          col = mix(col, vec3(0.012, 0.012, 0.018), discMask);

          // Subtle pinpoint stars visible during Totality
          if (uStarIntensity > 0.02 && h > 0.12) {
            vec2 starUv = floor(dir.xz / (h + 0.18) * 155.0);
            float s = hash21(starUv);
            float twinkle = 0.65 + 0.35 * sin(uTime * 1.9 + s * 60.0);
            float star = step(0.9978, s) * twinkle * smoothstep(0.12, 0.42, h) * (1.0 - cloudMask * 0.88) * (1.0 - discMask);
            col += vec3(0.76, 0.84, 0.96) * star * uStarIntensity * 0.62;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.domeMesh = new THREE.Mesh(this.domeGeo, this.domeMat);
    this.domeMesh.renderOrder = -10;
    this.group.add(this.domeMesh);

    this.moonGeo = new THREE.SphereGeometry(52, 16, 12);
    this.moonMat = new THREE.MeshBasicMaterial({
      color: 0xdce6f5,
      fog: false,
    });
    this.moonMesh = new THREE.Mesh(this.moonGeo, this.moonMat);
    this.moonMesh.visible = false;
    this.group.add(this.moonMesh);
  }

  public setFarRadius(cameraFar: number): void {
    const safeDomeRadius = Math.max(220, cameraFar * 0.88);
    const s = safeDomeRadius / 2400;
    this.domeMesh.scale.setScalar(s);
    this.moonOrbitRadius = safeDomeRadius * 0.84;
    this.moonMesh.scale.setScalar(Math.max(0.14, s));
  }

  public update(
    timeSec: number,
    playerPos: THREE.Vector3,
    topColor: THREE.Color,
    horizonColor: THREE.Color,
    starIntensity: number,
    cloudDensity: number,
    moonDir: THREE.Vector3,
    eclipseFactor = 0.65,
    godRays = true
  ): void {
    this.group.position.set(playerPos.x, 0, playerPos.z);
    this.uniforms.uTime.value = timeSec;
    this.uniforms.uTopColor.value.copy(topColor);
    this.uniforms.uHorizonColor.value.copy(horizonColor);
    this.uniforms.uStarIntensity.value = starIntensity;
    this.uniforms.uCloudDensity.value = cloudDensity;
    this.uniforms.uMoonDir.value.copy(moonDir).normalize();
    this.uniforms.uEclipseFactor.value = eclipseFactor;
    this.uniforms.uGodRays.value = godRays ? 1.0 : 0.0;

    this.moonMesh.position.copy(moonDir).multiplyScalar(this.moonOrbitRadius);
    this.moonMesh.visible = false;
  }

  public dispose(): void {
    this.domeGeo.dispose();
    this.domeMat.dispose();
    this.moonGeo.dispose();
    this.moonMat.dispose();
  }
}
