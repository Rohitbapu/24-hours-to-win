/**
 * Stage 0 Showcase Scene — "24 HOURS TO WIN"
 * Displays Arjun (VRM humanoid with facial expressions, blinking, lip-sync & voice)
 * inside his finished South Indian bedroom (Cycles OptiX baked lightmap + live sunrise sunbeams,
 * HDRI lighting, dust motes, spinning ceiling fan, soft shadows, SSAO, bloom, DoF, color grading).
 */
import {
  BlendFunction,
  BloomEffect,
  BrightnessContrastEffect,
  DepthOfFieldEffect,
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
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import dialogueData from '../data/stage0_dialogue.json';
import { VoiceAndAudioEngine } from './audioController';
import { type ActorAnim, VRMActor, type VrmEmotion } from './vrmActor';

interface Stage0Line {
  id: string;
  speaker: string;
  emotion: VrmEmotion;
  text: string;
  voiceFile: string;
  lipsyncFile: string;
}

const STATIC_LM_PREFIXES = [
  'Floor',
  'Ceiling',
  'WallNorth',
  'WallWestAccent',
  'WallEast',
  'WallSouth',
  'BaseNorth',
  'BaseWest',
  'BaseEast',
  'WinSill',
  'WinFrame',
  'Wardrobe',
];

export class Stage0BedroomApp {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private dofEffect: DepthOfFieldEffect;
  private arjun = new VRMActor();
  private audio = new VoiceAndAudioEngine();
  private ceilingFan: THREE.Object3D | null = null;
  private dustPoints: THREE.Points | null = null;
  private lineIdx = 0;
  private lines = dialogueData.lines as Stage0Line[];
  private rootUI: HTMLElement;
  private lastTime = performance.now();
  private isSpeaking = false;
  private activeOutfit: 'home' | 'event' = 'home';
  private activeCam: 'wide' | 'face' | 'desk' = 'wide';
  private activeEmo: VrmEmotion = 'neutral';
  private activeAnim: ActorAnim = 'idle';

  constructor(canvas: HTMLCanvasElement, rootUI: HTMLElement) {
    this.canvas = canvas;
    this.rootUI = rootUI;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.08, 40);
    // Keep camera safely INSIDE South wall (z <= 2.48) with wide 54° FOV framing Arjun head-to-toe!
    this.camera.position.set(1.06, 1.32, 2.38);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(0.18, 0.86, -0.35);
    this.controls.minDistance = 0.62;
    this.controls.maxDistance = 3.0;
    this.controls.maxPolarAngle = Math.PI * 0.54;
    this.controls.update();

    // Postprocessing stack (HDRI + baked lightmap + SSAO + Bloom + DoF + Warm Grade + ACES)
    this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const normalPass = new NormalPass(this.scene, this.camera);
    this.composer.addPass(normalPass);

    const ssao = new SSAOEffect(this.camera, normalPass.texture, {
      blendFunction: BlendFunction.MULTIPLY,
      samples: 12,
      rings: 4,
      luminanceInfluence: 0.7,
      radius: 0.12,
      intensity: 0.85,
      bias: 0.04,
    });
    const bloom = new BloomEffect({
      blendFunction: BlendFunction.SCREEN,
      mipmapBlur: true,
      luminanceThreshold: 0.92,
      intensity: 0.36,
      radius: 0.58,
    });
    this.dofEffect = new DepthOfFieldEffect(this.camera, {
      focusDistance: 0.022,
      focalLength: 0.036,
      bokehScale: 0.0,
    });
    const hueSat = new HueSaturationEffect({ hue: 0, saturation: 0.1 });
    const bc = new BrightnessContrastEffect({ brightness: 0.015, contrast: 0.08 });
    const vig = new VignetteEffect({ eskil: false, offset: 0.36, darkness: 0.32 });
    const tonemap = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });

    this.composer.addPass(new EffectPass(this.camera, ssao, bloom, this.dofEffect, hueSat, bc, vig, tonemap));

    window.addEventListener('resize', this.onResize);
    void this.init();
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.composer.setSize(window.innerWidth, window.innerHeight);
  };

  private async init(): Promise<void> {
    this.renderLoading('Loading HDRI, OptiX-baked bedroom & Arjun VRM...');
    this.scene.background = new THREE.Color(0xf6d3a5);
    this.scene.fog = new THREE.FogExp2(0xefcfab, 0.04);

    // 1. HDRI morning sky lighting
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const hdr = await new HDRLoader().loadAsync('./assets/hdri/kloofendal_48d_partly_cloudy_puresky.hdr');
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    this.scene.environment = pmrem.fromEquirectangular(hdr).texture;
    this.scene.environmentIntensity = 0.65;
    hdr.dispose();
    pmrem.dispose();

    // 2. Live warm sunrise lights + volumetric-style dust motes
    const hemi = new THREE.HemisphereLight(0xffedd5, 0x6b4226, 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffcf8b, 2.8);
    sun.position.set(2.4, 3.3, -4.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -4;
    sun.shadow.camera.right = 4;
    sun.shadow.camera.top = 4;
    sun.shadow.camera.bottom = -4;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);

    const deskLamp = new THREE.PointLight(0xffb86c, 4.2, 4.2, 1.6);
    deskLamp.position.set(1.7, 1.08, -1.28);
    this.scene.add(deskLamp);

    const keyFill = new THREE.DirectionalLight(0xfff1dc, 0.95);
    keyFill.position.set(2.0, 1.9, 3.2);
    this.scene.add(keyFill);

    // 3. Load Blender Cycles-baked bedroom.glb + bedroom_lightmap.png
    const gltfLoader = new GLTFLoader();
    const texLoader = new THREE.TextureLoader();
    const [bedroomGltf, lightMap] = await Promise.all([
      gltfLoader.loadAsync('./assets/models/bedroom.glb'),
      texLoader.loadAsync('./assets/models/bedroom_lightmap.png'),
    ]);
    lightMap.flipY = false;
    lightMap.colorSpace = THREE.SRGBColorSpace;
    lightMap.channel = 1;

    bedroomGltf.scene.traverse((obj) => {
      if (obj.name === 'CeilingFan') this.ceilingFan = obj;
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = !obj.name.startsWith('Floor') && !obj.name.startsWith('Ceiling');
        obj.receiveShadow = true;
        const isStatic = STATIC_LM_PREFIXES.some((p) => obj.name.startsWith(p));
        if (isStatic && obj.geometry.attributes.uv1) {
          const mat = obj.material as THREE.MeshStandardMaterial;
          if (mat && 'lightMap' in mat) {
            const cloned = mat.clone();
            cloned.lightMap = lightMap;
            cloned.lightMapIntensity = 0.85;
            obj.material = cloned;
          }
        }
      }
    });
    this.scene.add(bedroomGltf.scene);

    // Soft sunrise dust motes floating through window beam
    this.buildDustMotes();

    // 4. Load Arjun VRM (default home outfit)
    await this.loadArjun('home');

    // 5. Render Stage 0 Review HUD
    this.renderHUD();
    this.lastTime = performance.now();
    this.loop();
  }

  private async loadArjun(outfit: 'home' | 'event'): Promise<void> {
    if (this.arjun.vrm) {
      this.scene.remove(this.arjun.root);
      this.arjun.dispose();
    }
    this.arjun = new VRMActor();
    const url = outfit === 'home' ? './assets/models/arjun_home.vrm' : './assets/models/arjun_event.vrm';
    await this.arjun.load(url);
    this.arjun.root.position.set(0.18, 0.0, -0.35);
    this.arjun.root.rotation.y = 0.25;
    this.arjun.setEmotion('neutral');
    this.arjun.setAnim('idle');
    this.scene.add(this.arjun.root);
    this.activeOutfit = outfit;
  }

  private buildDustMotes(): void {
    const count = 90;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 3.6;
      pos[i * 3 + 1] = Math.random() * 2.2 + 0.35;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 3.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 244, 210, 0.95)');
    grad.addColorStop(0.35, 'rgba(255, 224, 165, 0.45)');
    grad.addColorStop(1, 'rgba(255, 224, 165, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const spriteTex = new THREE.CanvasTexture(c);

    const mat = new THREE.PointsMaterial({
      map: spriteTex,
      size: 0.055,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  private renderLoading(msg: string): void {
    this.rootUI.innerHTML = `
      <div class="loading-screen">
        <div class="loading-code">24 HOURS TO WIN · STAGE 0</div>
        <div class="loading-title">Loading Bedroom & Arjun</div>
        <div class="loading-loc">${msg}</div>
      </div>
    `;
  }

  private renderHUD(): void {
    const line = this.lines[this.lineIdx];
    this.rootUI.innerHTML = `
      <div class="s0-hud">
        <div class="s0-header">
          <div class="s0-portrait-wrap">
            <img src="./assets/portraits/arjun.png" alt="Arjun portrait rendered in Blender OptiX" />
          </div>
          <div>
            <div class="s0-kicker">24 HOURS TO WIN · STAGE 0 PROOF</div>
            <div class="s0-title">Arjun (20) — Bedroom Morning</div>
            <div class="s0-sub">VRM Face Shapes · Voice Lip-Sync · OptiX Baked Lightmap · Live Sunrise</div>
          </div>
        </div>

        <div class="s0-controls-card">
          <div class="s0-row">
            <span>Outfit</span>
            <div>
              <button class="s0-btn ${this.activeOutfit === 'home' ? 'active' : ''}" id="btn-home">Home</button>
              <button class="s0-btn ${this.activeOutfit === 'event' ? 'active' : ''}" id="btn-event">Event</button>
            </div>
          </div>
          <div class="s0-row">
            <span>Camera</span>
            <div>
              <button class="s0-btn ${this.activeCam === 'wide' ? 'active' : ''}" id="cam-wide">Wide</button>
              <button class="s0-btn ${this.activeCam === 'face' ? 'active' : ''}" id="cam-face">Face Close-up</button>
              <button class="s0-btn ${this.activeCam === 'desk' ? 'active' : ''}" id="cam-desk">Charging Phone</button>
            </div>
          </div>
          <div class="s0-row">
            <span>Expression</span>
            <div class="s0-wrap">
              ${(['neutral', 'happy', 'shocked', 'tense', 'sad', 'angry', 'smug'] as VrmEmotion[])
                .map((e) => `<button class="s0-btn ${this.activeEmo === e ? 'active' : ''}" data-emo="${e}">${e}</button>`)
                .join('')}
            </div>
          </div>
          <div class="s0-row">
            <span>Animation</span>
            <div class="s0-wrap">
              ${(['idle', 'walk', 'sit', 'type', 'phone_call', 'point', 'cheer', 'slump'] as ActorAnim[])
                .map((a) => `<button class="s0-btn ${this.activeAnim === a ? 'active' : ''}" data-anim="${a}">${a.replace('_', ' ')}</button>`)
                .join('')}
            </div>
          </div>
        </div>

        <div class="s0-dialogue">
          <div class="s0-dlg-meta">
            <strong>Arjun</strong>
            <span class="s0-emo-tag" id="s0-emo-tag">${this.activeEmo.toUpperCase()}</span>
            <span id="s0-speak-status">${this.isSpeaking ? '● SPEAKING' : 'CLICK PLAY VOICE'}</span>
          </div>
          <div class="s0-dlg-text" id="s0-dlg-text">"${line.text}"</div>
          <div class="s0-dlg-btns">
            <button class="btn-primary" id="btn-speak">🔊 Play Line (${this.lineIdx + 1}/${this.lines.length})</button>
            <button class="btn-secondary" id="btn-next-line">Next Line ▸</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-home')!.addEventListener('click', () => void this.switchOutfit('home'));
    document.getElementById('btn-event')!.addEventListener('click', () => void this.switchOutfit('event'));
    document.getElementById('cam-wide')!.addEventListener('click', () => {
      this.activeCam = 'wide';
      this.moveCam([1.06, 1.32, 2.38], [0.18, 0.86, -0.35], 0);
      this.renderHUD();
    });
    document.getElementById('cam-face')!.addEventListener('click', () => {
      this.activeCam = 'face';
      this.moveCam([0.38, 1.48, 0.44], [0.18, 1.43, -0.35], 1.15);
      this.renderHUD();
    });
    document.getElementById('cam-desk')!.addEventListener('click', () => {
      this.activeCam = 'desk';
      this.moveCam([0.92, 1.15, 0.08], [1.55, 0.80, -0.60], 1.2);
      this.renderHUD();
    });

    this.rootUI.querySelectorAll<HTMLButtonElement>('[data-emo]').forEach((b) => {
      b.addEventListener('click', () => {
        const emo = b.dataset.emo as VrmEmotion;
        this.activeEmo = emo;
        this.arjun.setEmotion(emo);
        this.renderHUD();
      });
    });
    this.rootUI.querySelectorAll<HTMLButtonElement>('[data-anim]').forEach((b) => {
      b.addEventListener('click', () => {
        const anim = b.dataset.anim as ActorAnim;
        this.activeAnim = anim;
        this.arjun.setAnim(anim);
        this.renderHUD();
      });
    });

    document.getElementById('btn-speak')!.addEventListener('click', () => void this.speakCurrent());
    document.getElementById('btn-next-line')!.addEventListener('click', () => {
      this.lineIdx = (this.lineIdx + 1) % this.lines.length;
      this.renderHUD();
      void this.speakCurrent();
    });
  }

  private async switchOutfit(outfit: 'home' | 'event'): Promise<void> {
    if (this.activeOutfit === outfit) return;
    await this.loadArjun(outfit);
    this.renderHUD();
  }

  private moveCam(pos: [number, number, number], target: [number, number, number], bokeh: number): void {
    this.camera.position.set(...pos);
    this.controls.target.set(...target);
    this.controls.update();
    this.dofEffect.bokehScale = bokeh;
  }

  private async speakCurrent(): Promise<void> {
    const line = this.lines[this.lineIdx];
    this.activeEmo = line.emotion;
    this.activeAnim = line.emotion === 'shocked' ? 'phone_call' : line.emotion === 'happy' ? 'cheer' : 'point';
    this.arjun.setEmotion(this.activeEmo);
    this.arjun.setAnim(this.activeAnim);
    this.isSpeaking = true;
    const status = document.getElementById('s0-speak-status');
    const tag = document.getElementById('s0-emo-tag');
    if (status) status.textContent = '● SPEAKING';
    if (tag) tag.textContent = line.emotion.toUpperCase();

    await this.audio.playVoice(
      line.voiceFile,
      line.lipsyncFile,
      (ls) => this.arjun.startLipSync(ls),
      () => {
        this.isSpeaking = false;
        this.arjun.stopLipSync();
        // Relax expression & pose gently AND sync button highlight after finishing speech
        this.activeEmo = 'neutral';
        this.activeAnim = 'idle';
        this.arjun.setEmotion('neutral');
        this.arjun.setAnim('idle');
        this.renderHUD();
        const st = document.getElementById('s0-speak-status');
        if (st) st.textContent = 'DONE · REPLAY';
      }
    );
  }

  private loop = (): void => {
    requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.ceilingFan) this.ceilingFan.rotation.y += dt * 4.5;
    if (this.dustPoints) {
      const attr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) + dt * 0.04;
        if (y > 2.65) y = 0.25;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    this.controls.update();
    this.arjun.update(dt, this.camera.position);
    this.composer.render(dt);
  };
}
