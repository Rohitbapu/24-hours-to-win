import * as THREE from 'three';

export interface CharacterPalette {
  name: string;
  skin: number;
  hair: number;
  shirt: number;
  shirtAccent: number;
  pants: number;
  shoes: number;
  accessory?: 'glasses' | 'headphones' | 'lanyard' | 'cap' | 'blazer';
}

export const CHARACTER_PRESETS: Record<string, CharacterPalette> = {
  arjun: {
    name: 'Arjun',
    skin: 0xc6865c,
    hair: 0x17141a,
    shirt: 0x1e40af, // royal college hoodie
    shirtAccent: 0xf59e0b,
    pants: 0x1e293b,
    shoes: 0xe2e8f0,
    accessory: 'lanyard',
  },
  priya: {
    name: 'Priya',
    skin: 0xd19468,
    hair: 0x1a1414,
    shirt: 0xbe123c, // warm kurta/hoodie
    shirtAccent: 0xfde68a,
    pants: 0x1f2937,
    shoes: 0x94a3b8,
    accessory: 'glasses',
  },
  karthik: {
    name: 'Karthik',
    skin: 0xb97850,
    hair: 0x141214,
    shirt: 0x0f766e, // teal tee
    shirtAccent: 0x38bdf8,
    pants: 0x27272a,
    shoes: 0x475569,
    accessory: 'cap',
  },
  sam: {
    name: 'Sam',
    skin: 0xd49b72,
    hair: 0x241a14,
    shirt: 0x6d28d9, // gamer hoodie
    shirtAccent: 0x22d3ee,
    pants: 0x18181b,
    shoes: 0xf43f5e,
    accessory: 'headphones',
  },
  judge: {
    name: 'Judge Verma',
    skin: 0xb87f5a,
    hair: 0x4b5563,
    shirt: 0x1e293b,
    shirtAccent: 0x94a3b8,
    pants: 0x0f172a,
    shoes: 0x09090b,
    accessory: 'blazer',
  },
  student_a: {
    name: 'Student',
    skin: 0xc28459,
    hair: 0x181515,
    shirt: 0x475569,
    shirtAccent: 0x94a3b8,
    pants: 0x1e293b,
    shoes: 0x334155,
  },
  student_b: {
    name: 'Student',
    skin: 0xd59a6f,
    hair: 0x1f1916,
    shirt: 0x9a3412,
    shirtAccent: 0xfdba74,
    pants: 0x1e293b,
    shoes: 0xe2e8f0,
  },
};

export type CharacterPose = 'idle' | 'walk' | 'run' | 'sit' | 'sleep' | 'celebrate' | 'present' | 'type';

export class StylizedCharacter {
  public group = new THREE.Group();
  public bodyPivot = new THREE.Group();
  public headPivot = new THREE.Group();
  public leftArm = new THREE.Group();
  public rightArm = new THREE.Group();
  public leftLeg = new THREE.Group();
  public rightLeg = new THREE.Group();
  private phase = Math.random() * 6.28;
  private currentPose: CharacterPose = 'idle';

  constructor(palette: CharacterPalette, scale = 1.0) {
    this.group.scale.setScalar(scale);

    const skinMat = new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.62, metalness: 0.02 });
    const hairMat = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.78, metalness: 0.05 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: palette.shirt, roughness: 0.74, metalness: 0.04 });
    const accentMat = new THREE.MeshStandardMaterial({ color: palette.shirtAccent, roughness: 0.55, metalness: 0.12 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.82, metalness: 0.04 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: palette.shoes, roughness: 0.45, metalness: 0.1 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.25 });

    this.bodyPivot.position.y = 0.82;
    this.group.add(this.bodyPivot);

    // Legs
    const legGeo = new THREE.CapsuleGeometry(0.082, 0.42, 6, 12);
    const shoeGeo = new THREE.BoxGeometry(0.14, 0.09, 0.25);

    this.leftLeg.position.set(-0.11, 0.02, 0);
    const lLegMesh = new THREE.Mesh(legGeo, pantsMat);
    lLegMesh.position.y = -0.34;
    lLegMesh.castShadow = true;
    const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
    lShoe.position.set(0, -0.68, 0.04);
    lShoe.castShadow = true;
    this.leftLeg.add(lLegMesh, lShoe);

    this.rightLeg.position.set(0.11, 0.02, 0);
    const rLegMesh = new THREE.Mesh(legGeo, pantsMat);
    rLegMesh.position.y = -0.34;
    rLegMesh.castShadow = true;
    const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rShoe.position.set(0, -0.68, 0.04);
    rShoe.castShadow = true;
    this.rightLeg.add(rLegMesh, rShoe);

    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.34, 8, 16), shirtMat);
    torso.scale.set(1.08, 1.0, 0.72);
    torso.position.y = 0.28;
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.bodyPivot.add(torso);

    // Stripe / hoodie pocket accent neatly seated on front torso
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.12), accentMat);
    stripe.position.set(0, 0.16, 0.09);
    stripe.castShadow = true;
    this.bodyPivot.add(stripe);

    // Backpack for Arjun
    if (palette.accessory === 'lanyard') {
      const lanyard = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 6, 16), accentMat);
      lanyard.position.set(0, 0.45, 0.08);
      lanyard.rotation.x = Math.PI * 0.42;
      this.bodyPivot.add(lanyard);

      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.02), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
      badge.position.set(0, 0.29, 0.165);
      this.bodyPivot.add(badge);

      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.18), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 }));
      pack.position.set(0, 0.31, -0.2);
      pack.castShadow = true;
      this.bodyPivot.add(pack);
    }

    if (palette.accessory === 'blazer') {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.03), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 }));
      tie.position.set(0, 0.34, 0.155);
      this.bodyPivot.add(tie);
    }

    // Arms
    const armGeo = new THREE.CapsuleGeometry(0.064, 0.34, 6, 10);
    const handGeo = new THREE.SphereGeometry(0.062, 10, 10);

    this.leftArm.position.set(-0.27, 0.46, 0);
    const lArmMesh = new THREE.Mesh(armGeo, shirtMat);
    lArmMesh.position.y = -0.2;
    lArmMesh.castShadow = true;
    const lHand = new THREE.Mesh(handGeo, skinMat);
    lHand.position.y = -0.42;
    this.leftArm.add(lArmMesh, lHand);

    this.rightArm.position.set(0.27, 0.46, 0);
    const rArmMesh = new THREE.Mesh(armGeo, shirtMat);
    rArmMesh.position.y = -0.2;
    rArmMesh.castShadow = true;
    const rHand = new THREE.Mesh(handGeo, skinMat);
    rHand.position.y = -0.42;
    this.rightArm.add(rArmMesh, rHand);

    this.bodyPivot.add(this.leftArm, this.rightArm);

    // Head
    this.headPivot.position.set(0, 0.62, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 10), skinMat);
    neck.position.y = -0.02;
    this.headPivot.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 18), skinMat);
    head.position.y = 0.16;
    head.scale.set(0.95, 1.06, 0.96);
    head.castShadow = true;
    this.headPivot.add(head);

    // Hair cap
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.218, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.position.set(0, 0.18, -0.015);
    hair.scale.set(0.98, 1.06, 1.02);
    hair.castShadow = true;
    this.headPivot.add(hair);

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.024, 10, 10);
    const lEye = new THREE.Mesh(eyeGeo, darkMat);
    lEye.position.set(-0.072, 0.175, 0.188);
    const rEye = new THREE.Mesh(eyeGeo, darkMat);
    rEye.position.set(0.072, 0.175, 0.188);
    this.headPivot.add(lEye, rEye);

    // Smile / mouth
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.016, 0.015), new THREE.MeshStandardMaterial({ color: 0x5c2b29, roughness: 0.6 }));
    mouth.position.set(0, 0.095, 0.194);
    this.headPivot.add(mouth);

    // Accessories
    if (palette.accessory === 'glasses' || palette.accessory === 'blazer') {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.25 });
      const lRim = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 16), frameMat);
      lRim.position.set(-0.072, 0.175, 0.205);
      const rRim = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 16), frameMat);
      rRim.position.set(0.072, 0.175, 0.205);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.012), frameMat);
      bridge.position.set(0, 0.175, 0.208);
      this.headPivot.add(lRim, rRim, bridge);
    }
    if (palette.accessory === 'headphones') {
      const hpMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.4 });
      const glowMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.8 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.024, 8, 24, Math.PI), hpMat);
      band.position.set(0, 0.2, 0);
      const lCup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 14), hpMat);
      lCup.rotation.z = Math.PI / 2;
      lCup.position.set(-0.225, 0.15, 0);
      const rCup = lCup.clone();
      rCup.position.x = 0.225;
      const lGlow = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 16), glowMat);
      lGlow.rotation.y = Math.PI / 2;
      lGlow.position.set(-0.258, 0.15, 0);
      const rGlow = lGlow.clone();
      rGlow.position.x = 0.258;
      this.headPivot.add(band, lCup, rCup, lGlow, rGlow);
    }
    if (palette.accessory === 'cap') {
      const capMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 });
      const capCrown = new THREE.Mesh(new THREE.SphereGeometry(0.236, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), capMat);
      capCrown.position.y = 0.215;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.18), capMat);
      brim.position.set(0, 0.255, 0.185);
      brim.rotation.x = 0.08;
      this.headPivot.add(capCrown, brim);
    }

    this.bodyPivot.add(this.headPivot);
  }

  public setPose(pose: CharacterPose): void {
    this.currentPose = pose;
  }

  public update(dt: number, speed = 0): void {
    this.phase += dt * (speed > 4.2 ? 11 : speed > 0.3 ? 7.5 : 2.1);

    // Reset rotations smoothly
    if (this.currentPose === 'sleep') {
      this.bodyPivot.position.y = 0.82;
      this.bodyPivot.rotation.set(0, 0, 0);
      this.leftLeg.rotation.set(0, 0, 0);
      this.rightLeg.rotation.set(0, 0, 0);
      this.leftArm.rotation.set(-0.2, 0, -0.3);
      this.rightArm.rotation.set(-0.2, 0, 0.3);
      this.headPivot.rotation.set(0.15, 0.15, 0.2);
      return;
    }

    if (this.currentPose === 'sit' || this.currentPose === 'type') {
      this.bodyPivot.position.y = 0.56;
      this.leftLeg.rotation.set(-Math.PI / 2, 0, 0);
      this.rightLeg.rotation.set(-Math.PI / 2, 0, 0);
      const tap = this.currentPose === 'type' ? Math.sin(this.phase * 5) * 0.08 : 0;
      this.leftArm.rotation.set(-1.15 + tap, 0.15, 0.1);
      this.rightArm.rotation.set(-1.15 - tap, -0.15, -0.1);
      this.headPivot.rotation.set(0.18 + Math.sin(this.phase) * 0.03, Math.sin(this.phase * 0.5) * 0.08, 0);
      return;
    }

    if (this.currentPose === 'celebrate') {
      this.bodyPivot.position.y = 0.82 + Math.abs(Math.sin(this.phase * 2.2)) * 0.16;
      this.leftArm.rotation.set(-2.7 + Math.sin(this.phase * 2.6) * 0.28, 0, -0.25);
      this.rightArm.rotation.set(-2.7 - Math.sin(this.phase * 2.6) * 0.28, 0, 0.25);
      this.leftLeg.rotation.set(Math.sin(this.phase * 2.2) * 0.15, 0, 0);
      this.rightLeg.rotation.set(-Math.sin(this.phase * 2.2) * 0.15, 0, 0);
      this.headPivot.rotation.set(-0.08, Math.sin(this.phase) * 0.18, 0);
      return;
    }

    if (this.currentPose === 'present') {
      this.bodyPivot.position.y = 0.82 + Math.sin(this.phase) * 0.015;
      this.leftArm.rotation.set(-0.55 + Math.sin(this.phase * 1.2) * 0.25, 0.3, -0.2);
      this.rightArm.rotation.set(-0.8 + Math.cos(this.phase * 1.1) * 0.32, -0.25, 0.15);
      this.leftLeg.rotation.set(0, 0, 0);
      this.rightLeg.rotation.set(0, 0, 0);
      this.headPivot.rotation.set(0, Math.sin(this.phase * 0.65) * 0.22, 0);
      return;
    }

    // Walk / run / idle
    if (speed > 0.25) {
      const amp = speed > 4.2 ? 0.82 : 0.54;
      this.bodyPivot.position.y = 0.82 + Math.abs(Math.sin(this.phase)) * (speed > 4.2 ? 0.075 : 0.035);
      this.bodyPivot.rotation.x = speed > 4.2 ? 0.12 : 0.04;
      this.leftLeg.rotation.x = Math.sin(this.phase) * amp;
      this.rightLeg.rotation.x = -Math.sin(this.phase) * amp;
      this.leftArm.rotation.x = -Math.sin(this.phase) * amp * 0.85;
      this.rightArm.rotation.x = Math.sin(this.phase) * amp * 0.85;
      this.leftArm.rotation.z = -0.06;
      this.rightArm.rotation.z = 0.06;
      this.headPivot.rotation.set(0, 0, Math.sin(this.phase) * 0.03);
    } else {
      this.bodyPivot.position.y = 0.82 + Math.sin(this.phase) * 0.018;
      this.bodyPivot.rotation.x = 0;
      this.leftLeg.rotation.x *= 0.85;
      this.rightLeg.rotation.x *= 0.85;
      this.leftArm.rotation.set(Math.sin(this.phase * 0.8) * 0.04, 0, -0.08);
      this.rightArm.rotation.set(-Math.sin(this.phase * 0.8) * 0.04, 0, 0.08);
      this.headPivot.rotation.set(Math.sin(this.phase * 0.6) * 0.03, Math.sin(this.phase * 0.4) * 0.1, 0);
    }
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}

export class BugCreature {
  public group = new THREE.Group();
  private legs: THREE.Mesh[] = [];
  private core: THREE.Mesh;
  private phase = Math.random() * 10;
  public alive = true;

  constructor(colorHex: number, scale = 1.0, isMini = false) {
    this.group.scale.setScalar(scale * (isMini ? 0.56 : 1.0));
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: colorHex,
      emissiveIntensity: isMini ? 0.9 : 1.15,
      roughness: 0.25,
      metalness: 0.8,
    });
    const shellMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.7,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xff2255,
      emissiveIntensity: 2.2,
    });

    this.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 1), bodyMat);
    this.core.scale.set(1.1, 0.72, 1.3);
    this.core.position.y = 1.05;
    this.core.castShadow = true;
    this.group.add(this.core);

    const carapace = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 18), shellMat);
    carapace.rotation.x = Math.PI / 2;
    carapace.position.y = 1.15;
    this.group.add(carapace);

    const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), eyeMat);
    lEye.position.set(-0.26, 1.12, 0.76);
    const rEye = lEye.clone();
    rEye.position.x = 0.26;
    this.group.add(lEye, rEye);

    for (let side of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.07, 0.08), shellMat);
        leg.position.set(side * 0.72, 0.78, i * 0.36);
        leg.rotation.z = side * -0.55;
        leg.castShadow = true;
        this.legs.push(leg);
        this.group.add(leg);
      }
    }
  }

  public update(dt: number, playerPos?: THREE.Vector3): void {
    if (!this.alive) return;
    this.phase += dt * 4.5;
    this.core.position.y = 1.05 + Math.sin(this.phase) * 0.14;
    this.core.rotation.z = Math.sin(this.phase * 0.7) * 0.08;
    this.legs.forEach((leg, i) => {
      const side = i < 3 ? -1 : 1;
      leg.rotation.z = side * (-0.55 + Math.sin(this.phase * 2.1 + i * 1.4) * 0.22);
    });
    if (playerPos) {
      const angle = Math.atan2(playerPos.x - this.group.position.x, playerPos.z - this.group.position.z);
      this.group.rotation.y = angle;
    }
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
