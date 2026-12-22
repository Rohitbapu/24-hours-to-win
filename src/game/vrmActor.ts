import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type VrmEmotion =
  | 'neutral'
  | 'happy'
  | 'shocked'
  | 'tense'
  | 'sad'
  | 'angry'
  | 'smug';

export type ActorAnim =
  | 'idle'
  | 'walk'
  | 'sit'
  | 'type'
  | 'phone_call'
  | 'point'
  | 'cheer'
  | 'slump';

export interface LipSyncData {
  fps: number;
  duration: number;
  keys: string[];
  frames: number[][]; // [amp, aa, ih, ou, ee, oh]
}

const EMOTION_TO_VRM: Record<VrmEmotion, Record<string, number>> = {
  neutral: {},
  happy: { happy: 0.92 },
  shocked: { surprised: 0.95 },
  tense: { angry: 0.42, sad: 0.25 },
  sad: { sad: 0.9 },
  angry: { angry: 0.95 },
  smug: { happy: 0.45, relaxed: 0.55 },
};

export class VRMActor {
  public vrm: VRM | null = null;
  public root = new THREE.Group();
  public currentAnim: ActorAnim = 'idle';
  public currentEmotion: VrmEmotion = 'neutral';

  private blinkTimer = 1.8 + Math.random() * 2.5;
  private blinkTime = -1;
  private phase = Math.random() * 6.28;
  private activeLipSync: LipSyncData | null = null;
  private lipSyncElapsed = 0;
  private customExpressionNames = new Set<string>();

  public async load(url: string): Promise<void> {
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    const gltf = await loader.loadAsync(url);
    const vrm = gltf.userData.vrm as VRM;
    if (!vrm) {
      throw new Error(`Loaded ${url} without VRM extension metadata.`);
    }
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    if ('combineSkeletons' in VRMUtils) {
      (VRMUtils as unknown as { combineSkeletons: (root: THREE.Object3D) => void }).combineSkeletons(gltf.scene);
    }
    vrm.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;

        // Enforce proper opaque vs cutout material flags (prevents MPFB2 alpha-sort glitches!)
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const lowerObj = obj.name.toLowerCase();
        for (const m of mats) {
          if (!m) continue;
          const lowerMat = (m.name || '').toLowerCase();
          const combined = `${lowerObj} ${lowerMat}`;
          const isCutout =
            combined.includes('hair') ||
            combined.includes('short') ||
            combined.includes('bob') ||
            combined.includes('braid') ||
            combined.includes('pony') ||
            combined.includes('eyebrow') ||
            combined.includes('eyelash');
          const isEye =
            combined.includes('eye') ||
            combined.includes('iris') ||
            combined.includes('pupil') ||
            combined.includes('low-poly') ||
            combined.includes('lowpoly') ||
            combined.includes('poly');
          if (isCutout) {
            m.transparent = false;
            m.alphaTest = 0.42;
            m.depthWrite = true;
            m.side = THREE.DoubleSide;
          } else {
            m.transparent = false;
            m.alphaTest = 0;
            m.depthWrite = true;
            // Ensure dark-brown iris/pupil textures never wash out milky under HDRI reflection
            if (isEye && 'roughness' in m) {
              const std = m as THREE.MeshStandardMaterial;
              std.roughness = 0.28;
              std.metalness = 0.0;
              std.envMapIntensity = 0.3;
              if ('emissiveIntensity' in std) std.emissiveIntensity = 0.0;
              // Slightly darken milky-tinted cornea/low-poly sclera? Only tone specular via roughness/envMap
            }
          }
          m.needsUpdate = true;
        }
      }
    });
    // VRM 1.0 already faces +Z natively; never call rotateVRM0 on VRM 1.0!
    if (vrm.meta?.metaVersion === '0') {
      VRMUtils.rotateVRM0(vrm);
    }
    this.vrm = vrm;
    this.root.add(vrm.scene);

    if (vrm.expressionManager) {
      for (const expr of vrm.expressionManager.expressions) {
        this.customExpressionNames.add(expr.expressionName);
      }
    }
  }

  public setEmotion(emotion: VrmEmotion): void {
    this.currentEmotion = emotion;
  }

  public setAnim(anim: ActorAnim): void {
    this.currentAnim = anim;
  }

  public startLipSync(data: LipSyncData): void {
    this.activeLipSync = data;
    this.lipSyncElapsed = 0;
  }

  public stopLipSync(): void {
    this.activeLipSync = null;
    this.lipSyncElapsed = 0;
    this.applyVisemes(0, 0, 0, 0, 0);
  }

  private setExpr(name: string, value: number): void {
    const em = this.vrm?.expressionManager;
    if (!em) return;
    try {
      if (this.customExpressionNames.has(name)) {
        em.setValue(name, THREE.MathUtils.clamp(value, 0, 1));
      }
    } catch {
      // Ignore unavailable shape keys safely
    }
  }

  private applyVisemes(aa: number, ih: number, ou: number, ee: number, oh: number): void {
    this.setExpr('aa', aa);
    this.setExpr('ih', ih);
    this.setExpr('ou', ou);
    this.setExpr('ee', ee);
    this.setExpr('oh', oh);
  }

  public update(dt: number, lookTarget?: THREE.Vector3): void {
    if (!this.vrm) return;
    this.phase += dt;

    // 1. Emotions (single clean preset/custom binding — never double-stack jaw open!)
    const presetMap = EMOTION_TO_VRM[this.currentEmotion] ?? {};
    for (const k of ['happy', 'angry', 'sad', 'relaxed', 'surprised', 'tense']) {
      let target = presetMap[k] ?? 0;
      if (k === 'tense' && this.currentEmotion === 'tense') target = 0.88;
      // Prevent 'surprised' jaw blendshape from double-stacking with live lip-sync visemes
      if (k === 'surprised' && this.activeLipSync) target = Math.min(target, 0.36);
      const cur = this.vrm.expressionManager?.getValue(k) ?? 0;
      this.setExpr(k, THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-8 * dt)));
    }

    // 2. Natural blinking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0 && this.blinkTime < 0) {
      this.blinkTime = 0;
    }
    let blinkVal = 0;
    if (this.blinkTime >= 0) {
      this.blinkTime += dt;
      if (this.blinkTime < 0.08) blinkVal = this.blinkTime / 0.08;
      else if (this.blinkTime < 0.16) blinkVal = 1 - (this.blinkTime - 0.08) / 0.08;
      else {
        this.blinkTime = -1;
        this.blinkTimer = 2.6 + Math.random() * 3.4;
      }
    }
    this.setExpr('blink', blinkVal);

    // 3. Lip-sync visemes from voice envelope JSON
    if (this.activeLipSync) {
      this.lipSyncElapsed += dt;
      const idx = Math.floor(this.lipSyncElapsed * this.activeLipSync.fps);
      if (idx < this.activeLipSync.frames.length) {
        const [, aa, ih, ou, ee, oh] = this.activeLipSync.frames[idx];
        this.applyVisemes(aa, ih, ou, ee, oh);
      } else {
        this.stopLipSync();
      }
    }

    // 4. Procedural layered humanoid bone animation (works seamlessly across VRM rigs)
    this.updatePose(dt, lookTarget);

    this.vrm.update(dt);
  }

  private getBone(name: Parameters<NonNullable<VRM['humanoid']>['getNormalizedBoneNode']>[0]) {
    return this.vrm?.humanoid?.getNormalizedBoneNode(name) ?? null;
  }

  private updatePose(dt: number, lookTarget?: THREE.Vector3): void {
    const spine = this.getBone('spine');
    const chest = this.getBone('chest');
    const neck = this.getBone('neck');
    const head = this.getBone('head');
    const lUpperArm = this.getBone('leftUpperArm');
    const rUpperArm = this.getBone('rightUpperArm');
    const lLowerArm = this.getBone('leftLowerArm');
    const rLowerArm = this.getBone('rightLowerArm');
    const lUpperLeg = this.getBone('leftUpperLeg');
    const rUpperLeg = this.getBone('rightUpperLeg');
    const lLowerLeg = this.getBone('leftLowerLeg');
    const rLowerLeg = this.getBone('rightLowerLeg');
    const hips = this.getBone('hips');

    const t = this.phase;
    const damp = 1 - Math.exp(-9 * dt);
    const setR = (bone: THREE.Object3D | null, x: number, y: number, z: number) => {
      if (!bone) return;
      bone.rotation.x = THREE.MathUtils.lerp(bone.rotation.x, x, damp);
      bone.rotation.y = THREE.MathUtils.lerp(bone.rotation.y, y, damp);
      bone.rotation.z = THREE.MathUtils.lerp(bone.rotation.z, z, damp);
    };

    // Slight alive breathing & head micro-motion
    const breath = Math.sin(t * 2.0) * 0.024;
    const talkingNod = this.activeLipSync ? Math.sin(t * 6.5) * 0.038 : 0;

    // VRM 1.0 normalized arm convention: leftUpperArm extends along +X, so z < 0 brings it DOWN;
    // rightUpperArm extends along -X, so z > 0 brings it DOWN!
    if (this.currentAnim === 'idle') {
      if (hips) hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.96 + Math.sin(t * 2) * 0.005, damp);
      setR(spine, breath * 0.45, 0, 0);
      setR(chest, breath, Math.sin(t * 0.7) * 0.025, 0);
      setR(lUpperArm, 0.06 + Math.sin(t * 1.4) * 0.02, 0.04, -1.36);
      setR(rUpperArm, 0.06 - Math.sin(t * 1.4) * 0.02, -0.04, 1.36);
      setR(lLowerArm, -0.14, 0, 0);
      setR(rLowerArm, -0.14, 0, 0);
      setR(lUpperLeg, 0, 0, 0.02);
      setR(rUpperLeg, 0, 0, -0.02);
      setR(lLowerLeg, 0, 0, 0);
      setR(rLowerLeg, 0, 0, 0);
    } else if (this.currentAnim === 'walk') {
      const wt = t * 6.8;
      if (hips) hips.position.y = 0.95 + Math.abs(Math.sin(wt)) * 0.035;
      setR(spine, 0.05, Math.sin(wt) * 0.06, 0);
      setR(lUpperLeg, Math.sin(wt) * 0.5, 0, 0.02);
      setR(rUpperLeg, -Math.sin(wt) * 0.5, 0, -0.02);
      setR(lLowerLeg, Math.max(0, -Math.cos(wt) * 0.42), 0, 0);
      setR(rLowerLeg, Math.max(0, Math.cos(wt) * 0.42), 0, 0);
      setR(lUpperArm, -Math.sin(wt) * 0.38, 0, -1.26);
      setR(rUpperArm, Math.sin(wt) * 0.38, 0, 1.26);
      setR(lLowerArm, -0.22, 0, 0);
      setR(rLowerArm, -0.22, 0, 0);
    } else if (this.currentAnim === 'sit' || this.currentAnim === 'type') {
      if (hips) hips.position.y = 0.55;
      setR(lUpperLeg, -1.48, 0.05, 0.08);
      setR(rUpperLeg, -1.48, -0.05, -0.08);
      setR(lLowerLeg, 1.48, 0, 0);
      setR(rLowerLeg, 1.48, 0, 0);
      const tap = this.currentAnim === 'type' ? Math.sin(t * 14) * 0.07 : 0;
      setR(spine, 0.14, 0, 0);
      setR(lUpperArm, -0.78, 0.25, -1.05);
      setR(rUpperArm, -0.78, -0.25, 1.05);
      setR(lLowerArm, -0.52 + tap, 0.35, 0);
      setR(rLowerArm, -0.52 - tap, -0.35, 0);
    } else if (this.currentAnim === 'phone_call') {
      if (hips) hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.96, damp);
      setR(spine, 0.04, 0.05, 0);
      setR(rUpperArm, -1.25, -0.28, 0.55);
      setR(rLowerArm, -1.65, -0.15, 0);
      setR(lUpperArm, 0.08, 0, -1.26);
      setR(lLowerArm, -0.16, 0.1, 0);
      setR(lUpperLeg, 0, 0, 0.02);
      setR(rUpperLeg, 0, 0, -0.02);
      setR(lLowerLeg, 0, 0, 0);
      setR(rLowerLeg, 0, 0, 0);
    } else if (this.currentAnim === 'point') {
      if (hips) hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.96, damp);
      setR(spine, 0.05, -0.08, 0);
      setR(rUpperArm, -1.35, -0.12, 0.18);
      setR(rLowerArm, -0.1, 0, 0);
      setR(lUpperArm, 0.08, 0, -1.26);
      setR(lLowerArm, -0.14, 0, 0);
      setR(lUpperLeg, 0, 0, 0.02);
      setR(rUpperLeg, 0, 0, -0.02);
      setR(lLowerLeg, 0, 0, 0);
      setR(rLowerLeg, 0, 0, 0);
    } else if (this.currentAnim === 'cheer') {
      if (hips) hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.96, damp);
      setR(spine, -0.06, 0, 0);
      setR(lUpperArm, -0.25, 0.1, 0.85 + Math.sin(t * 7) * 0.22);
      setR(rUpperArm, -0.25, -0.1, -0.85 - Math.sin(t * 7) * 0.22);
      setR(lLowerArm, -0.35, 0, 0);
      setR(rLowerArm, -0.35, 0, 0);
      setR(lUpperLeg, 0, 0, 0.02);
      setR(rUpperLeg, 0, 0, -0.02);
      setR(lLowerLeg, 0, 0, 0);
      setR(rLowerLeg, 0, 0, 0);
    } else if (this.currentAnim === 'slump') {
      if (hips) hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.94, damp);
      setR(spine, 0.32, 0, 0);
      setR(chest, 0.16, 0, 0);
      setR(lUpperArm, 0.22, 0, -1.38);
      setR(rUpperArm, 0.22, 0, 1.38);
      setR(lLowerArm, -0.18, 0, 0);
      setR(rLowerArm, -0.18, 0, 0);
      setR(lUpperLeg, 0, 0, 0.02);
      setR(rUpperLeg, 0, 0, -0.02);
      setR(lLowerLeg, 0, 0, 0);
      setR(rLowerLeg, 0, 0, 0);
    }

    // Subtle gaze toward camera / listener
    let hy = Math.sin(t * 0.65) * 0.05;
    let hx = talkingNod + (this.currentAnim === 'slump' ? 0.24 : 0);
    if (lookTarget && head) {
      const worldPos = new THREE.Vector3();
      head.getWorldPosition(worldPos);
      const dx = lookTarget.x - worldPos.x;
      const dz = lookTarget.z - worldPos.z;
      const yaw = Math.atan2(dx, dz) - this.root.rotation.y;
      hy = THREE.MathUtils.clamp(yaw, -0.45, 0.45);
    }
    setR(neck, hx * 0.35, hy * 0.35, 0);
    setR(head, hx * 0.65, hy * 0.65, Math.sin(t * 0.9) * 0.02);
  }

  public dispose(): void {
    if (this.vrm) {
      VRMUtils.deepDispose(this.vrm.scene);
      this.vrm = null;
    }
  }
}
