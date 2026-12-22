import * as THREE from 'three';
import { CHARACTER_PRESETS, StylizedCharacter } from '../characters/characterRig';
import { gameState } from '../core/state';
import type { ActSnapshot, EchoClueData, ProblemStatementData } from '../core/types';
import cluesData from '../data/clues.json';
import { assets, createCodeScreenTexture } from '../engine/assets';
import { PhysicsWorld } from '../engine/physics';
import { audio } from '../systems/audio';
import { InteractionSystem } from '../systems/interaction';
import { AmbientParticles, BeaconMarker } from '../systems/particles';
import type { ActContext, GameAct } from './baseAct';
import { PlayerMover } from './playerController';

const echoClues = cluesData.echoClues as EchoClueData[];
const problemStatements = (cluesData.problemStatements ?? []) as ProblemStatementData[];

const PRESENT_GRADE = {
  saturation: 0.08,
  hue: 0,
  brightness: 0.0,
  contrast: 0.1,
  vignetteDarkness: 0.34,
  vignetteOffset: 0.38,
  bloomIntensity: 0.58,
  bloomThreshold: 0.88,
  chromaticAberration: 0.0005,
  exposure: 1.05,
};

const FLASHBACK_GRADE = {
  saturation: -0.62,
  hue: 0.06,
  brightness: -0.02,
  contrast: 0.18,
  vignetteDarkness: 0.62,
  vignetteOffset: 0.25,
  bloomIntensity: 0.72,
  bloomThreshold: 0.78,
  chromaticAberration: 0.0022,
  exposure: 1.02,
};

export class Act3Echoes implements GameAct {
  public readonly id = 3;
  public scene = new THREE.Scene();
  public physics = new PhysicsWorld();
  public interactions = new InteractionSystem();

  private player!: StylizedCharacter;
  private mover!: PlayerMover;
  private particles!: AmbientParticles;
  private holoGroups: { id: string; group: THREE.Group; pos: THREE.Vector3; beacon: BeaconMarker; found: boolean }[] = [];
  private portalGroup!: THREE.Group;
  private portalBeacon!: BeaconMarker;
  private portalUnlocked = false;
  private planningDone = false;
  private time = 0;

  public async init(ctx: ActContext): Promise<void> {
    if (gameState.timeLeftMinutes > 48) gameState.timeLeftMinutes = 45;

    const env = await assets.loadHDRI('kloofendal_48d_partly_cloudy_puresky', ctx.renderer);
    this.scene.background = env;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.78;
    this.scene.fog = new THREE.FogExp2(0xe2d4ba, 0.018);

    ctx.setColorGrade(PRESENT_GRADE);

    const [grassPBR, tilePBR, brickPBR, woodPBR] = await Promise.all([
      assets.loadPBRSet('leafy_grass', 8, 8),
      assets.loadPBRSet('floor_tiles_06', 6, 6),
      assets.loadPBRSet('red_brick', 4, 2),
      assets.loadPBRSet('wood_table_001', 1.4, 1.4),
    ]);

    const HALF = 20;
    this.physics.addFloor(HALF * 2, HALF * 2, 0);
    this.physics.addStaticBox(0, 2, -HALF, HALF * 2, 4, 1);
    this.physics.addStaticBox(0, 2, HALF, HALF * 2, 4, 1);
    this.physics.addStaticBox(-HALF, 2, 0, 1, 4, HALF * 2);
    this.physics.addStaticBox(HALF, 2, 0, 1, 4, HALF * 2);

    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF * 2, HALF * 2),
      new THREE.MeshStandardMaterial({ ...grassPBR, roughness: 0.92 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    const tileMat = new THREE.MeshStandardMaterial({ ...tilePBR, color: 0xe7d9c6, roughness: 0.75 });
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.5, 0.06, 36), tileMat);
    plaza.position.y = 0.03;
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // Decorative colonnade around Innovation Hall plaza
    const brickMat = new THREE.MeshStandardMaterial({ ...brickPBR, color: 0xb8654a, roughness: 0.84 });
    const woodMat = new THREE.MeshStandardMaterial({ ...woodPBR, roughness: 0.65 });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.5;
      const ax = Math.cos(ang) * 14.5;
      const az = Math.sin(ang) * 14.5;
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.6, 2.2), brickMat);
      col.position.set(ax, 2.3, az);
      col.castShadow = true;
      col.receiveShadow = true;
      this.scene.add(col);
      this.physics.addStaticBox(ax, 2.3, az, 2.2, 4.6, 2.2);
    }

    // Lighting — golden 10:00 AM briefing plaza
    const hemi = new THREE.HemisphereLight(0xffe6b3, 0x5c4a32, 0.95);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffd28c, 2.1);
    sun.position.set(-14, 20, 12);
    sun.castShadow = ctx.quality !== 'low';
    sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(sun);

    this.particles = new AmbientParticles(140, 0xfbbf24, new THREE.Vector3(28, 5, 28), 0.085, 0.5);
    this.scene.add(this.particles.points);

    // 3 Problem Statement Echo stations
    const echoCoords: [number, number, string[]][] = [
      [-8.5, -5.0, ['TRIAL_KEY_9PM=sk-free', 'TRACK: AI & AGENTS', 'AI HEALTH TRIAGE']],
      [8.5, -4.5, ['"campus-orm": "^4.18.0"', 'TRACK: FINTECH', 'MICRO-SAVE WALLET']],
      [0, 8.8, ['Dashboard.tsx ●', 'TRACK: SMART CAMPUS', 'SMART CAMPUS PULSE']],
    ];

    echoClues.forEach((clue, idx) => {
      const [x, z, lines] = echoCoords[idx];
      const ps = problemStatements.find((p) => p.id === clue.problemStatementId);
      const colorNum = new THREE.Color(clue.color).getHex();

      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.0), woodMat);
      ped.position.set(x, 0.45, z);
      ped.castShadow = true;
      this.scene.add(ped);
      this.physics.addStaticBox(x, 0.45, z, 1.6, 0.9, 1.0);

      const holoGroup = new THREE.Group();
      holoGroup.position.set(x, 1.85, z);
      const tex = createCodeScreenTexture({
        title: ps ? ps.title : clue.title,
        accent: clue.color,
        lines,
        badge: 'ECHO BRIEF',
        errorMode: idx === 2,
      });
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 1.08, 0.06),
        new THREE.MeshStandardMaterial({
          map: tex,
          emissive: colorNum,
          emissiveMap: tex,
          emissiveIntensity: 1.45,
          transparent: true,
          opacity: 0.92,
        })
      );
      holoGroup.add(panel);
      this.scene.add(holoGroup);

      const light = new THREE.PointLight(colorNum, 7, 6.5);
      light.position.set(x, 2.0, z);
      this.scene.add(light);

      const beacon = new BeaconMarker(colorNum, x, 0, z);
      this.scene.add(beacon.group);

      const entry = { id: clue.id, group: holoGroup, pos: new THREE.Vector3(x, 0, z), beacon, found: false };
      this.holoGroups.push(entry);

      this.interactions.register({
        id: clue.id,
        label: `Replay Echo: ${ps ? ps.title : clue.title}`,
        position: new THREE.Vector3(x, 0, z),
        radius: 3.2,
        enabled: true,
        onInteract: () => {
          audio.playPortal();
          ctx.setColorGrade(FLASHBACK_GRADE);
          ctx.setLetterbox(true);
          ctx.setCutsceneDOF(true, 0.02);
          ctx.camera.setShot({
            position: new THREE.Vector3(x * 0.72, 2.1, z + (z > 0 ? -3.4 : 3.4)),
            lookAt: new THREE.Vector3(x, 1.7, z),
            fov: 40,
          });
          ctx.showFlashback(clue, () => {
            entry.found = true;
            this.interactions.setEnabled(clue.id, false);
            if (!gameState.echoesFound.includes(clue.id)) {
              gameState.echoesFound.push(clue.id);
              gameState.notify();
            }
            ctx.setColorGrade(PRESENT_GRADE);
            ctx.setLetterbox(false);
            ctx.setCutsceneDOF(false);
            ctx.camera.setShot(null);
            ctx.showToast(`Echo decoded: ${clue.rootCause}`, 'good');
            this.checkAllFound(ctx);
          });
        },
      });
    });

    // Center glowing Build Sprint Portal
    this.portalGroup = new THREE.Group();
    this.portalGroup.position.set(0, 0, 0);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.14, 14, 48),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 2.5, roughness: 0.15 })
    );
    ring.position.y = 2.1;
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.98, 42),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    disc.position.y = 2.1;
    const portalLight = new THREE.PointLight(0x00e5ff, 18, 12);
    portalLight.position.y = 2.1;
    this.portalGroup.add(ring, disc, portalLight);
    this.portalGroup.visible = false;
    this.scene.add(this.portalGroup);

    this.portalBeacon = new BeaconMarker(0x00e5ff, 0, 0, 0);
    this.portalBeacon.group.visible = false;
    this.scene.add(this.portalBeacon.group);

    this.interactions.register({
      id: 'enter_laptop',
      label: 'Enter 24-Hour Build Sprint (Act IV)',
      position: new THREE.Vector3(0, 0, 0),
      radius: 3.1,
      enabled: false,
      onInteract: () => {
        audio.playPortal();
        ctx.saveCheckpoint?.();
        ctx.goToAct(4);
      },
    });

    // Player
    this.player = new StylizedCharacter(CHARACTER_PRESETS.arjun);
    this.scene.add(this.player.group);
    this.physics.createPlayer(0, 0, -9.5);

    ctx.camera.bounds = { minX: -19, maxX: 19, minZ: -19, maxZ: 19, maxY: 14 };
    this.mover = new PlayerMover(this.player, this.physics, ctx.camera, 4.3, 7.2);
    ctx.camera.setImmediateFollow(this.player.group.position, Math.PI, 0.32, 6.0);

    audio.setMood('investigation');
    gameState.triggerNotification('act3_start');
  }

  public onReady(ctx: ActContext): void {
    ctx.openDialogue('act3_intro', () => {
      ctx.showSubtitle('Arjun', 'Inspect all 3 glowing Echo Stations to unlock Problem Statement, Scope & Stack!', 5400);
    });
  }

  private runPlanningSequence(ctx: ActContext): void {
    ctx.setLetterbox(true);
    ctx.camera.setShot({
      position: new THREE.Vector3(4.5, 2.8, -6.2),
      lookAt: new THREE.Vector3(0, 2.0, 0),
      fov: 46,
    });
    ctx.openDialogue('act3_problem_select', () => {
      ctx.openDialogue('act3_role_assign', () => {
        ctx.openDialogue('act3_scope_choice', () => {
          ctx.openDialogue('act3_stack_choice', () => {
            this.planningDone = true;
            this.portalGroup.visible = true;
            this.interactions.setEnabled('enter_laptop', true);
            ctx.openDialogue('act3_portal_ready', () => {
              ctx.setLetterbox(false);
              ctx.camera.setShot(null);
              ctx.saveCheckpoint?.();
              ctx.goToAct(4);
            });
          });
        });
      });
    });
  }

  private checkAllFound(ctx: ActContext): void {
    if (this.holoGroups.every((h) => h.found) && !this.portalUnlocked) {
      this.portalUnlocked = true;
      audio.playSuccess();
      this.runPlanningSequence(ctx);
    }
  }

  public update(dt: number, ctx: ActContext): void {
    this.time += dt;
    this.particles.update(dt);

    for (const h of this.holoGroups) {
      h.group.position.y = 1.85 + Math.sin(this.time * 2.4 + h.pos.x) * 0.14;
      h.group.lookAt(this.player.group.position.x, h.group.position.y, this.player.group.position.z);
      h.beacon.update(dt, !h.found);
    }

    if (this.portalUnlocked) {
      this.portalGroup.visible = true;
      this.portalGroup.children[0].rotation.z += dt * 1.6;
      this.portalBeacon.update(dt, true);
    }

    const allowMove = !gameState.inModal && !gameState.paused;
    const { pos } = this.mover.update(dt, allowMove);
    if (allowMove) this.interactions.update(pos);
    void ctx;
  }

  public getSnapshot(): ActSnapshot {
    const p = this.player.group.position;
    return {
      actId: 3,
      objectiveTitle: this.portalUnlocked ? 'Lock Plan & Enter Build Sprint' : '10:00 AM · Inspect 3 Echoes',
      objectiveSteps: [
        ...echoClues.map((c) => ({
          label: c.title,
          done: Boolean(this.holoGroups.find((h) => h.id === c.id)?.found),
        })),
        { label: 'Pick Problem, Roles, Scope & Stack', done: this.planningDone },
      ],
      clockDisplay: gameState.getClockString(),
      playerPos: { x: p.x, z: p.z, yaw: this.mover.yaw },
      mapRadius: 17,
      mapZones: [{ x: 0, z: 0, w: 18, d: 18, color: 'rgba(245,158,11,0.16)', label: 'PLAZA' }],
      mapMarkers: [
        ...this.holoGroups
          .filter((h) => !h.found)
          .map((h, i) => ({
            id: h.id,
            x: h.pos.x,
            z: h.pos.z,
            color: echoClues[i].color,
            label: echoClues[i].title,
            kind: 'clue' as const,
            pulse: true,
          })),
        ...(this.portalUnlocked ? [{ id: 'portal', x: 0, z: 0, color: '#00e5ff', label: 'Portal', kind: 'portal' as const, pulse: true }] : []),
      ],
    };
  }

  public dispose(): void {
    this.particles.dispose();
    this.holoGroups.forEach((h) => h.beacon.dispose());
    this.portalBeacon.dispose();
    this.player.dispose();
    this.physics.dispose();
    this.interactions.clear();
  }
}

export default Act3Echoes;
