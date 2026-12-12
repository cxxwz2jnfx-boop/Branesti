import {
  BlendFunction,
  BloomEffect,
  Effect,
  EffectComposer,
  EffectPass,
  FXAAEffect,
  KernelSize,
  NormalPass,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  SSAOEffect,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import * as THREE from 'three';
import type { GameSettings } from './SettingsManager';
import { LensFiltersEffect } from '../materials/LensFilters';
import { NightVisionEffect } from '../materials/NightVisionShader';

/**
 * Multi-pass pmndrs/postprocessing EffectComposer pipeline:
 *   Pass 1: RenderPass (scene, optional MSAA 4x)
 *   Pass 2: HDR scene effects (selective Bloom, optional AO)
 *   Pass 3: Optical & Grading pass (LensFilters -> NightVision IR -> ACES Filmic ToneMapping)
 *   Pass 4: Dedicated Post-AA pass (SMAA default or FXAA) operating strictly on the final graded/IR buffer
 * Separating Post-AA into its own pass guarantees Lens Filters and Night Vision IR are never overwritten by raw scene reads.
 */
export class PostProcessing {
  public readonly lensEffect = new LensFiltersEffect();
  public readonly nightVisionEffect = new NightVisionEffect();

  public lastSceneDrawCalls = 0;
  public lastSceneTriangles = 0;

  private composer: EffectComposer | null = null;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private lastConfigKey = '';

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, settings: GameSettings) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.rebuild(settings);
  }

  public rebuild(settings: GameSettings): void {
    const key = `${settings.antiAliasing}:${settings.bloom}:${settings.ssao}:${settings.renderScale}`;
    if (key === this.lastConfigKey && this.composer) return;
    this.lastConfigKey = key;

    this.dispose();

    const multisampling = settings.antiAliasing === 'msaa' ? 4 : 0;
    this.composer = new EffectComposer(this.renderer, {
      frameBufferType: THREE.HalfFloatType,
      multisampling,
    });

    const renderPass = new RenderPass(this.scene, this.camera);
    const origRender = renderPass.render.bind(renderPass);
    renderPass.render = (renderer, inputBuffer, outputBuffer, deltaTime, stencilTest) => {
      origRender(renderer, inputBuffer, outputBuffer, deltaTime, stencilTest);
      this.lastSceneDrawCalls = renderer.info.render.calls;
      this.lastSceneTriangles = renderer.info.render.triangles;
    };
    this.composer.addPass(renderPass);

    // Pass 2: Real screen-space AO (NormalPass + SSAOEffect) and HDR Bloom before lens grading
    const hdrEffects: Effect[] = [];
    if (settings.ssao) {
      const normalPass = new NormalPass(this.scene, this.camera, { resolutionScale: 0.5 });
      this.composer.addPass(normalPass);
      const ssao = new SSAOEffect(this.camera, normalPass.texture, {
        blendFunction: BlendFunction.MULTIPLY,
        samples: 11,
        rings: 4,
        worldDistanceThreshold: 48,
        worldDistanceFalloff: 14,
        worldProximityThreshold: 0.45,
        worldProximityFalloff: 0.18,
        luminanceInfluence: 0.65,
        radius: 0.16,
        intensity: 1.45,
        bias: 0.03,
        resolutionScale: 0.5,
      });
      hdrEffects.push(ssao);
    }
    if (settings.bloom !== 'off') {
      const bloom = new BloomEffect({
        mipmapBlur: true,
        luminanceThreshold: settings.bloom === 'intense' ? 0.85 : 1.05,
        intensity: settings.bloom === 'intense' ? 0.65 : 0.28,
        kernelSize: KernelSize.SMALL,
      });
      hdrEffects.push(bloom);
    }
    if (hdrEffects.length > 0) {
      this.composer.addPass(new EffectPass(this.camera, ...hdrEffects));
    }

    // Pass 3: Optical Lens Filters + ACES Filmic Tone Mapping + Night Vision IR
    const opticalPass = new EffectPass(
      this.camera,
      this.lensEffect,
      new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
      this.nightVisionEffect
    );
    this.composer.addPass(opticalPass);

    // Pass 4: Post-AA in an isolated pass AFTER lens filters and IR so edge detection reads graded pixels
    if (settings.antiAliasing === 'smaa') {
      this.composer.addPass(
        new EffectPass(this.camera, new SMAAEffect({ preset: SMAAPreset.MEDIUM }))
      );
    } else if (settings.antiAliasing === 'fxaa') {
      this.composer.addPass(new EffectPass(this.camera, new FXAAEffect()));
    }

    this.setSize(window.innerWidth, window.innerHeight, settings.renderScale);
  }

  public setSize(width: number, height: number, renderScale: number): void {
    // Prevent 125%/150% Windows DPI scaling from rendering 3K/4K supersampled frames in 1080p fullscreen
    const maxDpr = width >= 1600 ? 1.0 : 1.25;
    const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
    const scale = (renderScale / 100) * dpr;
    this.renderer.setPixelRatio(Math.max(0.5, Math.min(1.5, scale)));
    this.renderer.setSize(width, height, false);
    this.composer?.setSize(width, height, false);
  }

  public render(dt: number): void {
    if (this.composer) {
      this.composer.render(dt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
  }
}
