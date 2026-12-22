import * as THREE from 'three';

export interface Interactable {
  id: string;
  label: string;
  position: THREE.Vector3;
  radius: number;
  enabled: boolean;
  onInteract: () => void;
}

export class InteractionSystem {
  public items: Interactable[] = [];
  public active: Interactable | null = null;

  public register(item: Interactable): void {
    this.items.push(item);
  }

  public setEnabled(id: string, enabled: boolean): void {
    const it = this.items.find((i) => i.id === id);
    if (it) it.enabled = enabled;
  }

  public updateLabel(id: string, label: string): void {
    const it = this.items.find((i) => i.id === id);
    if (it) it.label = label;
  }

  public update(playerPos: THREE.Vector3): Interactable | null {
    let best: Interactable | null = null;
    let bestDist = Infinity;
    for (const item of this.items) {
      if (!item.enabled) continue;
      const d = Math.hypot(playerPos.x - item.position.x, playerPos.z - item.position.z);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    this.active = best;
    return best;
  }

  public trigger(): boolean {
    if (!this.active) return false;
    this.active.onInteract();
    return true;
  }

  public clear(): void {
    this.items = [];
    this.active = null;
  }
}
