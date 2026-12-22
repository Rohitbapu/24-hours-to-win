import {
  BlendFunction,
  BloomEffect,
  BrightnessContrastEffect,
  ChromaticAberrationEffect,
  DepthOfFieldEffect,
  Effect,
  EffectComposer,
  EffectPass,
  HueSaturationEffect,
  NormalPass,
  RenderPass,
  SSAOEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import * as THREE from 'three';
import type { ColorGradeConfig, QualityLevel } from '../core/types';

export const DEFAULT_GRADE: ColorGradeConfig = {
  saturation: 0.08,
  hue: 0,
  brightness: 0,
  contrast: 0.08,
  vignetteDarkness: 0.42,
  vignetteOffset: 0.35,
  bloomIntensity: 0.45,
  bloomThreshold: 0.92,
  chromaticAberration: 0.0004,
  exposure: 1.08,
};

export class RenderPipeline {
  public renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private normalPass: NormalPass | null = null;
  private bloomEffect: BloomEffect | null = null;
  private dofEffect: DepthOfFieldEffect | null = null;
  private ssaoEffect: SSAOEffect | null = null;
  private hueSatEffect: HueSaturationEffect | null = null;
  private brightContrastEffect: BrightnessContrastEffect | null = null;
  private vignetteEffect: VignetteEffect | null = null;
  private chromaticEffect: ChromaticAberrationEffect | null = null;
  private quality: QualityLevel = 'high';
  private grade: ColorGradeConfig = { ...DEFAULT_GRADE };
  private dofActive = false;

  constructor(canvas: HTMLCanvasElement, quality: QualityLevel) {
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.applyQuality(quality, null, null);
  }

  public setQuality(quality: QualityLevel, scene: THREE.Scene | null, camera: THREE.PerspectiveCamera | null): void {
    this.quality = quality;
    this.applyQuality(quality, scene, camera);
  }

  private applyQuality(quality: QualityLevel, scene: THREE.Scene | null, camera: THREE.PerspectiveCamera | null): void {
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.0));
      this.renderer.shadowMap.type = THREE.BasicShadowMap;
      this.renderer.shadowMap.enabled = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.25));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2.0));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    this.resize(window.innerWidth, window.innerHeight);
    if (scene && camera) {
      this.rebuildComposer(scene, camera);
    }
  }

  public attachScene(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.rebuildComposer(scene, camera);
  }

  private rebuildComposer(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    this.normalPass = null;
    this.ssaoEffect = null;
    this.dofEffect = null;

    if (this.quality === 'low') {
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = this.grade.exposure;
      return;
    }

    // With postprocessing ToneMappingEffect, renderer uses NoToneMapping
    this.renderer.toneMapping = THREE.NoToneMapping;

    const composer = new EffectComposer(this.renderer, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: this.quality === 'high' ? 4 : 0,
    });
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const effects: Effect[] = [];

    if (this.quality === 'high') {
      try {
        const normalPass = new NormalPass(scene, camera);
        composer.addPass(normalPass);
        this.normalPass = normalPass;
        this.ssaoEffect = new SSAOEffect(camera, normalPass.texture, {
          blendFunction: BlendFunction.MULTIPLY,
          samples: 11,
          rings: 4,
          luminanceInfluence: 0.72,
          radius: 0.11,
          intensity: 0.75,
          bias: 0.06,
        });
        effects.push(this.ssaoEffect);
      } catch {
        this.normalPass = null;
        this.ssaoEffect = null;
      }
    }

    this.bloomEffect = new BloomEffect({
      blendFunction: BlendFunction.SCREEN,
      mipmapBlur: true,
      luminanceThreshold: this.grade.bloomThreshold,
      intensity: this.grade.bloomIntensity,
      radius: 0.62,
    });
    effects.push(this.bloomEffect);

    this.dofEffect = new DepthOfFieldEffect(camera, {
      focusDistance: 0.025,
      focalLength: 0.04,
      bokehScale: this.dofActive ? 2.2 : 0,
    });
    effects.push(this.dofEffect);

    this.hueSatEffect = new HueSaturationEffect({
      hue: this.grade.hue,
      saturation: this.grade.saturation,
    });
    effects.push(this.hueSatEffect);

    this.brightContrastEffect = new BrightnessContrastEffect({
      brightness: this.grade.brightness,
      contrast: this.grade.contrast,
    });
    effects.push(this.brightContrastEffect);

    this.chromaticEffect = new ChromaticAberrationEffect({
      offset: new THREE.Vector2(this.grade.chromaticAberration, this.grade.chromaticAberration * 0.5),
      radialModulation: true,
      modulationOffset: 0.45,
    });
    effects.push(this.chromaticEffect);

    this.vignetteEffect = new VignetteEffect({
      eskil: false,
      offset: this.grade.vignetteOffset,
      darkness: this.grade.vignetteDarkness,
    });
    effects.push(this.vignetteEffect);

    effects.push(new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }));

    const effectPass = new EffectPass(camera, ...effects);
    composer.addPass(effectPass);

    this.composer = composer;
    this.renderPass = renderPass;
    this.composer.setSize(window.innerWidth, window.innerHeight);
  }

  public setColorGrade(cfg: ColorGradeConfig): void {
    this.grade = { ...cfg };
    if (this.quality === 'low') {
      this.renderer.toneMappingExposure = cfg.exposure;
      return;
    }
    if (this.bloomEffect) {
      this.bloomEffect.intensity = cfg.bloomIntensity;
      this.bloomEffect.luminanceMaterial.threshold = cfg.bloomThreshold;
    }
    if (this.hueSatEffect) {
      this.hueSatEffect.hue = cfg.hue;
      this.hueSatEffect.saturation = cfg.saturation;
    }
    if (this.brightContrastEffect) {
      this.brightContrastEffect.brightness = cfg.brightness;
      this.brightContrastEffect.contrast = cfg.contrast;
    }
    if (this.vignetteEffect) {
      this.vignetteEffect.darkness = cfg.vignetteDarkness;
      this.vignetteEffect.offset = cfg.vignetteOffset;
    }
    if (this.chromaticEffect) {
      this.chromaticEffect.offset.set(cfg.chromaticAberration, cfg.chromaticAberration * 0.5);
    }
  }

  public setCutsceneDOF(enabled: boolean, focusDistanceNorm = 0.024): void {
    this.dofActive = enabled;
    if (!this.dofEffect) return;
    this.dofEffect.bokehScale = enabled ? 2.4 : 0;
    this.dofEffect.target = null;
    if (this.dofEffect.cocMaterial) {
      this.dofEffect.cocMaterial.uniforms.focusDistance.value = focusDistanceNorm;
    }
  }

  public resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
  }

  public render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number): void {
    if (this.quality === 'low' || !this.composer) {
      this.renderer.render(scene, camera);
      return;
    }
    if (this.renderPass && this.renderPass.mainScene !== scene) {
      this.rebuildComposer(scene, camera);
    }
    this.composer.render(dt);
  }

  public dispose(): void {
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
