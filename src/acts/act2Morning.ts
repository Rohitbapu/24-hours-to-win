import * as THREE from 'three';
import { CHARACTER_PRESETS, StylizedCharacter } from '../characters/characterRig';
import { gameState } from '../core/state';
import type { ActSnapshot } from '../core/types';
import { assets, createCodeScreenTexture, createPosterTexture } from '../engine/assets';
import { PhysicsWorld } from '../engine/physics';
import { audio } from '../systems/audio';
import { InteractionSystem } from '../systems/interaction';
import { AmbientParticles, BeaconMarker } from '../systems/particles';
import type { ActContext, GameAct } from './baseAct';
import { PlayerMover } from './playerController';

export class Act2Morning implements GameAct {
  public readonly id = 2;
  public scene = new THREE.Scene();
  public physics = new PhysicsWorld();
  public interactions = new InteractionSystem();

  private player!: StylizedCharacter;
  private mover!: PlayerMover;
  private memberA!: StylizedCharacter;
  private memberB!: StylizedCharacter;
  private memberC!: StylizedCharacter;
  private raju!: StylizedCharacter;
  private kavitha!: StylizedCharacter;
  private natarajan!: StylizedCharacter;
  private walkers: { char: StylizedCharacter; baseX: number; baseZ: number; dir: number; range: number; speed: number; t: number }[] = [];
  private particles!: AmbientParticles;
  private beacons: Record<string, BeaconMarker> = {};
  private time = 0;

  private nameA = 'Priya';
  private nameB = 'Karthik';
  private nameC = 'Sam';

  private checkinDone = false;
  private briefDone = false;
  private priyaDone = false;
  private karthikDone = false;
  private samDone = false;
  private chaiTaken = false;
  private transitioning = false;
  private transitionTimer: number | null = null;

  public async init(ctx: ActContext): Promise<void> {
    gameState.timeLeftMinutes = Math.max(55, Math.min(gameState.timeLeftMinutes, 90));
    this.nameA = gameState.getCandidateDisplayName('priya', 'Priya');
    this.nameB = gameState.getCandidateDisplayName('karthik', 'Karthik');
    this.nameC = gameState.getCandidateDisplayName('sam', 'Sam');

    const env = await assets.loadHDRI('kloofendal_48d_partly_cloudy_puresky', ctx.renderer);
    this.scene.background = env;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.9;
    this.scene.fog = new THREE.FogExp2(0xcee4f5, 0.014);

    ctx.setColorGrade({
      saturation: 0.16,
      hue: 0,
      brightness: 0.02,
      contrast: 0.09,
      vignetteDarkness: 0.24,
      vignetteOffset: 0.42,
      bloomIntensity: 0.36,
      bloomThreshold: 0.98,
      chromaticAberration: 0.00025,
      exposure: 1.05,
    });

    const [grassPBR, tilePBR, brickPBR, plasterPBR, woodPBR] = await Promise.all([
      assets.loadPBRSet('leafy_grass', 10, 10),
      assets.loadPBRSet('floor_tiles_06', 8, 2.5),
      assets.loadPBRSet('red_brick', 5, 2),
      assets.loadPBRSet('painted_plaster_wall', 3, 2),
      assets.loadPBRSet('wood_table_001', 1.5, 1.5),
    ]);

    const HALF = 26;
    this.physics.addFloor(HALF * 2, HALF * 2, 0);
    this.physics.addStaticBox(0, 2, -HALF, HALF * 2, 4, 1);
    this.physics.addStaticBox(0, 2, HALF, HALF * 2, 4, 1);
    this.physics.addStaticBox(-HALF, 2, 0, 1, 4, HALF * 2);
    this.physics.addStaticBox(HALF, 2, 0, 1, 4, HALF * 2);

    // Courtyard lawn
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF * 2, HALF * 2),
      new THREE.MeshStandardMaterial({ ...grassPBR, roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Paved pathways cross
    const pathMat = new THREE.MeshStandardMaterial({ ...tilePBR, color: 0xe2d8c8, roughness: 0.78 });
    const pathNS = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.05, HALF * 1.9), pathMat);
    pathNS.position.set(0, 0.025, 0);
    pathNS.receiveShadow = true;
    const pathEW = new THREE.Mesh(new THREE.BoxGeometry(HALF * 1.9, 0.05, 5.2), pathMat);
    pathEW.position.set(0, 0.026, 0);
    pathEW.receiveShadow = true;
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.06, 32), pathMat);
    plaza.position.y = 0.03;
    plaza.receiveShadow = true;
    this.scene.add(pathNS, pathEW, plaza);

    // Campus Architecture
    const brickMat = new THREE.MeshStandardMaterial({ ...brickPBR, color: 0xc26c52, roughness: 0.85 });
    const plasterMat = new THREE.MeshStandardMaterial({ ...plasterPBR, color: 0xf4eadb, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ ...woodPBR, roughness: 0.65 });

    this.addBuilding(-13, -15, 16, 7.5, 8, brickMat, plasterMat, 'HOSTEL BLOCK B');
    this.physics.addStaticBox(-13, 3.75, -15, 16, 7.5, 8);

    this.addBuilding(13, -16, 15, 8.5, 8, plasterMat, brickMat, 'INNOVATION HALL');
    this.physics.addStaticBox(13, 4.25, -16, 15, 8.5, 8);

    // XYZ College of Engineering Arch Gate Branding
    const archMat = new THREE.MeshStandardMaterial({ color: 0xf1e5d1, roughness: 0.72 });
    const pL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 6.2, 1.15), archMat);
    pL.position.set(-3.6, 3.1, -19);
    const pR = pL.clone();
    pR.position.x = 3.6;
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.35, 1.45), brickMat);
    archTop.position.set(0, 6.3, -19);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 1.12),
      new THREE.MeshStandardMaterial({
        map: assets.createCanvasTexture(1024, 160, (c, w, h) => {
          c.fillStyle = '#0f172a';
          c.fillRect(0, 0, w, h);
          c.strokeStyle = '#f59e0b';
          c.lineWidth = 8;
          c.strokeRect(4, 4, w - 8, h - 8);
          c.fillStyle = '#fbbf24';
          c.font = 'bold 42px "Outfit", sans-serif';
          c.textAlign = 'center';
          c.fillText('XYZ COLLEGE OF ENGINEERING · CHENNAI', w / 2, 66);
          c.fillStyle = '#38bdf8';
          c.font = 'bold 28px "JetBrains Mono", monospace';
          c.fillText('24 HOURS TO WIN · LARPATHON HACKATHON', w / 2, 118);
        }),
      })
    );
    banner.position.set(0, 6.3, -18.24);
    const posterL = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.4),
      new THREE.MeshStandardMaterial({
        map: createPosterTexture('#0f172a', '#f59e0b', '24H WIN', '09:35 AM', 'XYZ College'),
      })
    );
    posterL.position.set(-3.6, 2.7, -18.38);
    const posterR = posterL.clone();
    posterR.position.x = 3.6;
    pL.castShadow = pR.castShadow = archTop.castShadow = true;
    this.scene.add(pL, pR, archTop, banner, posterL, posterR);
    this.physics.addStaticBox(-3.6, 3.1, -19, 1.15, 6.2, 1.15);
    this.physics.addStaticBox(3.6, 3.1, -19, 1.15, 6.2, 1.15);

    // Check-in Registration Canopy & Desk (Center-North: 0, 0, -11.5)
    const deskRoof = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.2, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 })
    );
    deskRoof.position.set(0, 2.9, -11.5);
    deskRoof.castShadow = true;
    const deskCounter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 1.0), woodMat);
    deskCounter.position.set(0, 0.5, -11.5);
    deskCounter.castShadow = true;
    const deskSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.9, 0.65),
      new THREE.MeshStandardMaterial({
        map: assets.createCanvasTexture(640, 108, (c, w, h) => {
          c.fillStyle = '#0f172a';
          c.fillRect(0, 0, w, h);
          c.fillStyle = '#38bdf8';
          c.font = 'bold 34px "Outfit", sans-serif';
          c.textAlign = 'center';
          const tag = gameState.teamName ? `CHECK-IN · ${gameState.teamName.toUpperCase().slice(0, 16)}` : 'TEAM CHECK-IN & BADGES';
          c.fillText(tag, w / 2, 66);
        }),
      })
    );
    deskSign.position.set(0, 3.35, -10.18);
    this.scene.add(deskRoof, deskCounter, deskSign);
    for (const px of [-2.1, 2.1]) {
      for (const pz of [-1.05, 1.05]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 2.9, 8),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 })
        );
        post.position.set(px, 1.45, -11.5 + pz);
        this.scene.add(post);
      }
    }
    this.physics.addStaticBox(0, 0.6, -11.5, 3.9, 1.2, 1.1);

    // Center Courtyard Fountain / Monument
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 0.55, 24), archMat);
    base.position.set(0, 0.28, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(1.72, 1.72, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.82 })
    );
    water.position.set(0, 0.56, 0);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 1.6, 14), archMat);
    pillar.position.set(0, 1.15, 0);
    const globe = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.45, 1),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 })
    );
    globe.position.set(0, 2.1, 0);
    globe.castShadow = true;
    this.scene.add(base, water, pillar, globe);
    this.physics.addStaticBox(0, 1.0, 0, 3.8, 2.0, 3.8);

    // 1. Hostel Veranda Cot for Teammate 1 (-10.2, 0, -9.4)
    const cot = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.5, 1.2), woodMat);
    cot.position.set(-10.2, 0.25, -9.4);
    cot.castShadow = true;
    const blanket = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.2, 1.1),
      new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.9 })
    );
    blanket.position.set(-10.2, 0.58, -9.4);
    this.scene.add(cot, blanket);
    this.physics.addStaticBox(-10.2, 0.4, -9.4, 2.3, 0.8, 1.2);

    // 2. Raju's Chai Tapri Stall (East-South: 12.5, 0, 8.5)
    const tapriRoof = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.22, 2.8),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55, metalness: 0.2 })
    );
    tapriRoof.position.set(12.5, 2.85, 8.5);
    tapriRoof.rotation.z = 0.08;
    tapriRoof.castShadow = true;
    const tapriCounter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.05, 1.2), woodMat);
    tapriCounter.position.set(12.5, 0.525, 8.5);
    tapriCounter.castShadow = true;
    this.scene.add(tapriRoof, tapriCounter);
    for (const px of [-1.8, 1.8]) {
      for (const pz of [-1.0, 1.0]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 2.85, 8),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 })
        );
        post.position.set(12.5 + px, 1.425, 8.5 + pz);
        this.scene.add(post);
      }
    }
    const chaiSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 0.65),
      new THREE.MeshStandardMaterial({
        map: assets.createCanvasTexture(512, 96, (c, w, h) => {
          c.fillStyle = '#f59e0b';
          c.fillRect(0, 0, w, h);
          c.fillStyle = '#1c1917';
          c.font = 'bold 42px "Outfit", sans-serif';
          c.textAlign = 'center';
          c.fillText('RAJU CHAI TAPRI · ₹10', w / 2, 62);
        }),
      })
    );
    chaiSign.position.set(12.5, 3.25, 9.75);
    this.scene.add(chaiSign);
    this.physics.addStaticBox(12.5, 0.8, 8.5, 3.9, 1.6, 1.3);

    // 3. Outdoor Coding/Gaming Deck (West-South: -13.5, 0, 8.5)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.16, 4.2), woodMat);
    deck.position.set(-13.5, 0.08, 8.5);
    deck.receiveShadow = true;
    const samDesk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 1.1), woodMat);
    samDesk.position.set(-13.5, 0.45, 7.6);
    samDesk.castShadow = true;
    const samMon = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.62, 0.08),
      new THREE.MeshStandardMaterial({
        map: createCodeScreenTexture({
          title: 'VALOR-ISH — 1v2 CLUTCH',
          accent: '#f43f5e',
          lines: ['ROUND 12 - 12', 'TEAMMATES: "HOLD A!"', 'ALT-TAB: Dashboard.tsx ●', '// Definitely 15 mins...'],
          badge: 'GAMING LIVE',
          errorMode: true,
        }),
        emissive: 0xf43f5e,
        emissiveIntensity: 0.75,
      })
    );
    samMon.position.set(-13.5, 1.2, 7.35);
    this.scene.add(deck, samDesk, samMon);
    this.physics.addStaticBox(-13.5, 0.45, 7.6, 2.2, 0.9, 1.1);

    // Trees lining courtyard
    const treeCoords: [number, number, number][] = [
      [-18, -4, 1.15], [-19, 3, 0.95], [18, -5, 1.2], [19, 3.5, 1.05],
      [-7.5, 12.5, 1.1], [7, 13.5, 1.0], [-7, -6.5, 0.85], [7.5, -7, 0.92],
    ];
    for (const [tx, tz, sc] of treeCoords) {
      this.addTree(tx, tz, sc);
      this.physics.addStaticBox(tx, 1.5, tz, 0.9, 3.0, 0.9);
    }

    // Lighting — Crisp sunny Chennai morning
    const hemi = new THREE.HemisphereLight(0xbbe0ff, 0x7c6a4b, 1.05);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
    sun.position.set(18, 28, 16);
    sun.castShadow = ctx.quality !== 'low';
    sun.shadow.mapSize.set(ctx.quality === 'high' ? 2048 : 1024, ctx.quality === 'high' ? 2048 : 1024);
    sun.shadow.camera.left = -28;
    sun.shadow.camera.right = 28;
    sun.shadow.camera.top = 28;
    sun.shadow.camera.bottom = -28;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    this.particles = new AmbientParticles(130, 0xfff3c4, new THREE.Vector3(44, 6, 44), 0.08, 0.35);
    this.scene.add(this.particles.points);

    // Player & Squad NPCs
    this.player = new StylizedCharacter(CHARACTER_PRESETS.arjun);
    this.scene.add(this.player.group);
    this.physics.createPlayer(0, 0, 12.5);

    this.memberA = new StylizedCharacter(CHARACTER_PRESETS.priya);
    this.memberA.group.position.set(-10.2, 0, -7.8);
    this.memberA.group.rotation.y = 0.4;
    this.scene.add(this.memberA.group);

    this.memberB = new StylizedCharacter(CHARACTER_PRESETS.karthik);
    this.memberB.group.position.set(10.2, 0, 9.4);
    this.memberB.group.rotation.y = -Math.PI * 0.7;
    this.scene.add(this.memberB.group);

    this.memberC = new StylizedCharacter(CHARACTER_PRESETS.sam);
    this.memberC.group.position.set(-13.5, 0, 9.05);
    this.memberC.group.rotation.y = Math.PI;
    this.memberC.setPose('type');
    this.scene.add(this.memberC.group);

    this.raju = new StylizedCharacter({
      name: 'Raju Bhaiya',
      skin: 0xb0744d,
      hair: 0x1c1917,
      shirt: 0xb45309,
      shirtAccent: 0xfef3c7,
      pants: 0x334155,
      shoes: 0x1c1917,
    });
    this.raju.group.position.set(12.5, 0, 7.2);
    this.scene.add(this.raju.group);

    this.kavitha = new StylizedCharacter({
      name: 'Ms. Kavitha',
      skin: 0xc28962,
      hair: 0x18181b,
      shirt: 0x1d4ed8,
      shirtAccent: 0xfbbf24,
      pants: 0x1e293b,
      shoes: 0x111827,
    });
    this.kavitha.group.position.set(0, 0, -12.6);
    this.scene.add(this.kavitha.group);

    this.natarajan = new StylizedCharacter(CHARACTER_PRESETS.judge);
    this.natarajan.group.position.set(4.5, 0, -10.8);
    this.natarajan.group.rotation.y = -0.3;
    this.scene.add(this.natarajan.group);

    // Ambient strolling students
    for (let i = 0; i < 6; i++) {
      const st = new StylizedCharacter(i % 2 === 0 ? CHARACTER_PRESETS.student_a : CHARACTER_PRESETS.student_b, 0.96);
      const baseX = i < 3 ? -8 + i * 8 : -15 + (i - 3) * 15;
      const baseZ = i < 3 ? -4.8 : 4.2;
      st.group.position.set(baseX, 0, baseZ);
      this.scene.add(st.group);
      this.walkers.push({ char: st, baseX, baseZ, dir: i % 2 === 0 ? 1 : -1, range: 4.5 + (i % 2) * 1.5, speed: 1.35 + i * 0.18, t: i * 1.1 });
    }

    // Beacons
    this.beacons.checkin = new BeaconMarker(0x38bdf8, 0, 0, -9.8);
    this.beacons.brief = new BeaconMarker(0x94a3b8, 4.5, 0, -10.2);
    this.beacons.priya = new BeaconMarker(0xbe123c, -10.2, 0, -7.8);
    this.beacons.karthik = new BeaconMarker(0x0f766e, 10.2, 0, 9.4);
    this.beacons.sam = new BeaconMarker(0x6d28d9, -13.5, 0, 9.8);
    this.beacons.chai = new BeaconMarker(0xf59e0b, 12.5, 0, 10.2);
    Object.values(this.beacons).forEach((b) => this.scene.add(b.group));

    // Interactions
    this.interactions.register({
      id: 'checkin',
      label: 'Check-In Desk · Ms. Kavitha (Badges)',
      position: new THREE.Vector3(0, 0, -9.8),
      radius: 3.4,
      enabled: true,
      onInteract: () => {
        audio.playInteract();
        ctx.setLetterbox(true);
        ctx.camera.setShot({
          position: new THREE.Vector3(2.8, 2.2, -7.0),
          lookAt: new THREE.Vector3(0, 1.3, -12.2),
          fov: 44,
        });
        ctx.openDialogue('act2_checkin_desk', () => {
          this.checkinDone = true;
          this.interactions.setEnabled('checkin', false);
          ctx.setLetterbox(false);
          ctx.camera.setShot(null);
          ctx.showToast(
            gameState.teamName
              ? `Finalist badges issued for "${gameState.teamName}"!`
              : 'Finalist badges issued!',
            'good'
          );
          this.checkDone(ctx);
        });
      },
    });

    this.interactions.register({
      id: 'brief',
      label: 'Talk to Prof. Natarajan (Judging Hint)',
      position: new THREE.Vector3(4.5, 0, -10.2),
      radius: 3.1,
      enabled: true,
      onInteract: () => {
        audio.playInteract();
        ctx.openDialogue('act2_organiser_brief', () => {
          this.briefDone = true;
          this.interactions.setEnabled('brief', false);
          ctx.showToast('Organizer rubric noted!', 'info');
        });
      },
    });

    this.interactions.register({
      id: 'priya',
      label: `Sync API Key with ${this.nameA}`,
      position: new THREE.Vector3(-10.2, 0, -7.8),
      radius: 3.2,
      enabled: true,
      onInteract: () => {
        audio.playInteract();
        ctx.setLetterbox(true);
        ctx.camera.setShot({
          position: new THREE.Vector3(-7.0, 2.2, -5.0),
          lookAt: new THREE.Vector3(-10.2, 1.2, -7.8),
          fov: 42,
        });
        ctx.openDialogue('act2_priya_meet', () => {
          this.priyaDone = true;
          this.memberA.setPose('celebrate');
          this.interactions.setEnabled('priya', false);
          ctx.setLetterbox(false);
          ctx.camera.setShot(null);
          ctx.showToast(`${this.nameA} synced for backend!`, 'good');
          this.checkDone(ctx);
        });
      },
    });

    this.interactions.register({
      id: 'karthik',
      label: `Find ${this.nameB} (Behind Chai Tapri)`,
      position: new THREE.Vector3(10.2, 0, 9.4),
      radius: 3.1,
      enabled: true,
      onInteract: () => {
        audio.playInteract();
        ctx.setLetterbox(true);
        ctx.camera.setShot({
          position: new THREE.Vector3(7.4, 2.0, 12.2),
          lookAt: new THREE.Vector3(10.3, 1.3, 9.3),
          fov: 42,
        });
        ctx.openDialogue('act2_karthik_meet', () => {
          this.karthikDone = true;
          this.memberB.setPose('celebrate');
          this.interactions.setEnabled('karthik', false);
          ctx.setLetterbox(false);
          ctx.camera.setShot(null);
          ctx.showToast(`${this.nameB} locked dependencies!`, 'good');
          this.checkDone(ctx);
        });
      },
    });

    this.interactions.register({
      id: 'sam',
      label: `Rally ${this.nameC} (Coding Deck)`,
      position: new THREE.Vector3(-13.5, 0, 9.8),
      radius: 3.3,
      enabled: true,
      onInteract: () => {
        audio.playInteract();
        ctx.setLetterbox(true);
        ctx.camera.setShot({
          position: new THREE.Vector3(-10.2, 2.1, 11.9),
          lookAt: new THREE.Vector3(-13.5, 1.2, 8.2),
          fov: 42,
        });
        ctx.openDialogue('act2_sam_meet', () => {
          this.samDone = true;
          this.memberC.setPose('idle');
          this.interactions.setEnabled('sam', false);
          ctx.setLetterbox(false);
          ctx.camera.setShot(null);
          ctx.showToast(`${this.nameC} switched off gaming!`, 'good');
          this.checkDone(ctx);
        });
      },
    });

    this.interactions.register({
      id: 'chai',
      label: 'Raju Chai Tapri (+Energy / +Morale)',
      position: new THREE.Vector3(12.5, 0, 10.2),
      radius: 2.9,
      enabled: true,
      onInteract: () => {
        audio.playInteract();
        ctx.openDialogue('act2_chai_pickup', () => {
          this.chaiTaken = true;
          this.interactions.setEnabled('chai', false);
          ctx.showToast('Hot Masala Chai boosted Energy & Morale!', 'good');
        });
      },
    });

    ctx.camera.bounds = { minX: -24.5, maxX: 24.5, minZ: -24.5, maxZ: 24.5, maxY: 16 };
    this.mover = new PlayerMover(this.player, this.physics, ctx.camera, 4.5, 7.6);
    ctx.camera.setImmediateFollow(this.player.group.position, 0, 0.34, 6.2);

    audio.setMood('morning_rush');
    gameState.triggerNotification('act2_start');

    ctx.camera.setShot(
      {
        position: new THREE.Vector3(10, 8.5, 19),
        lookAt: new THREE.Vector3(0, 1.8, -9),
        fov: 50,
      },
      true
    );
  }

  public onReady(ctx: ActContext): void {
    const ride = typeof gameState.flags.transport === 'string' ? gameState.flags.transport.toUpperCase() : '';
    if (ride) {
      ctx.showToast(`Arrived at XYZ College via ${ride}!`, 'info');
    }
    ctx.setLetterbox(true);
    ctx.openDialogue('act2_crash_intro', () => {
      gameState.triggerNotification('act2_crash');
      ctx.openDialogue('act2_arrival_gate', () => {
        ctx.setLetterbox(false);
        ctx.camera.setShot(null);
        ctx.showSubtitle(
          'Arjun',
          `Check in with Ms. Kavitha & rally ${this.nameA}, ${this.nameB}, and ${this.nameC} before 10:00 AM!`,
          5600
        );
      });
    });
  }

  private checkDone(ctx: ActContext): void {
    if (this.transitioning) return;
    if (this.priyaDone && this.karthikDone && this.samDone && this.checkinDone) {
      this.transitioning = true;
      audio.playSuccess();
      ctx.saveCheckpoint?.();
      ctx.showToast('Squad checked in & rallied! Heading to 10:00 AM Problem Statements...', 'good');
      this.transitionTimer = window.setTimeout(() => {
        this.transitionTimer = null;
        ctx.goToAct(3);
      }, 1200);
    } else if (this.priyaDone && this.karthikDone && this.samDone && !this.checkinDone) {
      ctx.showToast('Squad ready! Visit Ms. Kavitha at the Check-In Desk to enter Innovation Hall.', 'warn');
    }
  }

  private addBuilding(
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mainMat: THREE.Material,
    trimMat: THREE.Material,
    label: string
  ): void {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
    body.position.set(x, h / 2, z);
    body.castShadow = true;
    body.receiveShadow = true;
    this.scene.add(body);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.7, d + 0.5), trimMat);
    parapet.position.set(x, h + 0.35, z);
    parapet.castShadow = true;
    this.scene.add(parapet);

    const winMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.85 });
    for (let row = 0; row < 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.18), winMat);
        win.position.set(x + col * 2.7, 2.2 + row * 2.8, z + d / 2 + 0.05);
        this.scene.add(win);
      }
    }

    const signTex = assets.createCanvasTexture(512, 96, (c, sw, sh) => {
      c.fillStyle = '#0f172a';
      c.fillRect(0, 0, sw, sh);
      c.fillStyle = '#fbbf24';
      c.font = 'bold 40px "Outfit", sans-serif';
      c.textAlign = 'center';
      c.fillText(label, sw / 2, 62);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.05), new THREE.MeshStandardMaterial({ map: signTex }));
    sign.position.set(x, h - 0.6, z + d / 2 + 0.14);
    this.scene.add(sign);
  }

  private addTree(x: number, z: number, scale: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.34, 3.0, 10),
      new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.92 })
    );
    trunk.position.y = 1.5;
    trunk.castShadow = true;
    g.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.85 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.85 });
    for (const [ox, oy, oz, r, m] of [
      [0, 3.8, 0, 1.85, leafMat],
      [1.1, 3.2, 0.6, 1.15, leafMat2],
      [-1.0, 3.3, -0.5, 1.25, leafMat2],
    ] as [number, number, number, number, THREE.Material][]) {
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), m);
      crown.position.set(ox, oy, oz);
      crown.castShadow = true;
      g.add(crown);
    }
    this.scene.add(g);
  }

  public update(dt: number, ctx: ActContext): void {
    this.time += dt;
    this.particles.update(dt);
    const allowMove = !gameState.inModal && !gameState.paused && !this.transitioning;
    const { pos } = this.mover.update(dt, allowMove);

    this.memberA.update(dt, 0);
    this.memberB.update(dt, 0);
    this.memberC.update(dt, 0);
    this.raju.update(dt, 0);
    this.kavitha.update(dt, 0);
    this.natarajan.update(dt, 0);

    for (const w of this.walkers) {
      w.t += dt * w.speed;
      const offset = Math.sin(w.t * 0.45) * w.range;
      w.char.group.position.x = w.baseX + offset;
      w.char.group.rotation.y = Math.cos(w.t * 0.45) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      w.char.update(dt, 2.2);
    }

    this.beacons.checkin.update(dt, !this.checkinDone);
    this.beacons.brief.update(dt, !this.briefDone);
    this.beacons.priya.update(dt, !this.priyaDone);
    this.beacons.karthik.update(dt, !this.karthikDone);
    this.beacons.sam.update(dt, !this.samDone);
    this.beacons.chai.update(dt, !this.chaiTaken);

    if (allowMove) this.interactions.update(pos);
    void ctx;
  }

  public getSnapshot(): ActSnapshot {
    const p = this.player.group.position;
    return {
      actId: 2,
      objectiveTitle: 'Check In & Rally Your Squad',
      objectiveSteps: [
        { label: 'Check-In Desk (Ms. Kavitha)', done: this.checkinDone },
        { label: `Rally ${this.nameA} (Hostel Side)`, done: this.priyaDone },
        { label: `Find ${this.nameB} (Chai Tapri)`, done: this.karthikDone },
        { label: `Pull ${this.nameC} (Coding Deck)`, done: this.samDone },
      ],
      clockDisplay: gameState.getClockString(),
      playerPos: { x: p.x, z: p.z, yaw: this.mover.yaw },
      mapRadius: 23,
      mapZones: [
        { x: -13, z: -15, w: 16, d: 8, color: 'rgba(194,108,82,0.5)', label: 'HOSTEL' },
        { x: 13, z: -16, w: 15, d: 8, color: 'rgba(148,163,184,0.35)', label: 'HALL' },
        { x: 0, z: -11.5, w: 4.8, d: 2.6, color: 'rgba(56,189,248,0.45)', label: 'DESK' },
        { x: 12.5, z: 8.5, w: 4.5, d: 3, color: 'rgba(245,158,11,0.45)', label: 'CHAI' },
        { x: -13.5, z: 8.5, w: 5.5, d: 4.2, color: 'rgba(109,40,217,0.45)', label: 'DECK' },
      ],
      mapMarkers: [
        ...(!this.checkinDone ? [{ id: 'checkin', x: 0, z: -9.8, color: '#38bdf8', label: 'Check-In', kind: 'objective' as const, pulse: true }] : []),
        ...(!this.priyaDone ? [{ id: 'priya', x: -10.2, z: -7.8, color: '#fb7185', label: this.nameA, kind: 'npc' as const, pulse: true }] : []),
        ...(!this.karthikDone ? [{ id: 'karthik', x: 10.2, z: 9.4, color: '#2dd4bf', label: this.nameB, kind: 'npc' as const, pulse: true }] : []),
        ...(!this.samDone ? [{ id: 'sam', x: -13.5, z: 9.8, color: '#a78bfa', label: this.nameC, kind: 'npc' as const, pulse: true }] : []),
        ...(!this.chaiTaken ? [{ id: 'chai', x: 12.5, z: 10.2, color: '#f59e0b', label: 'Chai', kind: 'item' as const }] : []),
      ],
    };
  }

  public dispose(): void {
    if (this.transitionTimer !== null) {
      window.clearTimeout(this.transitionTimer);
      this.transitionTimer = null;
    }
    this.particles.dispose();
    Object.values(this.beacons).forEach((b) => b.dispose());
    this.player.dispose();
    this.memberA.dispose();
    this.memberB.dispose();
    this.memberC.dispose();
    this.raju.dispose();
    this.kavitha.dispose();
    this.natarajan.dispose();
    this.walkers.forEach((w) => w.char.dispose());
    this.physics.dispose();
    this.interactions.clear();
  }
}

export default Act2Morning;
