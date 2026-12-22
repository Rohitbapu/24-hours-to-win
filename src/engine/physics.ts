import RAPIER from '@dimforge/rapier3d-compat';

let rapierReady: Promise<void> | null = null;

export function ensureRapier(): Promise<void> {
  if (!rapierReady) {
    rapierReady = RAPIER.init();
  }
  return rapierReady;
}

export class PhysicsWorld {
  public world: RAPIER.World;
  private controller: RAPIER.KinematicCharacterController;
  private playerBody: RAPIER.RigidBody | null = null;
  private playerCollider: RAPIER.Collider | null = null;
  private playerPos = { x: 0, y: 0.9, z: 0 };
  private disposed = false;

  constructor(gravityY = -18) {
    this.world = new RAPIER.World({ x: 0, y: gravityY, z: 0 });
    this.controller = this.world.createCharacterController(0.05);
    this.controller.enableAutostep(0.45, 0.2, true);
    this.controller.setSlideEnabled(true);
    this.controller.enableSnapToGround(0.35);
    this.controller.setMaxSlopeClimbAngle((45 * Math.PI) / 180);
  }

  public addStaticBox(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): RAPIER.Collider {
    const desc = RAPIER.RigidBodyDesc.fixed().setTranslation(cx, cy, cz);
    const body = this.world.createRigidBody(desc);
    const col = RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setFriction(0.6);
    return this.world.createCollider(col, body);
  }

  public addFloor(width: number, depth: number, y = 0): void {
    this.addStaticBox(0, y - 0.5, 0, width, 1, depth);
  }

  public createPlayer(x: number, y: number, z: number, radius = 0.36, halfHeight = 0.45): void {
    this.playerPos = { x, y: y + halfHeight + radius, z };
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z
    );
    this.playerBody = this.world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.capsule(halfHeight, radius);
    this.playerCollider = this.world.createCollider(colDesc, this.playerBody);
  }

  public movePlayer(dx: number, dz: number, dt: number): { x: number; y: number; z: number } {
    if (!this.playerBody || !this.playerCollider || this.disposed) return this.playerPos;
    const desired = { x: dx, y: -9.8 * dt, z: dz };
    this.controller.computeColliderMovement(this.playerCollider, desired);
    const corrected = this.controller.computedMovement();
    const cur = this.playerBody.translation();
    const nx = cur.x + corrected.x;
    const ny = Math.max(0.81, cur.y + corrected.y);
    const nz = cur.z + corrected.z;
    this.playerBody.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    this.world.step();
    const final = this.playerBody.translation();
    this.playerPos = { x: final.x, y: final.y, z: final.z };
    return this.playerPos;
  }

  public teleportPlayer(x: number, y: number, z: number): void {
    if (!this.playerBody) return;
    this.playerPos = { x, y: y + 0.81, z };
    this.playerBody.setTranslation(this.playerPos, true);
  }

  public getPlayerFeetPos(): { x: number; y: number; z: number } {
    return { x: this.playerPos.x, y: Math.max(0, this.playerPos.y - 0.81), z: this.playerPos.z };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.world.free();
  }
}
