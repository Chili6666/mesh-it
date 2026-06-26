// Local: Utilities/Services
import { Mat4 } from '../math/Mat4';

/** Default camera distance from the target (matches the Phase 4 fixed camera). */
const DEFAULT_DISTANCE = 0.45;

/** Distance clamp range. */
const MIN_DISTANCE = 0.1;
const MAX_DISTANCE = 3;

/** Orbit sensitivity, in radians per pixel of drag. */
const ORBIT_SPEED = 0.01;

/** Pan sensitivity as a fraction of distance per pixel of drag. */
const PAN_SPEED = 0.0018;

/** Wheel zoom sensitivity (applied as an exponential factor). */
const ZOOM_SPEED = 0.0015;

/** Elevation clamp (radians) to avoid flipping over the poles with a fixed up vector. */
const MAX_ELEVATION = 1.4;

/** Mouse buttons that pan instead of orbit. */
const MIDDLE_BUTTON = 1;
const RIGHT_BUTTON = 2;

/** Number of active pointers that triggers pinch (zoom + pan) handling. */
const PINCH_POINTERS = 2;

/**
 * Orbit / zoom / pan camera controls for both mouse and touch, producing a view matrix and eye
 * position for the renderer.
 *
 * - **Mouse**: left-drag orbits, wheel zooms, right- or middle-drag (or Shift+drag) pans.
 * - **Touch**: one finger orbits, two fingers pinch-zoom and pan.
 * - **Reset**: double-click or the `R` key restores the default view.
 *
 * The scene uses MediaPipe's Y-down world convention, so the up vector is (0, −1, 0); at the
 * default azimuth/elevation the camera reproduces the Phase 4 framing exactly.
 */
export class OrbitControls {
  private readonly canvas: HTMLCanvasElement;
  private readonly target = new Float32Array([0, 0, 0]);
  private readonly up = new Float32Array([0, -1, 0]);
  private readonly eye = new Float32Array([0, 0, DEFAULT_DISTANCE]);
  private readonly view = Mat4.create();
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private distance = DEFAULT_DISTANCE;
  private azimuth = 0;
  private elevation = 0;
  private singleMode: 'orbit' | 'pan' = 'orbit';
  private pinchDistance = 0;
  private pinchMidX = 0;
  private pinchMidY = 0;

  /**
   * Attaches pointer, wheel, and keyboard listeners to the canvas.
   * @param canvas - The canvas the camera is controlled over
   */
  public constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('dblclick', this.reset);
    window.addEventListener('keydown', this.onKeyDown);
  }

  /**
   * Recomputes and returns the current view matrix.
   * @returns A reused column-major view matrix (valid until the next call)
   */
  public getViewMatrix = (): Float32Array => {
    this.updateEye();
    return Mat4.lookAt(this.view, this.eye, this.target, this.up);
  };

  /**
   * Returns the current camera eye position.
   * @returns A reused length-3 eye position (valid until the next call)
   */
  public getEye = (): Float32Array => {
    this.updateEye();
    return this.eye;
  };

  /**
   * Restores the default orbit, distance, and pan target.
   * @returns Nothing
   */
  public reset = (): void => {
    this.distance = DEFAULT_DISTANCE;
    this.azimuth = 0;
    this.elevation = 0;
    this.target[0] = 0;
    this.target[1] = 0;
    this.target[2] = 0;
  };

  /**
   * Removes all listeners attached by the constructor.
   * @returns Nothing
   */
  public dispose = (): void => {
    const canvas = this.canvas;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('pointercancel', this.onPointerUp);
    canvas.removeEventListener('wheel', this.onWheel);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('dblclick', this.reset);
    window.removeEventListener('keydown', this.onKeyDown);
  };

  private onPointerDown = (event: PointerEvent): void => {
    this.canvas.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this.pointers.size === 1) {
      const isPanButton = event.button === RIGHT_BUTTON || event.button === MIDDLE_BUTTON;
      this.singleMode = isPanButton || event.shiftKey ? 'pan' : 'orbit';
    } else if (this.pointers.size === PINCH_POINTERS) {
      this.beginPinch();
    }
  };

  private onPointerMove = (event: PointerEvent): void => {
    const previous = this.pointers.get(event.pointerId);
    if (previous === undefined) {
      return;
    }
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    previous.x = event.clientX;
    previous.y = event.clientY;

    if (this.pointers.size === 1) {
      if (this.singleMode === 'orbit') {
        this.orbit(dx, dy);
      } else {
        this.pan(dx, dy);
      }
    } else if (this.pointers.size === PINCH_POINTERS) {
      this.updatePinch();
    }
  };

  private onPointerUp = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId);
    if (this.canvas.hasPointerCapture(event.pointerId)) {
      this.canvas.releasePointerCapture(event.pointerId);
    }
  };

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.distance = this.clampDistance(this.distance * Math.exp(event.deltaY * ZOOM_SPEED));
  };

  private onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'r' || event.key === 'R') {
      this.reset();
    }
  };

  private orbit = (dx: number, dy: number): void => {
    this.azimuth -= dx * ORBIT_SPEED;
    this.elevation += dy * ORBIT_SPEED;
    this.elevation = Math.max(-MAX_ELEVATION, Math.min(MAX_ELEVATION, this.elevation));
  };

  private pan = (dx: number, dy: number): void => {
    this.updateEye();
    // Camera basis from the current view.
    let fx = this.target[0]! - this.eye[0]!;
    let fy = this.target[1]! - this.eye[1]!;
    let fz = this.target[2]! - this.eye[2]!;
    const fLen = Math.hypot(fx, fy, fz) || 1;
    fx /= fLen;
    fy /= fLen;
    fz /= fLen;

    // right = forward × up
    let rx = fy * this.up[2]! - fz * this.up[1]!;
    let ry = fz * this.up[0]! - fx * this.up[2]!;
    let rz = fx * this.up[1]! - fy * this.up[0]!;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    rx /= rLen;
    ry /= rLen;
    rz /= rLen;

    // camUp = right × forward
    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;

    const scale = this.distance * PAN_SPEED;
    // Drag moves the target opposite to the cursor so the scene follows the pointer.
    this.target[0] = this.target[0]! + (-dx * rx + dy * ux) * scale;
    this.target[1] = this.target[1]! + (-dx * ry + dy * uy) * scale;
    this.target[2] = this.target[2]! + (-dx * rz + dy * uz) * scale;
  };

  private beginPinch = (): void => {
    const points = [...this.pointers.values()];
    const a = points[0]!;
    const b = points[1]!;
    this.pinchDistance = Math.hypot(b.x - a.x, b.y - a.y);
    this.pinchMidX = (a.x + b.x) / 2;
    this.pinchMidY = (a.y + b.y) / 2;
  };

  private updatePinch = (): void => {
    const points = [...this.pointers.values()];
    const a = points[0]!;
    const b = points[1]!;
    const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;

    if (this.pinchDistance > 0) {
      this.distance = this.clampDistance((this.distance * this.pinchDistance) / dist);
    }
    this.pan(midX - this.pinchMidX, midY - this.pinchMidY);

    this.pinchDistance = dist;
    this.pinchMidX = midX;
    this.pinchMidY = midY;
  };

  private updateEye = (): void => {
    const ce = Math.cos(this.elevation);
    const se = Math.sin(this.elevation);
    const ca = Math.cos(this.azimuth);
    const sa = Math.sin(this.azimuth);
    this.eye[0] = this.target[0]! + this.distance * ce * sa;
    this.eye[1] = this.target[1]! - this.distance * se;
    this.eye[2] = this.target[2]! + this.distance * ce * ca;
  };

  private clampDistance = (value: number): number =>
    Math.max(MIN_DISTANCE, Math.min(MAX_DISTANCE, value));
}
