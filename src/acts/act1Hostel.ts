import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { gameState } from '../core/state';
import type { ActSnapshot, CandidateData, HackathonTrack } from '../core/types';
import stage0Dialogue from '../data/stage0_dialogue.json';
import { assets } from '../engine/assets';
import { PhysicsWorld } from '../engine/physics';
import { voiceAudio } from '../game/audioController';
import { type ActorAnim, VRMActor, type VrmEmotion } from '../game/vrmActor';
import { audio } from '../systems/audio';
import { InteractionSystem } from '../systems/interaction';
import { formatCountdownMMSS } from '../utils/math';
import type { ActContext, GameAct } from './baseAct';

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

type Act1Step = 'wakeup' | 'desk' | 'phone' | 'draft' | 'transport' | 'register' | 'done';

const STEP_LABELS: Record<Act1Step, string> = {
  wakeup: 'Start Morning Wake-Up Call (09:05 AM)',
  desk: 'Check Charging Phone & Power Bank',
  phone: 'Call 3 Friends for Availability',
  draft: 'Draft Squad (3 Starters + 1 Reserve)',
  transport: 'Pick Transport to XYZ College',
  register: 'Submit Team Name & Track',
  done: 'Head Out to XYZ College (Act II)',
};

const VOICE_LINES = stage0Dialogue.lines as Stage0Line[];

export class Act1Hostel implements GameAct {
  public readonly id = 1;
  public scene = new THREE.Scene();
  public physics = new PhysicsWorld();
  public interactions = new InteractionSystem();

  private arjun = new VRMActor();
  private ceilingFan: THREE.Object3D | null = null;
  private dustPoints: THREE.Points | null = null;
  private step: Act1Step = 'wakeup';
  private time = 0;
  private disposed = false;
  private missedRegFired = false;
  private timers: number[] = [];
  private activeCamKey: 'wide' | 'face' | 'desk' = 'wide';
  private fallbackHint: string | null = null;

  private readonly shotWide = {
    position: new THREE.Vector3(1.06, 1.32, 2.38),
    lookAt: new THREE.Vector3(0.18, 0.86, -0.35),
    fov: 54,
  };
  private readonly shotFace = {
    position: new THREE.Vector3(0.42, 1.48, 0.56),
    lookAt: new THREE.Vector3(0.18, 1.42, -0.35),
    fov: 46,
  };
  private readonly shotDesk = {
    position: new THREE.Vector3(0.92, 1.15, 0.08),
    lookAt: new THREE.Vector3(1.55, 0.8, -0.6),
    fov: 48,
  };

  public async init(ctx: ActContext): Promise<void> {
    this.disposed = false;
    this.missedRegFired = false;
    this.step = gameState.registered ? 'done' : gameState.selectedTeam.length >= 3 ? 'transport' : 'wakeup';
    if (gameState.currentAct === 1 && !gameState.registered && gameState.registrationSecondsLeft <= 0) {
      gameState.registrationSecondsLeft = 30 * 60;
    }

    this.scene.background = new THREE.Color(0xf6d3a5);
    this.scene.fog = new THREE.FogExp2(0xefcfab, 0.04);

    // Match proven sunlit bedroom grading
    ctx.setColorGrade({
      saturation: 0.1,
      hue: 0,
      brightness: 0.015,
      contrast: 0.08,
      vignetteDarkness: 0.32,
      vignetteOffset: 0.36,
      bloomIntensity: 0.36,
      bloomThreshold: 0.92,
      chromaticAberration: 0.00025,
      exposure: 1.05,
    });

    // Camera safely INSIDE South wall (z <= 2.38) framing Arjun head-to-toe!
    ctx.camera.bounds = { minX: -2.05, maxX: 1.95, minZ: -2.1, maxZ: 2.38, maxY: 2.35 };
    ctx.camera.setShot(this.shotWide, true);

    // 1. HDRI morning sky lighting (cached via AssetManager)
    try {
      const env = await assets.loadHDRI('kloofendal_48d_partly_cloudy_puresky', ctx.renderer);
      if (!this.disposed) {
        this.scene.environment = env;
        this.scene.environmentIntensity = 0.65;
      }
    } catch (err) {
      console.warn('[Act1] HDRI slow/unavailable, using morning fill fallback', err);
    }

    // 2. Live warm sunrise lights
    const hemi = new THREE.HemisphereLight(0xffedd5, 0x6b4226, 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffcf8b, 2.8);
    sun.position.set(2.4, 3.3, -4.6);
    sun.castShadow = ctx.quality !== 'low';
    sun.shadow.mapSize.set(ctx.quality === 'high' ? 2048 : 1024, ctx.quality === 'high' ? 2048 : 1024);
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

    // 3. Load real Blender 4.5 OptiX-baked bedroom.glb + bedroom_lightmap.png (with safe fallback)
    await this.loadBedroomScene(ctx);

    // 4. Radial-glow dust motes floating through morning sunbeams
    this.buildDustMotes();

    // 5. Load real VRM Arjun (arjun_home.vrm) via hardened VRMActor
    await this.loadArjun(ctx);

    // 6. Keep an always-reachable interaction prompt so pressing [E] resumes any dismissed step
    this.interactions.register({
      id: 'act1_continue',
      label: STEP_LABELS[this.step],
      position: new THREE.Vector3(0.18, 0, -0.35),
      radius: 99,
      enabled: true,
      onInteract: () => {
        if (!this.disposed) this.runCurrentStep(ctx);
      },
    });

    // Subtle soft floor anchor for physics consistency
    this.physics.addFloor(6, 6, 0);
    this.physics.createPlayer(0.18, 0, -0.35);

    voiceAudio.setMuted(gameState.settings.muted, gameState.settings.volume);
    audio.stopMusic();
  }

  private async loadBedroomScene(ctx: ActContext): Promise<void> {
    const gltfLoader = new GLTFLoader();
    const texLoader = new THREE.TextureLoader();

    const loadNotice = window.setTimeout(() => {
      if (!this.disposed && !this.ceilingFan) {
        this.fallbackHint = 'Loading high-detail OptiX bedroom…';
        ctx.showToast('Loading baked bedroom scene…', 'info');
      }
    }, 3500);
    this.timers.push(loadNotice);

    try {
      const [bedroomGltf, lightMap] = await Promise.all([
        gltfLoader.loadAsync('./assets/models/bedroom.glb'),
        texLoader.loadAsync('./assets/models/bedroom_lightmap.png').catch(() => null),
      ]);
      window.clearTimeout(loadNotice);
      if (this.disposed) return;

      if (lightMap) {
        lightMap.flipY = false;
        lightMap.colorSpace = THREE.SRGBColorSpace;
        lightMap.channel = 1;
      }

      bedroomGltf.scene.traverse((obj) => {
        if (obj.name === 'CeilingFan') this.ceilingFan = obj;
        if (obj instanceof THREE.Mesh) {
          obj.castShadow =
            ctx.quality !== 'low' && !obj.name.startsWith('Floor') && !obj.name.startsWith('Ceiling');
          obj.receiveShadow = true;
          const isStatic = STATIC_LM_PREFIXES.some((p) => obj.name.startsWith(p));
          if (lightMap && isStatic && obj.geometry.attributes.uv1) {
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
      this.fallbackHint = null;
    } catch (err) {
      window.clearTimeout(loadNotice);
      console.error('[Act1] Failed loading bedroom.glb, rendering warm fallback room', err);
      this.buildFallbackBedroom();
      ctx.showToast('High-detail bedroom unavailable — loaded lightweight room.', 'warn');
    }
  }

  private buildFallbackBedroom(): void {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 5.4),
      new THREE.MeshStandardMaterial({ color: 0xccb89f, roughness: 0.7 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4eadb, roughness: 0.9 });
    const north = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3, 0.16), wallMat);
    north.position.set(0, 1.5, -2.7);
    const west = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 3, 5.4),
      new THREE.MeshStandardMaterial({ color: 0xb85d43, roughness: 0.88 })
    );
    west.position.set(-2.4, 1.5, 0);
    const east = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3, 5.4), wallMat);
    east.position.set(2.4, 1.5, 0);
    this.scene.add(floor, north, west, east);
  }

  private async loadArjun(ctx: ActContext): Promise<void> {
    try {
      this.arjun = new VRMActor();
      await this.arjun.load('./assets/models/arjun_home.vrm');
      if (this.disposed) {
        this.arjun.dispose();
        return;
      }
      this.arjun.root.position.set(0.18, 0.0, -0.35);
      this.arjun.root.rotation.y = 0.25;
      this.arjun.setEmotion('neutral');
      this.arjun.setAnim('idle');
      this.scene.add(this.arjun.root);
    } catch (err) {
      console.error('[Act1] Failed loading arjun_home.vrm', err);
      ctx.showToast('Arjun 3D model unavailable — continuing story flow.', 'warn');
    }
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

  private setCameraShot(key: 'wide' | 'face' | 'desk', ctx: ActContext): void {
    this.activeCamKey = key;
    if (key === 'face') ctx.camera.setShot(this.shotFace);
    else if (key === 'desk') ctx.camera.setShot(this.shotDesk);
    else ctx.camera.setShot(this.shotWide);
  }

  private playClip(lineId: string, emo: VrmEmotion, anim: ActorAnim, ctx: ActContext): void {
    const line = VOICE_LINES.find((l) => l.id === lineId);
    this.arjun.setEmotion(emo);
    this.arjun.setAnim(anim);
    if (!line) return;
    ctx.showSubtitle(line.speaker, line.text, 5200);
    voiceAudio.setMuted(gameState.settings.muted, gameState.settings.volume);
    void voiceAudio.playVoice(
      line.voiceFile,
      line.lipsyncFile,
      (ls) => {
        if (!this.disposed) this.arjun.startLipSync(ls);
      },
      () => {
        if (this.disposed) return;
        this.arjun.stopLipSync();
        if (!this.missedRegFired) {
          this.arjun.setEmotion('neutral');
          this.arjun.setAnim('idle');
        }
      }
    );
  }

  private defer(ms: number, fn: () => void): void {
    const id = window.setTimeout(() => {
      if (!this.disposed && !this.missedRegFired) fn();
    }, ms);
    this.timers.push(id);
  }

  private setStep(next: Act1Step): void {
    this.step = next;
    this.interactions.clear();
    this.interactions.register({
      id: 'act1_continue',
      label: STEP_LABELS[this.step],
      position: new THREE.Vector3(0.18, 0, -0.35),
      radius: 99,
      enabled: true,
      onInteract: () => {
        if (this.pendingCtx && !this.disposed) this.runCurrentStep(this.pendingCtx);
      },
    });
  }

  private pendingCtx: ActContext | null = null;

  public onReady(ctx: ActContext): void {
    this.pendingCtx = ctx;
    gameState.triggerNotification('reg_countdown_start');
    ctx.showToast('09:05 AM — 30:00 registration clock is LIVE!', 'warn');
    this.runCurrentStep(ctx);
  }

  private runCurrentStep(ctx: ActContext): void {
    this.pendingCtx = ctx;
    if (this.missedRegFired || this.disposed) return;
    const candidates = gameState.getAllCandidates();

    if (this.step === 'wakeup') {
      this.setCameraShot('face', ctx);
      this.playClip('s0_arjun_01', 'shocked', 'phone_call', ctx);
      ctx.openDialogue('act1_intro', () => {
        this.setStep('desk');
        this.defer(220, () => this.runCurrentStep(ctx));
      });
      return;
    }

    if (this.step === 'desk') {
      this.setCameraShot('desk', ctx);
      this.playClip('s0_arjun_02', 'tense', 'point', ctx);
      ctx.openDialogue('act1_wakeup_call', () => {
        this.setStep('phone');
        this.defer(220, () => this.runCurrentStep(ctx));
      });
      return;
    }

    if (this.step === 'phone') {
      this.setCameraShot('face', ctx);
      ctx.openDialogue('act1_phone_prep', () => {
        if (this.missedRegFired || this.disposed) return;
        ctx.openPhoneCallModal(candidates, (called: CandidateData[]) => {
          const names = called.map((c) => c.name).join(', ');
          if (names) {
            ctx.showToast(`Checked availability: ${names}`, 'info');
          }
          this.setStep('draft');
          this.defer(240, () => this.runCurrentStep(ctx));
        });
      });
      return;
    }

    if (this.step === 'draft') {
      this.setCameraShot('wide', ctx);
      ctx.openTeamDraftModal(candidates, (team: CandidateData[], reserve: CandidateData | null) => {
        gameState.setTeam(
          team.map((c) => c.id),
          reserve ? reserve.id : null
        );
        const squadSummary = team.map((c) => c.name).join(', ');
        ctx.showToast(
          `Squad drafted: ${squadSummary}${reserve ? ` (+ Reserve: ${reserve.name})` : ''}`,
          'good'
        );
        this.playClip('s0_arjun_03', 'smug', 'point', ctx);
        ctx.openDialogue('act1_squad_ready', () => {
          this.setStep('transport');
          this.defer(220, () => this.runCurrentStep(ctx));
        });
      });
      return;
    }

    if (this.step === 'transport') {
      this.setCameraShot('wide', ctx);
      ctx.openDialogue('act1_transport_choice', () => {
        this.setStep('register');
        this.defer(220, () => this.runCurrentStep(ctx));
      });
      return;
    }

    if (this.step === 'register') {
      this.setCameraShot('desk', ctx);
      ctx.openRegistrationModal((data: { teamName: string; track: HackathonTrack }) => {
        gameState.registerTeam(data.teamName, data.track);
        this.setStep('done');
        this.setCameraShot('face', ctx);
        this.playClip('s0_arjun_04', 'happy', 'cheer', ctx);
        ctx.showToast(`Registered "${data.teamName}" (${data.track})!`, 'good');
        ctx.openDialogue('act1_reg_ready', () => {
          ctx.saveCheckpoint?.();
          voiceAudio.stopVoice();
          ctx.goToAct(2);
        });
      });
      return;
    }

    // Done — advance cleanly to Act 2
    ctx.saveCheckpoint?.();
    voiceAudio.stopVoice();
    ctx.goToAct(2);
  }

  public update(dt: number, ctx: ActContext): void {
    this.time += dt;
    this.pendingCtx = ctx;

    // 1. Live 30-min registration countdown (ticks even inside modals, stops when paused/registered!)
    if (!this.missedRegFired && gameState.tickRegistrationTimer(dt)) {
      this.missedRegFired = true;
      voiceAudio.stopVoice();
      this.arjun.stopLipSync();
      this.arjun.setEmotion('sad');
      this.arjun.setAnim('slump');
      ctx.showToast('00:00 — Registration closed before you submitted!', 'bad');
      ctx.showEnding('missed_reg');
      return;
    }

    // 2. Spin ceiling fan & gently float dust motes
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

    // 3. Keep camera smoothly inside bedroom walls (z <= 2.38!)
    const targetPos = this.arjun.root.position;
    ctx.camera.update(dt, targetPos);
    ctx.rawCamera.position.x = THREE.MathUtils.clamp(ctx.rawCamera.position.x, -2.05, 1.95);
    ctx.rawCamera.position.y = THREE.MathUtils.clamp(ctx.rawCamera.position.y, 0.65, 2.35);
    ctx.rawCamera.position.z = THREE.MathUtils.clamp(ctx.rawCamera.position.z, -2.1, 2.38);

    // 4. Update VRM Arjun (blinking, breathing, lip-sync, arms-down idle pose, gaze toward camera)
    this.arjun.update(dt, ctx.rawCamera.position);

    // 5. Keep [E] resume interaction reachable whenever player isn't inside a modal
    if (!gameState.inModal && !gameState.paused && gameState.started) {
      this.interactions.update(targetPos);
    }
    void this.activeCamKey;
    void this.fallbackHint;
  }

  public getSnapshot(): ActSnapshot {
    const order: Act1Step[] = ['wakeup', 'desk', 'phone', 'draft', 'transport', 'register'];
    const curIdx = this.step === 'done' ? order.length : order.indexOf(this.step);
    return {
      actId: 1,
      objectiveTitle: `Register Before ${formatCountdownMMSS(gameState.registrationSecondsLeft)}`,
      objectiveSteps: [
        { label: 'Wake up late (09:05 AM)', done: curIdx > 0 },
        { label: 'Grab power bank & phone', done: curIdx > 1 },
        { label: 'Call 3 friends', done: curIdx > 2 },
        { label: 'Draft 3 + 1 reserve', done: curIdx > 3 },
        { label: 'Pick ride to XYZ College', done: curIdx > 4 },
        { label: 'Register team & track', done: gameState.registered },
      ],
      clockDisplay: gameState.getClockString(),
      playerPos: { x: 0.18, z: -0.35, yaw: 0.25 },
      mapRadius: 3.2,
      mapZones: [
        { x: -1.32, z: -0.68, w: 1.68, d: 2.12, color: 'rgba(245,158,11,0.38)', label: 'BED' },
        { x: 1.72, z: -0.72, w: 0.8, d: 1.62, color: 'rgba(56,189,248,0.42)', label: 'DESK' },
      ],
      mapMarkers: [
        { id: 'arjun', x: 0.18, z: -0.35, color: '#fbbf24', label: 'Arjun', kind: 'npc', pulse: !gameState.registered },
      ],
    };
  }

  public dispose(): void {
    this.disposed = true;
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
    voiceAudio.stopVoice();
    this.arjun.stopLipSync();
    this.arjun.dispose();
    if (this.dustPoints) {
      this.dustPoints.geometry.dispose();
      const mat = this.dustPoints.material as THREE.PointsMaterial;
      mat.map?.dispose();
      mat.dispose();
      this.dustPoints = null;
    }
    this.physics.dispose();
    this.interactions.clear();
  }
}

export default Act1Hostel;
