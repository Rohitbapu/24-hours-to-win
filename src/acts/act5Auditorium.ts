import * as THREE from 'three';
import { CHARACTER_PRESETS, StylizedCharacter } from '../characters/characterRig';
import { gameState } from '../core/state';
import type { ActSnapshot, DemoStepData, ProblemStatementData } from '../core/types';
import cluesData from '../data/clues.json';
import puzzlesData from '../data/puzzles.json';
import { assets, createCodeScreenTexture } from '../engine/assets';
import { PhysicsWorld } from '../engine/physics';
import { audio } from '../systems/audio';
import { InteractionSystem } from '../systems/interaction';
import { AmbientParticles, BeaconMarker } from '../systems/particles';
import type { ActContext, GameAct } from './baseAct';
import { PlayerMover } from './playerController';

const demoSteps = puzzlesData.demoSteps as DemoStepData[];
const problemStatements = (cluesData.problemStatements ?? []) as ProblemStatementData[];

const JUDGE_QA_NODES = ['act5_judge_tech', 'act5_judge_business', 'act5_judge_strict'];

export class Act5Auditorium implements GameAct {
  public readonly id = 5;
  public scene = new THREE.Scene();
  public physics = new PhysicsWorld();
  public interactions = new InteractionSystem();

  private player!: StylizedCharacter;
  private mover!: PlayerMover;
  private judgeTech!: StylizedCharacter;
  private judgeBiz!: StylizedCharacter;
  private judgeStrict!: StylizedCharacter;
  private mateA!: StylizedCharacter;
  private mateB!: StylizedCharacter;
  private mateC!: StylizedCharacter;
  private crowd: StylizedCharacter[] = [];
  private screenMat!: THREE.MeshStandardMaterial;
  private podiumBeacon!: BeaconMarker;
  private particles!: AmbientParticles;
  private demoStarted = false;
  private currentStep = 0;

  private getProblemTitle(): string {
    const ps = problemStatements.find((p) => p.id === gameState.problemStatement);
    return ps ? ps.title : gameState.problemStatement || 'Smart Campus Pulse';
  }

  public async init(ctx: ActContext): Promise<void> {
    gameState.timeLeftMinutes = 0;
    gameState.liveFailuresTriggered = 0;
    gameState.liveRecoveries = 0;

    this.scene.background = new THREE.Color(0x0b0e18);
    this.scene.fog = new THREE.FogExp2(0x101322, 0.025);

    const env = await assets.loadHDRI('music_hall_01', ctx.renderer);
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.62;

    ctx.setColorGrade({
      saturation: 0.14,
      hue: 0,
      brightness: 0.02,
      contrast: 0.14,
      vignetteDarkness: 0.45,
      vignetteOffset: 0.34,
      bloomIntensity: 0.56,
      bloomThreshold: 0.85,
      chromaticAberration: 0.00045,
      exposure: 1.08,
    });

    const [darkWoodPBR, fabricPBR, wallPBR] = await Promise.all([
      assets.loadPBRSet('dark_wood', 4, 2.5),
      assets.loadPBRSet('fabric_pattern_07', 2, 1.5),
      assets.loadPBRSet('painted_plaster_wall', 4, 2),
    ]);

    this.physics.addFloor(28, 30, 0);
    const stageMat = new THREE.MeshStandardMaterial({ ...darkWoodPBR, roughness: 0.48, metalness: 0.1 });
    const stage = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 8.5), stageMat);
    stage.position.set(0, 0.25, -4.5);
    stage.receiveShadow = true;
    this.scene.add(stage);

    this.physics.addStaticBox(0, 1.8, -8.5, 16, 3.6, 0.5);
    this.physics.addStaticBox(-7.8, 1.8, -4.5, 0.5, 3.6, 8.5);
    this.physics.addStaticBox(7.8, 1.8, -4.5, 0.5, 3.6, 8.5);
    this.physics.addStaticBox(0, 1.8, 0.2, 16, 3.6, 0.5);

    const hallFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 26),
      new THREE.MeshStandardMaterial({ color: 0x161925, roughness: 0.9 })
    );
    hallFloor.rotation.x = -Math.PI / 2;
    hallFloor.position.y = 0.01;
    hallFloor.receiveShadow = true;
    this.scene.add(hallFloor);

    const wallMat = new THREE.MeshStandardMaterial({ ...wallPBR, color: 0x26293d, roughness: 0.9 });
    const stageWall = new THREE.Mesh(new THREE.BoxGeometry(26, 10, 0.5), wallMat);
    stageWall.position.set(0, 5, -9.2);
    this.scene.add(stageWall);

    const curtainMat = new THREE.MeshStandardMaterial({ ...fabricPBR, color: 0x7f1d1d, roughness: 0.92 });
    const cL = new THREE.Mesh(new THREE.BoxGeometry(3.8, 8.5, 0.4), curtainMat);
    cL.position.set(-7.6, 4.25, -7.8);
    const cR = cL.clone();
    cR.position.x = 7.6;
    this.scene.add(cL, cR);

    // Dynamic Projector Screen showing teamName, track, problemStatement & live stats!
    const teamLabel = gameState.teamName || 'TEAM ZEROSLEEP';
    const trackLabel = gameState.track || 'Open Innovation';
    const squadNames = gameState.getTeamCandidates().map((c) => c.name);
    const teamLine = squadNames.length > 0 ? ['Arjun', ...squadNames].join(', ') : 'Arjun, Priya, Karthik, Sam';

    const initialTex = createCodeScreenTexture({
      title: `24 HOURS TO WIN · ${teamLabel.toUpperCase()}`,
      accent: '#38bdf8',
      lines: [
        `TRACK: ${trackLabel}`,
        `PROJECT: ${this.getProblemTitle()}`,
        `TEAM: ${teamLine}`,
        `STABILITY ${Math.round(gameState.codeStability)}% · INNOV ${Math.round(gameState.innovation)}% · PITCH ${Math.round(gameState.presentation)}%`,
        `SHORTCUTS: ${gameState.shortcutsTaken.length} · SCOPE: ${(gameState.scope || 'mvp').toUpperCase()}`,
        'STEP TO PODIUM TO PRESENT!',
      ],
      badge: '3 JUDGES READY',
    });
    this.screenMat = new THREE.MeshStandardMaterial({
      map: initialTex,
      emissive: 0x38bdf8,
      emissiveMap: initialTex,
      emissiveIntensity: 1.0,
      roughness: 0.25,
    });
    const screenFrame = new THREE.Mesh(
      new THREE.BoxGeometry(10.6, 5.4, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.7 })
    );
    screenFrame.position.set(0, 4.4, -8.5);
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(10.1, 4.95), this.screenMat);
    screenMesh.position.set(0, 4.4, -8.32);
    this.scene.add(screenFrame, screenMesh);

    const podium = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 0.7), stageMat);
    podium.position.set(0, 1.07, -2.1);
    podium.castShadow = true;
    this.scene.add(podium);
    this.physics.addStaticBox(0, 1.0, -2.1, 1.2, 1.4, 0.8);

    const judgeDesk = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 1.1), stageMat);
    judgeDesk.position.set(0, 0.45, 2.5);
    judgeDesk.castShadow = true;
    this.scene.add(judgeDesk);

    // Audience rows
    const seatMat = new THREE.MeshStandardMaterial({ ...fabricPBR, color: 0x881337, roughness: 0.9 });
    for (let r = 0; r < 3; r++) {
      const z = 5.4 + r * 2.6;
      const rowBar = new THREE.Mesh(new THREE.BoxGeometry(16, 0.65, 0.7), seatMat);
      rowBar.position.set(0, 0.325 + r * 0.25, z);
      this.scene.add(rowBar);
      for (let c = -5; c <= 5; c += 2) {
        const sp = new StylizedCharacter(c % 4 === 0 ? CHARACTER_PRESETS.student_a : CHARACTER_PRESETS.student_b, 0.92);
        sp.group.position.set(c * 1.15, r * 0.25, z + 0.15);
        sp.group.rotation.y = Math.PI;
        sp.setPose('sit');
        this.scene.add(sp.group);
        this.crowd.push(sp);
      }
    }

    // Characters on stage
    this.player = new StylizedCharacter(CHARACTER_PRESETS.arjun);
    this.scene.add(this.player.group);
    this.physics.createPlayer(-3.2, 0.5, -3.5);
    this.player.setPose('present');

    this.mateA = new StylizedCharacter(CHARACTER_PRESETS.priya);
    this.mateA.group.position.set(-4.2, 0.5, -5.8);
    this.scene.add(this.mateA.group);

    this.mateB = new StylizedCharacter(CHARACTER_PRESETS.karthik);
    this.mateB.group.position.set(-2.5, 0.5, -6.2);
    this.scene.add(this.mateB.group);

    this.mateC = new StylizedCharacter(CHARACTER_PRESETS.sam);
    this.mateC.group.position.set(3.2, 0.5, -5.8);
    this.scene.add(this.mateC.group);

    // 3 Distinct Judges behind the desk
    this.judgeTech = new StylizedCharacter(CHARACTER_PRESETS.karthik);
    this.judgeTech.group.position.set(-2.3, 0, 3.55);
    this.judgeTech.group.rotation.y = Math.PI;
    this.scene.add(this.judgeTech.group);

    this.judgeBiz = new StylizedCharacter({
      name: 'Ms. Shreya Menon',
      skin: 0xc28962,
      hair: 0x18181b,
      shirt: 0x0f766e,
      shirtAccent: 0xfbbf24,
      pants: 0x1e293b,
      shoes: 0x111827,
    });
    this.judgeBiz.group.position.set(0, 0, 3.55);
    this.judgeBiz.group.rotation.y = Math.PI;
    this.scene.add(this.judgeBiz.group);

    this.judgeStrict = new StylizedCharacter(CHARACTER_PRESETS.judge);
    this.judgeStrict.group.position.set(2.3, 0, 3.55);
    this.judgeStrict.group.rotation.y = Math.PI;
    this.scene.add(this.judgeStrict.group);

    // Dramatic stage lighting
    const hemi = new THREE.HemisphereLight(0xa5b8e8, 0x422d24, 1.05);
    this.scene.add(hemi);

    const keySpot = new THREE.SpotLight(0xfff1d6, 95, 28, Math.PI / 4.2, 0.55, 1.3);
    keySpot.position.set(0, 10, 4);
    keySpot.target.position.set(0, 1.2, -3.5);
    keySpot.castShadow = ctx.quality !== 'low';
    keySpot.shadow.mapSize.set(1024, 1024);
    keySpot.shadow.bias = -0.0006;
    keySpot.shadow.normalBias = 0.04;
    this.scene.add(keySpot, keySpot.target);

    const backFill = new THREE.DirectionalLight(0xcbd5e1, 0.9);
    backFill.position.set(0, 6, -9);
    this.scene.add(backFill);

    const rimL = new THREE.PointLight(0x38bdf8, 16, 14);
    rimL.position.set(-6.5, 4.5, -6.5);
    const rimR = new THREE.PointLight(0xf59e0b, 14, 14);
    rimR.position.set(6.5, 4.5, -6.5);
    this.scene.add(rimL, rimR);

    this.particles = new AmbientParticles(100, 0xffe4b5, new THREE.Vector3(16, 6, 14), 0.055, 0.35);
    this.scene.add(this.particles.points);

    this.podiumBeacon = new BeaconMarker(0xf59e0b, 0, 0.5, -3.2);
    this.scene.add(this.podiumBeacon.group);

    this.interactions.register({
      id: 'podium',
      label: 'Step to Podium & Begin Live Demo',
      position: new THREE.Vector3(0, 0.5, -3.2),
      radius: 3.1,
      enabled: true,
      onInteract: () => this.startLiveDemo(ctx),
    });

    ctx.camera.bounds = { minX: -7.2, maxX: 7.2, minZ: -7.8, maxZ: 7.5, maxY: 8 };
    this.mover = new PlayerMover(this.player, this.physics, ctx.camera, 3.8, 5.4);
    ctx.camera.setImmediateFollow(this.player.group.position, Math.PI, 0.25, 5.5);

    audio.setMood('auditorium');
    gameState.triggerNotification('act5_start');

    ctx.camera.setShot(
      {
        position: new THREE.Vector3(5.8, 3.2, 5.4),
        lookAt: new THREE.Vector3(0, 2.2, -5.2),
        fov: 48,
      },
      true
    );
  }

  public onReady(ctx: ActContext): void {
    ctx.setLetterbox(true);
    ctx.openDialogue('act5_intro', () => {
      ctx.setLetterbox(false);
      ctx.camera.setShot(null);
      ctx.showSubtitle('Arjun', 'Walk to the glowing podium and press [E] to pitch before all 3 judges!', 5200);
    });
  }

  private setScreen(title: string, lines: string[], accent: string, badge: string, errorMode = false): void {
    const tex = createCodeScreenTexture({ title, lines, accent, badge, errorMode });
    this.screenMat.map = tex;
    this.screenMat.emissiveMap = tex;
    this.screenMat.emissive.set(errorMode ? 0xf43f5e : accent);
    this.screenMat.needsUpdate = true;
  }

  private setSquadReaction(cheer: boolean): void {
    const pose = cheer ? 'celebrate' : 'idle';
    this.mateA.setPose(pose);
    this.mateB.setPose(pose);
    this.mateC.setPose(pose);
    if (!cheer) {
      this.mateA.group.rotation.x = 0.2;
      this.mateB.group.rotation.x = 0.2;
      this.mateC.group.rotation.x = 0.2;
    } else {
      this.mateA.group.rotation.x = 0;
      this.mateB.group.rotation.x = 0;
      this.mateC.group.rotation.x = 0;
    }
  }

  private startLiveDemo(ctx: ActContext): void {
    this.demoStarted = true;
    this.interactions.setEnabled('podium', false);
    this.physics.teleportPlayer(0, 0.5, -3.1);
    this.player.group.rotation.y = 0;
    this.mover.yaw = 0;
    this.player.setPose('present');

    ctx.setLetterbox(true);
    ctx.setCutsceneDOF(true, 0.026);
    ctx.openDialogue('act5_opening_choice', () => {
      this.runStep(0, ctx);
    });
  }

  private runStep(index: number, ctx: ActContext): void {
    this.currentStep = index;
    if (index >= demoSteps.length) {
      const ending = gameState.computeEnding();
      this.setSquadReaction(ending === 'win' || ending === 'lucky');
      this.setScreen(
        `VERDICT · ${(gameState.teamName || 'TEAM ZEROSLEEP').toUpperCase()}`,
        [
          `PROJECT: ${this.getProblemTitle()}`,
          `STABILITY: ${Math.round(gameState.codeStability)}% · INNOVATION: ${Math.round(gameState.innovation)}%`,
          `PITCH: ${Math.round(gameState.presentation)}% · MORALE: ${Math.round(gameState.morale)}%`,
          `GLITCHES: ${gameState.liveFailuresTriggered} · CLEAN FIXES: ${gameState.readCodeCount}`,
        ],
        ending === 'win' || ending === 'lucky' ? '#34d399' : '#f43f5e',
        ending.toUpperCase()
      );
      ctx.setCutsceneDOF(false);
      ctx.showEnding(ending);
      return;
    }

    const step = demoSteps[index];
    const judgeName = step.judgeName ?? 'Judge Verma';
    const judgeRole = step.judgeRole ?? 'Lead Hackathon Judge';
    const qaNodeId = JUDGE_QA_NODES[index] ?? 'act5_judge_strict';
    const hasShortcut = Boolean(gameState.flags[step.shortcutFlag]);
    const aiPatched = gameState.bugResolution[step.bugKey] === 'ai';
    const triggersGlitch = hasShortcut || aiPatched || gameState.codeStability < 35;

    ctx.camera.setShot({
      position: new THREE.Vector3(index === 0 ? -4.5 : index === 1 ? 0.5 : 4.5, 2.7, 3.6),
      lookAt: new THREE.Vector3(0, 2.4, -5.2),
      fov: 46,
    });

    if (!triggersGlitch) {
      audio.playSuccess();
      this.setSquadReaction(true);
      this.setScreen(
        `${step.title} — LIVE`,
        [
          `TEAM: ${gameState.teamName || 'Team ZeroSleep'} (${gameState.track || 'Open Innovation'})`,
          `✓ ${this.getProblemTitle()} running cleanly`,
          '✓ Authentic API & pinned lockfile · 200 OK',
          `${judgeName} nods approvingly!`,
        ],
        '#34d399',
        'PASSED ✓'
      );
      ctx.openCustomDialogue({
        speaker: judgeName,
        role: judgeRole,
        lines: [step.judgeLine, 'Smooth! Not a single flicker on the console. Let us move to Q&A.'],
        choices: [
          {
            label: `Answer ${judgeName}'s Q&A ▸`,
            tag: 'CLEAN',
            onPick: () => ctx.openDialogue(qaNodeId, () => this.runStep(index + 1, ctx)),
          },
        ],
      });
    } else {
      gameState.liveFailuresTriggered++;
      gameState.notify();
      audio.playError();
      this.setSquadReaction(false);
      ctx.camera.triggerShake(0.32, 0.45);
      this.setScreen(
        `${step.title} — CRASH!`,
        [
          `ERR! ${step.glitchTitle}`,
          hasShortcut ? 'Cause: Earlier shortcut caught on stage' : 'Cause: Hasty AI patch in Build Sprint',
          'Console flooded with red stack traces!',
          'Pick a recovery move FAST!',
        ],
        '#f43f5e',
        'LIVE FAILURE!',
        true
      );
      ctx.openCustomDialogue({
        speaker: judgeName,
        role: `${judgeRole} · Raising Eyebrow`,
        lines: [step.judgeLine, `Hold on—your screen just flashed red! "${step.glitchTitle}" What happened?`],
        choices: step.recoverOptions.map((opt) => ({
          label: opt.label,
          tag: opt.success ? 'RISKY' : 'SHORTCUT',
          onPick: () => {
            gameState.applyEffect(
              {
                stabilityDelta: opt.stabilityDelta,
                moraleDelta: opt.moraleDelta,
                innovationDelta: opt.innovationDelta,
                presentationDelta: opt.presentationDelta,
              },
              {
                speaker: 'Arjun',
                label: opt.label,
                tag: opt.success ? 'RISKY' : 'SHORTCUT',
                costNote: opt.success
                  ? `Recovered live glitch during ${judgeName}'s check.`
                  : `Lost composure during ${judgeName}'s live glitch.`,
              }
            );
            if (opt.success) {
              gameState.liveRecoveries++;
              this.setSquadReaction(true);
              audio.playChoice();
              ctx.showToast('Quick recovery saved the live demo!', 'warn');
            } else {
              audio.playError();
              ctx.showToast('Oof... the auditorium went dead quiet.', 'bad');
            }
            gameState.notify();
            ctx.openDialogue(qaNodeId, () => this.runStep(index + 1, ctx));
          },
        })),
      });
    }
  }

  public update(dt: number, ctx: ActContext): void {
    this.particles.update(dt);
    const allowMove = !this.demoStarted && !gameState.inModal && !gameState.paused;
    const { pos } = this.mover.update(dt, allowMove);

    this.judgeTech.update(dt, 0);
    this.judgeBiz.update(dt, 0);
    this.judgeStrict.update(dt, 0);
    this.mateA.update(dt, 0);
    this.mateB.update(dt, 0);
    this.mateC.update(dt, 0);
    this.crowd.forEach((c) => c.update(dt, 0));
    this.podiumBeacon.update(dt, !this.demoStarted);

    if (allowMove) this.interactions.update(pos);
    void ctx;
  }

  public getSnapshot(): ActSnapshot {
    const p = this.player.group.position;
    return {
      actId: 5,
      objectiveTitle: '10:00 AM · Live Demo & Awards',
      objectiveSteps: demoSteps.map((s, idx) => ({
        label: s.judgeName ? `${s.judgeName} Check` : s.title,
        done: this.demoStarted && idx < this.currentStep,
      })),
      clockDisplay: '10:00 AM',
      playerPos: { x: p.x, z: p.z, yaw: this.mover.yaw },
      mapRadius: 10.5,
      mapZones: [
        { x: 0, z: -4.5, w: 16, d: 8.5, color: 'rgba(245,158,11,0.22)', label: 'STAGE' },
        { x: 0, z: 3.5, w: 8, d: 2, color: 'rgba(148,163,184,0.35)', label: 'JUDGES' },
      ],
      mapMarkers: !this.demoStarted
        ? [{ id: 'podium', x: 0, z: -3.2, color: '#f59e0b', label: 'Podium', kind: 'objective', pulse: true }]
        : [],
    };
  }

  public dispose(): void {
    this.particles.dispose();
    this.podiumBeacon.dispose();
    this.player.dispose();
    this.judgeTech.dispose();
    this.judgeBiz.dispose();
    this.judgeStrict.dispose();
    this.mateA.dispose();
    this.mateB.dispose();
    this.mateC.dispose();
    this.crowd.forEach((c) => c.dispose());
    this.physics.dispose();
    this.interactions.clear();
  }
}

export default Act5Auditorium;
