import * as THREE from 'three';
import { StylizedCharacter } from '../characters/characterRig';
import { gameState } from '../core/state';
import type { CinematicCamera } from '../engine/camera';
import { input } from '../engine/input';
import type { PhysicsWorld } from '../engine/physics';
import { audio } from '../systems/audio';
import { clamp, dampAngle } from '../utils/math';

export class PlayerMover {
  private stepTimer = 0;
  public yaw = 0;

  constructor(
    public character: StylizedCharacter,
    private physics: PhysicsWorld,
    private camera: CinematicCamera,
    private walkSpeed = 3.9,
    private runSpeed = 6.6
  ) {}

  public update(dt: number, allowMove: boolean): { pos: THREE.Vector3; speed: number } {
    const look = input.consumeLook();
    if (allowMove) {
      this.camera.applyLookDelta(look.dx, look.dy, look.wheel, gameState.settings.cameraSensitivity);
    }

    let speed = 0;
    if (allowMove) {
      const mv = input.getMoveVector();
      const wantsRun = input.isSprinting() && (mv.x !== 0 || mv.y !== 0) && gameState.stamina > 8;
      const moveSpeed = wantsRun ? this.runSpeed : this.walkSpeed;

      if (mv.x !== 0 || mv.y !== 0) {
        const fwd = this.camera.getForwardXZ();
        const right = this.camera.getRightXZ();
        const dir = new THREE.Vector3()
          .addScaledVector(fwd, mv.y)
          .addScaledVector(right, mv.x)
          .normalize();

        this.physics.movePlayer(dir.x * moveSpeed * dt, dir.z * moveSpeed * dt, dt);
        const targetYaw = Math.atan2(dir.x, dir.z);
        this.yaw = dampAngle(this.yaw, targetYaw, 11, dt);
        speed = moveSpeed;

        if (wantsRun) {
          gameState.stamina = clamp(gameState.stamina - 16 * dt, 0, 100);
          gameState.notify();
        } else {
          gameState.stamina = clamp(gameState.stamina + 9 * dt, 0, 100);
        }

        this.stepTimer -= dt;
        if (this.stepTimer <= 0) {
          audio.playStep();
          this.stepTimer = wantsRun ? 0.28 : 0.44;
        }
      } else {
        this.physics.movePlayer(0, 0, dt);
        gameState.stamina = clamp(gameState.stamina + 14 * dt, 0, 100);
      }
    }

    const feet = this.physics.getPlayerFeetPos();
    this.character.group.position.set(feet.x, feet.y, feet.z);
    this.character.group.rotation.y = this.yaw;
    this.character.update(dt, speed);

    const pos = this.character.group.position;
    this.camera.update(dt, pos);
    return { pos, speed };
  }
}
