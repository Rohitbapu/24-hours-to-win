import * as THREE from 'three';
import { clamp, damp } from '../utils/math';

export interface CameraShot {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov?: number;
}

export class CinematicCamera {
  public yaw = 0;
  public pitch = 0.28;
  public distance = 5.6;
  public minDistance = 3.0;
  public maxDistance = 9.0;
  public targetOffsetY = 1.45;
  public bounds: { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number } | null = null;

  private currentPos = new THREE.Vector3(0, 3, 6);
  private currentLook = new THREE.Vector3(0, 1.3, 0);
  private activeShot: CameraShot | null = null;
  private shakeTime = 0;
  private shakeIntensity = 0;

  constructor(private camera: THREE.PerspectiveCamera) {}

  public setImmediateFollow(target: THREE.Vector3, yaw: number, pitch = 0.26, distance = 5.4): void {
    this.yaw = yaw;
    this.pitch = pitch;
    this.distance = distance;
    const ideal = this.computeFollowPos(target);
    this.currentPos.copy(ideal);
    this.currentLook.set(target.x, target.y + this.targetOffsetY, target.z);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  public setShot(shot: CameraShot | null, snap = false): void {
    this.activeShot = shot;
    if (shot && snap) {
      this.currentPos.copy(shot.position);
      this.currentLook.copy(shot.lookAt);
      this.camera.position.copy(shot.position);
      this.camera.lookAt(shot.lookAt);
      if (shot.fov) {
        this.camera.fov = shot.fov;
        this.camera.updateProjectionMatrix();
      }
    }
  }

  public triggerShake(intensity: number, duration = 0.35): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  public applyLookDelta(dx: number, dy: number, wheel: number, sensitivity = 1.0): void {
    if (this.activeShot) return;
    this.yaw -= dx * 0.0042 * sensitivity;
    this.pitch = clamp(this.pitch + dy * 0.0034 * sensitivity, 0.08, 1.05);
    if (wheel !== 0) {
      this.distance = clamp(this.distance + wheel * 0.004, this.minDistance, this.maxDistance);
    }
  }

  public getForwardXZ(): THREE.Vector3 {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
  }

  public getRightXZ(): THREE.Vector3 {
    return new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
  }

  private computeFollowPos(target: THREE.Vector3): THREE.Vector3 {
    const horiz = Math.cos(this.pitch) * this.distance;
    const vert = Math.sin(this.pitch) * this.distance;
    const pos = new THREE.Vector3(
      target.x + Math.sin(this.yaw) * horiz,
      target.y + this.targetOffsetY + vert,
      target.z + Math.cos(this.yaw) * horiz
    );
    if (this.bounds) {
      pos.x = clamp(pos.x, this.bounds.minX, this.bounds.maxX);
      pos.z = clamp(pos.z, this.bounds.minZ, this.bounds.maxZ);
      pos.y = clamp(pos.y, 0.7, this.bounds.maxY);
    }
    return pos;
  }

  public update(dt: number, target: THREE.Vector3): void {
    let desiredPos: THREE.Vector3;
    let desiredLook: THREE.Vector3;
    let desiredFov = 54;

    if (this.activeShot) {
      desiredPos = this.activeShot.position;
      desiredLook = this.activeShot.lookAt;
      desiredFov = this.activeShot.fov ?? 44;
    } else {
      desiredPos = this.computeFollowPos(target);
      desiredLook = new THREE.Vector3(target.x, target.y + this.targetOffsetY, target.z);
    }

    const rate = this.activeShot ? 4.5 : 8.5;
    this.currentPos.x = damp(this.currentPos.x, desiredPos.x, rate, dt);
    this.currentPos.y = damp(this.currentPos.y, desiredPos.y, rate, dt);
    this.currentPos.z = damp(this.currentPos.z, desiredPos.z, rate, dt);

    this.currentLook.x = damp(this.currentLook.x, desiredLook.x, rate + 1.5, dt);
    this.currentLook.y = damp(this.currentLook.y, desiredLook.y, rate + 1.5, dt);
    this.currentLook.z = damp(this.currentLook.z, desiredLook.z, rate + 1.5, dt);

    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, desiredFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    let ox = 0;
    let oy = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeTime > 0 ? this.shakeIntensity : 0;
      ox = (Math.random() - 0.5) * 2 * decay;
      oy = (Math.random() - 0.5) * 2 * decay;
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    this.camera.position.set(this.currentPos.x + ox, this.currentPos.y + oy, this.currentPos.z);
    this.camera.lookAt(this.currentLook);
  }
}
