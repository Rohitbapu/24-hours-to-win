import * as THREE from 'three';

export class AmbientParticles {
  public points: THREE.Points;
  private velocities: Float32Array;
  private bounds: THREE.Vector3;

  constructor(count: number, color: number, bounds: THREE.Vector3, size = 0.055, opacity = 0.65) {
    this.bounds = bounds;
    const positions = new Float32Array(count * 3);
    this.velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * bounds.x;
      positions[i * 3 + 1] = Math.random() * bounds.y + 0.3;
      positions[i * 3 + 2] = (Math.random() - 0.5) * bounds.z;
      this.velocities[i * 3] = (Math.random() - 0.5) * 0.14;
      this.velocities[i * 3 + 1] = (Math.random() * 0.12) + 0.03;
      this.velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.14;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color,
      size,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, mat);
  }

  public update(dt: number): void {
    const pos = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) + this.velocities[i * 3] * dt;
      let y = pos.getY(i) + this.velocities[i * 3 + 1] * dt;
      let z = pos.getZ(i) + this.velocities[i * 3 + 2] * dt;
      if (y > this.bounds.y + 0.4) y = 0.25;
      if (x > this.bounds.x * 0.5) x = -this.bounds.x * 0.5;
      if (x < -this.bounds.x * 0.5) x = this.bounds.x * 0.5;
      if (z > this.bounds.z * 0.5) z = -this.bounds.z * 0.5;
      if (z < -this.bounds.z * 0.5) z = this.bounds.z * 0.5;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
  }

  public dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

export class BeaconMarker {
  public group: THREE.Group;
  private ring: THREE.Mesh;
  private diamond: THREE.Mesh;
  private time = Math.random() * 10;

  constructor(color: number, x: number, y: number, z: number) {
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);

    const ringGeo = new THREE.RingGeometry(0.42, 0.56, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ring = new THREE.Mesh(ringGeo, ringMat);
    this.ring.position.y = 0.04;
    this.group.add(this.ring);

    const dGeo = new THREE.OctahedronGeometry(0.18, 0);
    const dMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.9,
      roughness: 0.2,
      metalness: 0.4,
    });
    this.diamond = new THREE.Mesh(dGeo, dMat);
    this.diamond.position.y = 1.95;
    this.group.add(this.diamond);
  }

  public update(dt: number, visible = true): void {
    this.group.visible = visible;
    if (!visible) return;
    this.time += dt;
    const pulse = 1 + Math.sin(this.time * 3.8) * 0.14;
    this.ring.scale.set(pulse, pulse, 1);
    (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.48 + Math.sin(this.time * 3.8) * 0.25;
    this.diamond.rotation.y += dt * 2.1;
    this.diamond.position.y = 1.95 + Math.sin(this.time * 3.2) * 0.14;
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });
  }
}
