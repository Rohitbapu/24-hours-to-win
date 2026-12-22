export class InputManager {
  public keys = new Set<string>();
  public mouseDeltaX = 0;
  public mouseDeltaY = 0;
  public wheelDelta = 0;
  public isDraggingLook = false;
  public pointerLocked = false;
  private interactPressed = false;
  private phonePressed = false;
  private pausePressed = false;
  private inventoryPressed = false;
  private jumpPressed = false;
  private bound = false;
  private canvas: HTMLCanvasElement | null = null;
  private cleanupFns: (() => void)[] = [];

  public attach(canvas: HTMLCanvasElement): void {
    if (this.bound) return;
    this.bound = true;
    this.canvas = canvas;

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const code = e.code;
      const wasDown = this.keys.has(code);
      this.keys.add(code);

      if (!wasDown) {
        if (code === 'KeyE' || code === 'Enter') this.interactPressed = true;
        if (code === 'Tab' || code === 'KeyP') {
          e.preventDefault();
          this.phonePressed = true;
        }
        if (code === 'Escape') this.pausePressed = true;
        if (code === 'KeyI') this.inventoryPressed = true;
        if (code === 'Space') this.jumpPressed = true;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0 || e.button === 2) {
        this.isDraggingLook = true;
      }
    };

    const onMouseUp = () => {
      this.isDraggingLook = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (this.pointerLocked || this.isDraggingLook) {
        this.mouseDeltaX += e.movementX;
        this.mouseDeltaY += e.movementY;
      }
    };

    const onWheel = (e: WheelEvent) => {
      this.wheelDelta += e.deltaY;
    };

    const onBlur = () => {
      this.keys.clear();
      this.isDraggingLook = false;
    };

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    };

    const onContextMenu = (e: MouseEvent) => {
      if (e.target === this.canvas) e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    this.cleanupFns = [
      () => window.removeEventListener('keydown', onKeyDown),
      () => window.removeEventListener('keyup', onKeyUp),
      () => window.removeEventListener('mouseup', onMouseUp),
      () => window.removeEventListener('mousemove', onMouseMove),
      () => window.removeEventListener('blur', onBlur),
      () => canvas.removeEventListener('mousedown', onMouseDown),
      () => canvas.removeEventListener('wheel', onWheel),
      () => canvas.removeEventListener('contextmenu', onContextMenu),
      () => document.removeEventListener('pointerlockchange', onPointerLockChange),
    ];
  }

  public getMoveVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  public isSprinting(): boolean {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  public consumeInteract(): boolean {
    const v = this.interactPressed;
    this.interactPressed = false;
    return v;
  }

  public consumePhone(): boolean {
    const v = this.phonePressed;
    this.phonePressed = false;
    return v;
  }

  public consumePause(): boolean {
    const v = this.pausePressed;
    this.pausePressed = false;
    return v;
  }

  public consumeInventory(): boolean {
    const v = this.inventoryPressed;
    this.inventoryPressed = false;
    return v;
  }

  public consumeJump(): boolean {
    const v = this.jumpPressed;
    this.jumpPressed = false;
    return v;
  }

  public consumeLook(): { dx: number; dy: number; wheel: number } {
    const out = { dx: this.mouseDeltaX, dy: this.mouseDeltaY, wheel: this.wheelDelta };
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.wheelDelta = 0;
    return out;
  }

  public dispose(): void {
    for (const fn of this.cleanupFns) fn();
    this.cleanupFns = [];
    this.bound = false;
  }
}

export const input = new InputManager();
