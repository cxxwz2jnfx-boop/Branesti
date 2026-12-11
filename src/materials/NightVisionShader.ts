import { BlendFunction, Effect } from 'postprocessing';
import { Uniform } from 'three';

const NIGHT_VISION_FRAGMENT = /* glsl */ `
  uniform float uEnabled;     // 0..1
  uniform float uTime;
  uniform float uRainLens;    // 0..1 (raindrops on viewfinder lens)

  float nvHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 col = inputColor.rgb;

    // Subtle rain streaks on camera lens when aiming in rain (Section 5.2)
    if (uRainLens > 0.05) {
      vec2 grid = vec2(uv.x * 16.0, uv.y * 8.0 + uTime * 0.45);
      float drop = step(0.955, nvHash(floor(grid)));
      vec2 f = fract(grid) - 0.5;
      float circle = smoothstep(0.28, 0.08, length(f)) * drop * uRainLens;
      col += vec3(0.18, 0.22, 0.26) * circle;
    }

    if (uEnabled < 0.01) {
      outputColor = vec4(col, inputColor.a);
      return;
    }

    // Authentic pale-green/cyan #7dffb0 Outlast-style IR grade
    float luma = dot(col, vec3(0.28, 0.62, 0.10));
    float boosted = pow(clamp(luma * 2.45 + 0.06, 0.0, 1.35), 0.78);
    vec3 irColor = vec3(0.49, 1.0, 0.69) * boosted;

    // Subtle phosphor scanlines + soft sensor grain
    float scan = 0.93 + 0.07 * sin(uv.y * 460.0 + uTime * 8.0);
    float grain = (nvHash(uv * 620.0 + fract(uTime * 23.0)) - 0.5) * 0.12;
    irColor = irColor * scan + grain;

    // Soft IR optic vignette
    float dist = length(uv - 0.5);
    float vig = 1.0 - smoothstep(0.32, 0.78, dist);
    irColor *= mix(0.42, 1.0, vig);

    outputColor = vec4(mix(col, max(irColor, 0.0), uEnabled), inputColor.a);
  }
`;

export class NightVisionEffect extends Effect {
  constructor() {
    super('NightVisionEffect', NIGHT_VISION_FRAGMENT, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform<number>>([
        ['uEnabled', new Uniform(0)],
        ['uTime', new Uniform(0)],
        ['uRainLens', new Uniform(0)],
      ]),
    });
  }

  public setState(enabled: boolean, time: number, rainOnLens: number): void {
    this.uniforms.get('uEnabled')!.value = enabled ? 1 : 0;
    this.uniforms.get('uTime')!.value = time;
    this.uniforms.get('uRainLens')!.value = rainOnLens;
  }
}
