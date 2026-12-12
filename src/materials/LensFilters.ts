import { BlendFunction, Effect } from 'postprocessing';
import { Uniform } from 'three';
import type { LensProfileId } from '../config/Constants';

const LENS_FILTERS_FRAGMENT = /* glsl */ `
  uniform int uProfile;       // 0 = Standard, 1 = DSLR 35mm, 2 = Bodycam, 3 = VHS
  uniform float uTime;
  uniform float uDof;         // 0 or 1 (DSLR viewfinder shallow-depth optical bokeh only)
  uniform float uGrain;       // 0..1
  uniform float uChromatic;   // 0..1
  uniform float uVignette;    // 0..1
  uniform float uHallucinate; // 0..1 (sanity < 30 lens warp)
  uniform float uDread;       // 0..1
  uniform float uHighEffect;  // 0..1 psychedelic Amsterdam high effect
  uniform float uDrunkEffect; // 0..1 warm double-vision drunk sway effect

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec2 p = uv;

    // Bodycam subtle barrel curvature
    if (uProfile == 2) {
      vec2 c = uv - 0.5;
      float r2 = dot(c, c);
      p = 0.5 + c * (1.0 + 0.16 * r2);
    }

    // Subtle hallucination warp when sanity drops below 30
    if (uHallucinate > 0.01) {
      p.x += sin(uv.y * 12.0 + uTime * 3.2) * 0.0045 * uHallucinate;
      p.y += cos(uv.x * 10.0 - uTime * 2.5) * 0.0035 * uHallucinate;
    }

    // Dreamy swaying lens drift when high
    if (uHighEffect > 0.01) {
      p.x += sin(uv.y * 7.5 + uTime * 2.1) * 0.0075 * uHighEffect;
      p.y += cos(uv.x * 6.2 + uTime * 1.7) * 0.006 * uHighEffect;
    }

    // Slow drunken sway drift when intoxicated
    if (uDrunkEffect > 0.01) {
      p.x += sin(uTime * 1.35 + uv.y * 3.0) * 0.009 * uDrunkEffect;
      p.y += cos(uTime * 1.05 + uv.x * 2.4) * 0.007 * uDrunkEffect;
    }

    vec2 centered = p - 0.5;
    float edgeDist = length(centered);

    // Chromatic aberration offset
    float ca =
      uChromatic * 0.0042 +
      (uProfile == 3 ? 0.0022 : 0.0) +
      uHallucinate * 0.003 +
      uHighEffect * (0.0075 + 0.003 * sin(uTime * 2.4));
    vec2 caDir = centered * ca;

    float r = texture2D(inputBuffer, clamp(p + caDir, 0.001, 0.999)).r;
    float g = texture2D(inputBuffer, clamp(p, 0.001, 0.999)).g;
    float b = texture2D(inputBuffer, clamp(p - caDir, 0.001, 0.999)).b;
    vec3 col = vec3(r, g, b);

    // DSLR viewfinder-only shallow-aperture optical bokeh around focus center
    if (uDof > 0.5) {
      float blurR = smoothstep(0.18, 0.65, edgeDist) * 0.0055;
      if (blurR > 0.0002) {
        vec3 acc = col * 0.28;
        acc += texture2D(inputBuffer, clamp(p + vec2(blurR, 0.0), 0.001, 0.999)).rgb * 0.12;
        acc += texture2D(inputBuffer, clamp(p + vec2(-blurR, 0.0), 0.001, 0.999)).rgb * 0.12;
        acc += texture2D(inputBuffer, clamp(p + vec2(0.0, blurR), 0.001, 0.999)).rgb * 0.12;
        acc += texture2D(inputBuffer, clamp(p + vec2(0.0, -blurR), 0.001, 0.999)).rgb * 0.12;
        acc += texture2D(inputBuffer, clamp(p + vec2(blurR * 0.72, blurR * 0.72), 0.001, 0.999)).rgb * 0.06;
        acc += texture2D(inputBuffer, clamp(p + vec2(-blurR * 0.72, blurR * 0.72), 0.001, 0.999)).rgb * 0.06;
        acc += texture2D(inputBuffer, clamp(p + vec2(blurR * 0.72, -blurR * 0.72), 0.001, 0.999)).rgb * 0.06;
        acc += texture2D(inputBuffer, clamp(p + vec2(-blurR * 0.72, -blurR * 0.72), 0.001, 0.999)).rgb * 0.06;
        col = acc;
      }
    }

    // HDR-safe grading per lens profile
    if (uProfile == 1) {
      vec3 safeCol = clamp(col, 0.0, 1.0);
      vec3 curved = safeCol * safeCol * (3.0 - 2.0 * safeCol);
      vec3 hdrExcess = max(col - 1.0, 0.0);
      col = mix(safeCol, curved, 0.22) + hdrExcess;
      col.r *= 1.025;
      col.b *= 0.985;
    } else if (uProfile == 2) {
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(luma), 0.34);
      col *= vec3(0.95, 0.99, 1.06);
    } else if (uProfile == 3) {
      float scan = 0.92 + 0.08 * sin(uv.y * 540.0 + uTime * 6.0);
      col *= scan;
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(luma * 1.03, luma * 0.98, luma * 0.92), 0.22);
    }

    // Warm vibrant psychedelic color pulse while high
    if (uHighEffect > 0.01) {
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 saturated = mix(vec3(luma), col, 1.0 + 0.55 * uHighEffect);
      vec3 tint = vec3(
        0.98 + 0.14 * sin(uTime * 1.4 + uv.x * 3.0),
        1.04 + 0.12 * sin(uTime * 1.8 + 2.0 + uv.y * 3.0),
        0.96 + 0.16 * cos(uTime * 1.2 + 4.0)
      );
      col = mix(col, saturated * tint, uHighEffect * 0.72);
    }

    // Warm double-vision blur when drunk
    if (uDrunkEffect > 0.02) {
      vec2 dblOff = vec2(cos(uTime * 1.2) * 0.011, sin(uTime * 0.9) * 0.006) * uDrunkEffect;
      vec3 ghostA = texture2D(inputBuffer, clamp(p + dblOff, 0.001, 0.999)).rgb;
      vec3 ghostB = texture2D(inputBuffer, clamp(p - dblOff, 0.001, 0.999)).rgb;
      col = mix(col, (col * 0.5 + ghostA * 0.25 + ghostB * 0.25) * vec3(1.06, 1.01, 0.92), uDrunkEffect * 0.7);
    }

    // Film grain
    if (uGrain > 0.005) {
      float n = (hash12(uv * 850.0 + fract(uTime * 17.3) * 100.0) - 0.5) * 0.13 * uGrain;
      col += n;
    }

    // Vignette
    float vigAmt = clamp(uVignette * 0.85 + uDread * 0.22, 0.0, 1.15);
    float vig = 1.0 - smoothstep(0.32, 0.95, edgeDist * (1.0 + vigAmt * 0.55));
    col *= mix(1.0, vig, clamp(vigAmt, 0.0, 0.88));

    outputColor = vec4(max(col, 0.0), inputColor.a);
  }
`;

export class LensFiltersEffect extends Effect {
  constructor() {
    super('LensFiltersEffect', LENS_FILTERS_FRAGMENT, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform<number>>([
        ['uProfile', new Uniform(0)],
        ['uTime', new Uniform(0)],
        ['uDof', new Uniform(0)],
        ['uGrain', new Uniform(0.08)],
        ['uChromatic', new Uniform(0.05)],
        ['uVignette', new Uniform(0.22)],
        ['uHallucinate', new Uniform(0)],
        ['uDread', new Uniform(0.1)],
        ['uHighEffect', new Uniform(0)],
        ['uDrunkEffect', new Uniform(0)],
      ]),
    });
  }

  public setParams(params: {
    profile: LensProfileId;
    time: number;
    dof: boolean;
    grain: number;
    chromatic: number;
    vignette: number;
    hallucinate: number;
    dread: number;
    highEffect?: number;
    drunkEffect?: number;
  }): void {
    const idx =
      params.profile === 'dslr35'
        ? 1
        : params.profile === 'bodycam'
        ? 2
        : params.profile === 'vhs'
        ? 3
        : 0;
    this.uniforms.get('uProfile')!.value = idx;
    this.uniforms.get('uTime')!.value = params.time;
    this.uniforms.get('uDof')!.value = params.dof ? 1 : 0;
    this.uniforms.get('uGrain')!.value = params.grain / 100;
    this.uniforms.get('uChromatic')!.value = params.chromatic / 100;
    this.uniforms.get('uVignette')!.value = params.vignette / 100;
    this.uniforms.get('uHallucinate')!.value = params.hallucinate;
    this.uniforms.get('uDread')!.value = params.dread;
    this.uniforms.get('uHighEffect')!.value = Math.max(0, Math.min(1, params.highEffect ?? 0));
    this.uniforms.get('uDrunkEffect')!.value = Math.max(0, Math.min(1, params.drunkEffect ?? 0));
  }
}
