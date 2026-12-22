import * as THREE from 'three';
import { BugCreature, CHARACTER_PRESETS, StylizedCharacter } from '../characters/characterRig';
import { gameState } from '../core/state';
import type { ActSnapshot, BugPuzzleData } from '../core/types';
import puzzlesData from '../data/puzzles.json';
import { assets, createGridCircuitTexture } from '../engine/assets';
import { PhysicsWorld } from '../engine/physics';
import { audio } from '../systems/audio';
import { InteractionSystem } from '../systems/interaction';
import { AmbientParticles, BeaconMarker } from '../systems/particles';
import type { ActContext, GameAct } from './baseAct';
import { PlayerMover } from './playerController';

const bugDefs = puzzlesData.bugs as BugPuzzleData[];

interface BugEntity {
  instanceId: string;
  bugId: string;
  isMini: boolean;
  creature: BugCreature;
  beacon: BeaconMarker;
  pos: THREE.Vector3;
  alive: boolean;
}

export class Act4Machine implements GameAct {
  public readonly id = 4;
  public scene = new THREE.Scene();
  public physics = new PhysicsWorld();
  public interactions = new InteractionSystem();

  private player!: StylizedCharacter;
  private mover!: PlayerMover;
  private reserveNpc: StylizedCharacter | null = null;
  private reserveBeacon: BeaconMarker | null = null;
  private particles!: AmbientParticles;
  private bugEntities: BugEntity[] = [];
  private skyRings: THREE.Mesh[] = [];
  private portalGroup!: THREE.Group;
  private portalBeacon!: BeaconMarker;
  private portalOpen = false;
  private resolvedCount = 0;
  private crisisQueue = ['act4_crisis_merge', 'act4_crisis_wifi', 'act4_crisis_api_limit', 'act4_crisis_tired'];
  private crisisTimer: number | null = null;
  private disposed = false;
  private time = 0;

  public async init(ctx: ActContext): Promise<void> {
    if (gameState.timeLeftMinutes > 26) gameState.timeLeftMinutes = 25;

    this.scene.background = new THREE.Color(0x0c142c);
    this.scene.fog = new THREE.FogExp2(0x0e1836, 0.011);

    const env = await assets.loadHDRI('neon_photostudio', ctx.renderer);
    this.scene.environment = env;
    this.scene.environmentIntensity = 1.45;

    ctx.setColorGrade({
      saturation: 0.3,
      hue: 0,
      brightness: 0.06,
      contrast: 0.14,
      vignetteDarkness: 0.32,
      vignetteOffset: 0.4,
      bloomIntensity: 0.95,
      bloomThreshold: 0.65,
      chromaticAberration: 0.001,
      exposure: 1.24,
    });

    const HALF = 26;
    this.physics.addFloor(HALF * 2, HALF * 2, 0);
    this.physics.addStaticBox(0, 2, -HALF, HALF * 2, 4, 1);
    this.physics.addStaticBox(0, 2, HALF, HALF * 2, 4, 1);
    this.physics.addStaticBox(-HALF, 2, 0, 1, 4, HALF * 2);
    this.physics.addStaticBox(HALF, 2, 0, 1, 4, HALF * 2);

    // Bright reflective circuit-board ground
    const circuitTex = createGridCircuitTexture('#38bdf8', '#101f3d');
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF * 2, HALF * 2),
      new THREE.MeshStandardMaterial({
        map: circuitTex,
        emissive: 0x0ea5e9,
        emissiveMap: circuitTex,
        emissiveIntensity: 0.95,
        roughness: 0.38,
        metalness: 0.45,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Neon District Pads & Skyscrapers (bright vivid lighting)
    const districts: { x: number; z: number; color: number; label: string }[] = [
      { x: -13.5, z: -2, color: 0x00e5ff, label: 'FRONTEND DISTRICT' },
      { x: 13.5, z: -2, color: 0xffb703, label: 'API DISTRICT' },
      { x: 0, z: -15.5, color: 0x10b981, label: 'DATABASE DISTRICT' },
    ];

    for (const d of districts) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(5.6, 5.9, 0.12, 32),
        new THREE.MeshStandardMaterial({
          color: 0x081326,
          emissive: d.color,
          emissiveIntensity: 0.22,
          roughness: 0.25,
          metalness: 0.85,
        })
      );
      pad.position.set(d.x, 0.06, d.z);
      pad.receiveShadow = true;
      this.scene.add(pad);

      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(5.75, 0.08, 8, 48),
        new THREE.MeshStandardMaterial({ color: d.color, emissive: d.color, emissiveIntensity: 2.2 })
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.set(d.x, 0.12, d.z);
      this.scene.add(trim);

      for (const offset of [-1, 1]) {
        const h = 9 + Math.abs(d.x) * 0.25 + (offset > 0 ? 4 : 0);
        const tx = d.x + (d.x === 0 ? offset * 6.4 : d.x > 0 ? 6.4 : -6.4);
        const tz = d.z + (d.x === 0 ? -5.5 : offset * 4.5);
        this.addNeonTower(tx, tz, 3.0, h, 3.0, d.color);
        this.physics.addStaticBox(tx, h / 2, tz, 3.0, h, 3.0);
      }

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 0.9),
        new THREE.MeshBasicMaterial({
          map: assets.createCanvasTexture(512, 96, (c, w, h) => {
            c.fillStyle = '#030814';
            c.fillRect(0, 0, w, h);
            c.strokeStyle = `#${d.color.toString(16).padStart(6, '0')}`;
            c.lineWidth = 6;
            c.strokeRect(4, 4, w - 8, h - 8);
            c.fillStyle = `#${d.color.toString(16).padStart(6, '0')}`;
            c.font = 'bold 34px "JetBrains Mono", monospace';
            c.textAlign = 'center';
            c.fillText(d.label, w / 2, 60);
          }),
          side: THREE.DoubleSide,
        })
      );
      sign.position.set(d.x, 6.6, d.z);
      sign.lookAt(0, 6.6, 8);
      this.scene.add(sign);

      const light = new THREE.PointLight(d.color, 55, 28, 1.15);
      light.position.set(d.x, 5.6, d.z);
      this.scene.add(light);

      const len = Math.hypot(d.x, d.z);
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.08, len),
        new THREE.MeshStandardMaterial({ color: d.color, emissive: d.color, emissiveIntensity: 1.9 })
      );
      rail.position.set(d.x / 2, 0.05, d.z / 2);
      rail.rotation.y = Math.atan2(d.x, d.z);
      this.scene.add(rail);
    }

    // Floating overhead data rings in sky
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(10 + i * 5.5, 0.08, 8, 64),
        new THREE.MeshStandardMaterial({
          color: [0x00e5ff, 0xffb703, 0x10b981][i],
          emissive: [0x00e5ff, 0xffb703, 0x10b981][i],
          emissiveIntensity: 1.8,
        })
      );
      r.rotation.x = Math.PI / 2 + (i - 1) * 0.14;
      r.position.set(0, 11 + i * 3.5, -4);
      this.skyRings.push(r);
      this.scene.add(r);
    }

    // Bright cyber ambient + rim lighting so districts, towers & Arjun pop crisply
    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x3b1f63, 1.75);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xe0f2fe, 2.3);
    dir.position.set(12, 24, 18);
    dir.castShadow = ctx.quality !== 'low';
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.bias = -0.0006;
    dir.shadow.normalBias = 0.04;
    this.scene.add(dir);
    const rim = new THREE.DirectionalLight(0xc084fc, 1.25);
    rim.position.set(-16, 12, -14);
    this.scene.add(rim);
    const centerGlow = new THREE.PointLight(0x38bdf8, 35, 26, 1.2);
    centerGlow.position.set(0, 6.5, 6);
    this.scene.add(centerGlow);

    this.particles = new AmbientParticles(190, 0x00e5ff, new THREE.Vector3(44, 12, 44), 0.09, 0.55);
    this.scene.add(this.particles.points);

    // Optional Reserve Member Call-In Station (near center plaza right)
    const reserve = gameState.getReserveCandidate();
    if (reserve && !gameState.reserveCalledIn) {
      this.reserveNpc = new StylizedCharacter(CHARACTER_PRESETS.student_a, 0.98);
      this.reserveNpc.group.position.set(5.2, 0, 6.0);
      this.reserveNpc.group.rotation.y = -Math.PI * 0.7;
      this.scene.add(this.reserveNpc.group);

      this.reserveBeacon = new BeaconMarker(0x34d399, 5.2, 0, 6.0);
      this.scene.add(this.reserveBeacon.group);

      this.interactions.register({
        id: 'call_reserve',
        label: `Call in Reserve: ${reserve.name} (+Energy/+Morale/+Stability)`,
        position: new THREE.Vector3(5.2, 0, 6.0),
        radius: 3.2,
        enabled: true,
        onInteract: () => {
          audio.playSuccess();
          ctx.openDialogue('act4_call_reserve', () => {
            gameState.callInReserve();
            this.interactions.setEnabled('call_reserve', false);
            if (this.reserveBeacon) this.reserveBeacon.group.visible = false;
            ctx.showToast(`${reserve.name} tagged in with fresh filter coffee!`, 'good');
          });
        },
      });
    }

    // Center Compile Portal (Exit to Act 5)
    this.portalGroup = new THREE.Group();
    this.portalGroup.position.set(0, 0, 1.5);
    const pRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.18, 12, 48),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 2.6 })
    );
    pRing.position.y = 2.2;
    const pDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.05, 36),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    pDisc.position.y = 2.2;
    const pLight = new THREE.PointLight(0xf59e0b, 20, 14);
    pLight.position.y = 2.2;
    this.portalGroup.add(pRing, pDisc, pLight);
    this.portalGroup.visible = false;
    this.scene.add(this.portalGroup);

    this.portalBeacon = new BeaconMarker(0xf59e0b, 0, 0, 1.5);
    this.portalBeacon.group.visible = false;
    this.scene.add(this.portalBeacon.group);

    this.interactions.register({
      id: 'exit_portal',
      label: 'Head to Main Auditorium (Live Demo · Act V)',
      position: new THREE.Vector3(0, 0, 1.5),
      radius: 3.3,
      enabled: false,
      onInteract: () => {
        audio.playPortal();
        ctx.saveCheckpoint?.();
        ctx.goToAct(5);
      },
    });

    // Spawn 3 core District Bugs
    this.spawnBug('bug_frontend', -13.5, -2, false, ctx);
    this.spawnBug('bug_api', 13.5, -2, false, ctx);
    this.spawnBug('bug_db', 0, -15.5, false, ctx);

    // Also spawn optional crisis bugs if extra definitions exist (Git Hub Merge / Wi-Fi Drop)
    if (bugDefs.some((b) => b.id === 'bug_merge')) {
      this.spawnBug('bug_merge', -9.2, -10.5, false, ctx);
    }
    if (bugDefs.some((b) => b.id === 'bug_wifi')) {
      this.spawnBug('bug_wifi', 9.2, -10.5, false, ctx);
    }

    // Player
    this.player = new StylizedCharacter(CHARACTER_PRESETS.arjun);
    this.scene.add(this.player.group);
    this.physics.createPlayer(0, 0, 10.5);

    ctx.camera.bounds = { minX: -24, maxX: 24, minZ: -24, maxZ: 24, maxY: 16 };
    this.mover = new PlayerMover(this.player, this.physics, ctx.camera, 4.9, 8.4);
    ctx.camera.setImmediateFollow(this.player.group.position, 0, 0.34, 6.4);

    audio.setMood('cyber_city');
    gameState.triggerNotification('act4_start');
    ctx.camera.setShot(
      {
        position: new THREE.Vector3(0, 10.5, 21),
        lookAt: new THREE.Vector3(0, 2.2, -9),
        fov: 52,
      },
      true
    );
  }

  public onReady(ctx: ActContext): void {
    ctx.setLetterbox(true);
    ctx.openDialogue('act4_intro', () => {
      ctx.setLetterbox(false);
      ctx.camera.setShot(null);
      ctx.showSubtitle(
        'SYSTEM',
        'Debug Frontend, API, DB & sprint crisis bugs! Approach your Reserve teammate near plaza center for backup.',
        5600
      );
    });
  }

  private addNeonTower(x: number, z: number, w: number, h: number, d: number, color: number): void {
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        color: 0x172544,
        emissive: color,
        emissiveIntensity: 0.14,
        roughness: 0.35,
        metalness: 0.55,
      })
    );
    tower.position.set(x, h / 2, z);
    tower.castShadow = true;
    this.scene.add(tower);

    const stripeMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.0 });
    for (let y = 1.6; y < h - 0.8; y += 2.2) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), stripeMat);
      strip.position.set(x, y, z);
      this.scene.add(strip);
    }
  }

  private maybeTriggerSprintCrisis(ctx: ActContext): void {
    // Only trigger mid-sprint crisis when there are still alive bugs and no modal open
    if (!this.bugEntities.some((b) => b.alive) || gameState.inModal) return;
    if (this.crisisQueue.length === 0) return;
    if (this.resolvedCount === 1 || this.resolvedCount === 3) {
      const nextCrisis = this.crisisQueue.shift();
      if (nextCrisis) {
        this.crisisTimer = window.setTimeout(() => {
          this.crisisTimer = null;
          if (!this.disposed && !gameState.inModal && !this.portalOpen) {
            ctx.openDialogue(nextCrisis);
          }
        }, 380);
      }
    }
  }

  private spawnBug(bugId: string, x: number, z: number, isMini: boolean, ctx: ActContext): void {
    const def = bugDefs.find((b) => b.id === bugId) ?? bugDefs[0];
    const colorNum = new THREE.Color(def.color).getHex();
    const creature = new BugCreature(colorNum, 1.0, isMini);
    creature.group.position.set(x, 0, z);
    this.scene.add(creature.group);

    const beacon = new BeaconMarker(colorNum, x, 0, z);
    this.scene.add(beacon.group);

    const instanceId = `${bugId}_${Math.random().toString(36).slice(2, 8)}`;
    const entity: BugEntity = {
      instanceId,
      bugId,
      isMini,
      creature,
      beacon,
      pos: new THREE.Vector3(x, 0, z),
      alive: true,
    };
    this.bugEntities.push(entity);

    this.interactions.register({
      id: instanceId,
      label: `Debug ${isMini ? 'Mini-' : ''}${def.name} (${def.district})`,
      position: entity.pos,
      radius: 3.3,
      enabled: true,
      onInteract: () => {
        ctx.openBugEncounter(
          bugId,
          isMini,
          () => {
            // Read the Code — permanent kill!
            entity.alive = false;
            entity.creature.alive = false;
            entity.creature.group.visible = false;
            entity.beacon.group.visible = false;
            this.interactions.setEnabled(instanceId, false);
            this.resolvedCount++;
            gameState.readCodeCount++;
            gameState.codeStability = Math.min(100, gameState.codeStability + def.readCodeReward);
            gameState.morale = Math.min(100, gameState.morale + 3);
            if (!isMini) gameState.bugResolution[bugId] = 'read';
            gameState.logChoice({
              act: 4,
              speaker: 'Arjun',
              label: `Read the Code & fixed ${isMini ? 'mini-' : ''}${def.name}`,
              tag: 'CLEAN',
              impactSummary: `+${def.readCodeReward} Stability · Permanent fix`,
            });
            gameState.notify();
            ctx.showToast(`Permanent fix! +${def.readCodeReward} Code Stability`, 'good');
            this.checkVictory(ctx);
            this.maybeTriggerSprintCrisis(ctx);
          },
          () => {
            // Paste AI Fix — instant kill, lowers stability, spawns 2 mini-bugs for primary bugs!
            entity.alive = false;
            entity.creature.alive = false;
            entity.creature.group.visible = false;
            entity.beacon.group.visible = false;
            this.interactions.setEnabled(instanceId, false);
            this.resolvedCount++;
            gameState.aiFixCount++;
            gameState.codeStability = Math.max(8, gameState.codeStability - def.aiFixStabilityCost);
            gameState.triggerNotification('ai_paste');
            gameState.logChoice({
              act: 4,
              speaker: 'Arjun',
              label: `Pasted blind AI Fix on ${isMini ? 'mini-' : ''}${def.name}`,
              tag: 'SHORTCUT',
              impactSummary: `-${def.aiFixStabilityCost} Stability${!isMini ? ' · +2 mini-bugs spawned' : ''}`,
              costNote: `AI shortcut in ${def.district} risks live judging failure.`,
            });
            if (!isMini) {
              gameState.bugResolution[bugId] = 'ai';
              gameState.bugsSpawnedExtra += 2;
              ctx.camera.triggerShake(0.28, 0.4);
              const mx = x > 0 ? -2.2 : 2.2;
              this.spawnBug(bugId, x + mx, z + 2.4, true, ctx);
              this.spawnBug(bugId, x - mx * 0.6, z + 2.8, true, ctx);
              ctx.showToast(`AI Fix pasted! -${def.aiFixStabilityCost} Stability — spawned 2 more bugs!`, 'bad');
            } else {
              ctx.showToast(`Mini-bug patched with AI hack (-${Math.round(def.aiFixStabilityCost * 0.5)} Stability)`, 'warn');
              gameState.codeStability = Math.max(8, gameState.codeStability + Math.round(def.aiFixStabilityCost * 0.5));
            }
            gameState.notify();
            this.checkVictory(ctx);
          }
        );
      },
    });
  }

  private checkVictory(ctx: ActContext): void {
    const anyAlive = this.bugEntities.some((b) => b.alive);
    if (!anyAlive && !this.portalOpen) {
      this.portalOpen = true;
      this.portalGroup.visible = true;
      this.interactions.setEnabled('exit_portal', true);
      audio.playSuccess();
      ctx.setLetterbox(true);
      ctx.camera.setShot({
        position: new THREE.Vector3(5.2, 3.2, 7.6),
        lookAt: new THREE.Vector3(0, 2.0, 1.5),
        fov: 48,
      });
      ctx.openDialogue('act4_portal_ready', () => {
        ctx.setLetterbox(false);
        ctx.camera.setShot(null);
        ctx.saveCheckpoint?.();
        ctx.goToAct(5);
      });
    }
  }

  public update(dt: number, ctx: ActContext): void {
    this.time += dt;
    this.particles.update(dt);
    this.skyRings.forEach((r, i) => {
      r.rotation.z += dt * (i % 2 === 0 ? 0.16 : -0.12);
    });

    const allowMove = !gameState.inModal && !gameState.paused;
    const { pos } = this.mover.update(dt, allowMove);

    for (const b of this.bugEntities) {
      if (b.alive) {
        b.creature.update(dt, pos);
        b.beacon.update(dt, true);
      }
    }
    if (this.reserveNpc) this.reserveNpc.update(dt, 0);
    if (this.reserveBeacon) this.reserveBeacon.update(dt, !gameState.reserveCalledIn);
    if (this.portalOpen) {
      this.portalGroup.children[0].rotation.z += dt * 1.9;
      this.portalBeacon.update(dt, true);
    }

    if (allowMove) this.interactions.update(pos);
    void ctx;
  }

  public getSnapshot(): ActSnapshot {
    const p = this.player.group.position;
    const feAlive = this.bugEntities.filter((b) => b.bugId === 'bug_frontend' && b.alive).length;
    const apiAlive = this.bugEntities.filter((b) => b.bugId === 'bug_api' && b.alive).length;
    const dbAlive = this.bugEntities.filter((b) => b.bugId === 'bug_db' && b.alive).length;
    const crisisAlive = this.bugEntities.filter(
      (b) => (b.bugId === 'bug_merge' || b.bugId === 'bug_wifi') && b.alive
    ).length;

    return {
      actId: 4,
      objectiveTitle: this.portalOpen ? 'Step Through Golden Portal' : '24-Hour Build Sprint & Crises',
      objectiveSteps: [
        { label: `Frontend District (${feAlive} left)`, done: feAlive === 0 },
        { label: `API District (${apiAlive} left)`, done: apiAlive === 0 },
        { label: `Database District (${dbAlive} left)`, done: dbAlive === 0 },
        ...(crisisAlive > 0 || bugDefs.length > 3
          ? [{ label: `Merge & Wi-Fi Crises (${crisisAlive} left)`, done: crisisAlive === 0 }]
          : []),
        ...(this.portalOpen ? [{ label: 'Enter Compile Portal → Act 5', done: false }] : []),
      ],
      clockDisplay: gameState.getClockString(),
      playerPos: { x: p.x, z: p.z, yaw: this.mover.yaw },
      mapRadius: 23,
      mapZones: [
        { x: -13.5, z: -2, w: 9, d: 9, color: 'rgba(0,229,255,0.22)', label: 'FE' },
        { x: 13.5, z: -2, w: 9, d: 9, color: 'rgba(255,183,3,0.22)', label: 'API' },
        { x: 0, z: -15.5, w: 9, d: 9, color: 'rgba(16,185,129,0.22)', label: 'DB' },
      ],
      mapMarkers: [
        ...this.bugEntities
          .filter((b) => b.alive)
          .map((b) => {
            const def = bugDefs.find((d) => d.id === b.bugId) ?? bugDefs[0];
            return {
              id: b.instanceId,
              x: b.pos.x,
              z: b.pos.z,
              color: def.color,
              label: def.name,
              kind: 'bug' as const,
              pulse: true,
            };
          }),
        ...(gameState.reserve && !gameState.reserveCalledIn
          ? [{ id: 'reserve', x: 5.2, z: 6.0, color: '#34d399', label: 'Reserve', kind: 'npc' as const, pulse: true }]
          : []),
        ...(this.portalOpen
          ? [{ id: 'exit', x: 0, z: 1.5, color: '#f59e0b', label: 'Portal', kind: 'portal' as const, pulse: true }]
          : []),
      ],
    };
  }

  public dispose(): void {
    this.disposed = true;
    if (this.crisisTimer !== null) {
      window.clearTimeout(this.crisisTimer);
      this.crisisTimer = null;
    }
    this.particles.dispose();
    this.bugEntities.forEach((b) => {
      b.creature.dispose();
      b.beacon.dispose();
    });
    this.reserveNpc?.dispose();
    this.reserveBeacon?.dispose();
    this.portalBeacon.dispose();
    this.player.dispose();
    this.physics.dispose();
    this.interactions.clear();
  }
}

export default Act4Machine;
