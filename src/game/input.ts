export interface PointerSample {
  x: number;
  y: number;
  down: boolean;
}

export class InputController {
  pitch = 0;
  yaw = 0;
  rocket = false;
  pointer: PointerSample = { x: 0, y: 0, down: false };
  private keys = new Set<string>();
  private dragStart: { x: number; y: number } | null = null;
  private dragging = false;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.bind();
  }

  get isDragging(): boolean {
    return this.dragging;
  }

  dragDelta(): { x: number; y: number } {
    if (!this.dragStart) return { x: 0, y: 0 };
    return { x: this.pointer.x - this.dragStart.x, y: this.pointer.y - this.dragStart.y };
  }

  endDrag(): void {
    this.dragging = false;
    this.dragStart = null;
    this.pointer.down = false;
  }

  setRocketHeld(held: boolean): void {
    this.rocket = held;
  }

  sampleFlight(): { pitch: number; yaw: number; rocket: boolean } {
    let pitch = this.pitch;
    let yaw = this.yaw;
    if (this.keys.has("arrowup") || this.keys.has("w")) pitch += 1;
    if (this.keys.has("arrowdown") || this.keys.has("s")) pitch -= 1;
    if (this.keys.has("arrowleft") || this.keys.has("a")) yaw -= 1;
    if (this.keys.has("arrowright") || this.keys.has("d")) yaw += 1;
    if (this.dragging) {
      const d = this.dragDelta();
      yaw += Math.max(-1, Math.min(1, d.x / 90));
      pitch += Math.max(-1, Math.min(1, -d.y / 90));
    }
    const rocket = this.rocket || this.keys.has(" ") || this.keys.has("shift");
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      yaw: Math.max(-1, Math.min(1, yaw)),
      rocket,
    };
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
  }

  private bind(): void {
    const opts: AddEventListenerOptions = { passive: false };
    this.canvas.addEventListener("pointerdown", this.onPointerDown, opts);
    window.addEventListener("pointermove", this.onPointerMove, opts);
    window.addEventListener("pointerup", this.onPointerUp, opts);
    window.addEventListener("pointercancel", this.onPointerUp, opts);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  private onPointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    this.canvas.setPointerCapture(event.pointerId);
    this.pointer = { x: event.clientX, y: event.clientY, down: true };
    this.dragStart = { x: event.clientX, y: event.clientY };
    this.dragging = true;
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.pointer.down) return;
    event.preventDefault();
    this.pointer = { x: event.clientX, y: event.clientY, down: true };
  };

  private onPointerUp = (event: PointerEvent): void => {
    event.preventDefault();
    this.pointer = { x: event.clientX, y: event.clientY, down: false };
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    this.keys.add(event.key.toLowerCase());
    if ([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key.toLowerCase());
  };
}
