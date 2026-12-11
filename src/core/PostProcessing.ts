import {
  BloomEffect,
  Effect,
  EffectComposer,
  EffectPass,
  FXAAEffect,
  KernelSize,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import * as THREE from 'three';
import type { GameSettings } from './SettingsManager';
import { LensFiltersEffect } from '../materials/LensFilters';
import { NightVisionEffect } from '../materials/NightVisionShader';

/**
 * Single pmndrs/postprocessing EffectComposer pipeline:
 * ACESFilmicToneMapping, optional FXAA/MSAA, selective Bloom, LensFilters (Standard / DSLR 35mm / Bodycam / VHS),
 * and NightVision IR shader. Cleanly disposes render targets on quality change or WebGL context loss.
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

    const effects: Effect[] = [];

    if (settings.bloom !== 'off') {
      const bloom = new BloomEffect({
        mipmapBlur: true,
        luminanceThreshold: settings.bloom === 'intense' ? 0.85 : 1.05,
        intensity: settings.bloom === 'intense' ? 0.65 : 0.28,
        kernelSize: KernelSize.SMALL,
      });
      effects.push(bloom);
    }

    effects.push(this.lensEffect);
    effects.push(this.nightVisionEffect);

    if (settings.antiAliasing === 'fxaa') {
      effects.push(new FXAAEffect());
    }

    effects.push(new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }));

    const effectPass = new EffectPass(this.camera, ...effects);
    this.composer.addPass(effectPass);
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
