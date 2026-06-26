// Local: Utilities/Services
import { HandMeshGenerator } from './mesh/HandMeshGenerator';
import { HandTracker } from './tracking/HandTracker';
import { OrbitControls } from './controls/OrbitControls';
import { Skinner } from './skinning/Skinner';
import { Webcam } from './camera/Webcam';
import { WebGL2Renderer } from './render/WebGL2Renderer';

// Local: Interfaces/Types
import type { HandFrame } from './tracking/HandFrame';

/** Summary string used when no hands are detected. */
const NO_HANDS_SUMMARY = 'none';

/** World-space spread mapping a hand's normalized image X (0..1) to a scene placement offset. */
const HAND_SPREAD_X = 0.6;

/** World-space spread mapping a hand's normalized image Y (0..1) to a scene placement offset. */
const HAND_SPREAD_Y = 0.45;

/** Interval (ms) between FPS readout updates. */
const FPS_UPDATE_INTERVAL = 500;

/** ID of the FPS readout element declared in index.html. */
const FPS_ELEMENT_ID = 'fps';

/**
 * Application orchestration root. Owns the webcam, hand tracker, and WebGL2 renderer, and runs the
 * per-frame detect → render loop.
 *
 * In Phase 2 the render step still only clears the canvas; detected hands are logged to verify the
 * tracking pipeline. The camera image is never drawn.
 */
export class App {
  private readonly renderer: WebGL2Renderer;
  private readonly webcam: Webcam;
  private readonly tracker: HandTracker;
  private readonly meshGenerator: HandMeshGenerator;
  private readonly skinner: Skinner;
  private readonly controls: OrbitControls;
  private readonly fpsElement: HTMLElement | null;
  private readonly onError: (message: string) => void;
  private lastSummary = '';
  private framesSinceFps = 0;
  private lastFpsTime = 0;

  /**
   * Creates the application graph.
   * @param canvas - The scene canvas to render into
   * @param onError - Callback invoked with a user-facing message on fatal failure
   */
  public constructor(canvas: HTMLCanvasElement, onError: (message: string) => void) {
    this.renderer = new WebGL2Renderer(canvas);
    this.webcam = new Webcam();
    this.tracker = new HandTracker();
    this.meshGenerator = new HandMeshGenerator();
    this.skinner = new Skinner();
    this.controls = new OrbitControls(canvas);
    this.fpsElement = document.getElementById(FPS_ELEMENT_ID);
    this.onError = onError;
  }

  /**
   * Starts the webcam and tracker, then begins the render loop. Failures are reported via the
   * `onError` callback supplied to the constructor.
   * @returns A promise that resolves once startup completes (the loop continues afterward)
   */
  public start = async (): Promise<void> => {
    const meshData = this.meshGenerator.generate();
    this.renderer.uploadMesh(meshData);
    console.info(
      `[mesh] generated ${meshData.vertexCount} vertices, ` +
        `${meshData.indices.length / 3} triangles, ${meshData.boneCount} bones`,
    );

    try {
      await this.webcam.start();
      await this.tracker.init();
    } catch (error) {
      this.onError(error instanceof Error ? error.message : 'Failed to start hand tracking.');
      return;
    }
    window.requestAnimationFrame(this.frame);
  };

  private frame = (timestampMs: number): void => {
    this.renderer.beginFrame(this.controls.getViewMatrix(), this.controls.getEye());

    if (this.webcam.isReady()) {
      const hands = this.tracker.detect(this.webcam.getVideoElement(), timestampMs);
      for (const hand of hands) {
        // Place each hand in the scene from its wrist's image position (world landmarks alone are
        // hand-centered and carry no scene location).
        const wrist = hand.landmarks[0]!;
        const offsetX = (wrist.x - 0.5) * HAND_SPREAD_X;
        const offsetY = (wrist.y - 0.5) * HAND_SPREAD_Y;
        this.renderer.drawHand(this.skinner.computeBoneMatrices(hand), offsetX, offsetY, 0);
      }
      this.logHands(hands);
    }

    this.updateFps(timestampMs);
    window.requestAnimationFrame(this.frame);
  };

  private updateFps = (timestampMs: number): void => {
    if (this.fpsElement === null) {
      return;
    }
    this.framesSinceFps++;
    const elapsed = timestampMs - this.lastFpsTime;
    if (elapsed < FPS_UPDATE_INTERVAL) {
      return;
    }
    const fps = Math.round((this.framesSinceFps * 1000) / elapsed);
    this.fpsElement.textContent = `${fps} FPS`;
    this.framesSinceFps = 0;
    this.lastFpsTime = timestampMs;
  };

  private logHands = (hands: HandFrame[]): void => {
    const summary =
      hands.length === 0
        ? NO_HANDS_SUMMARY
        : hands.map((hand) => `${hand.handedness} (${(hand.score * 100).toFixed(0)}%)`).join(', ');
    // Only log when the detected hand set changes, so raising/lowering a hand is visible instantly.
    if (summary === this.lastSummary) {
      return;
    }
    this.lastSummary = summary;
    console.info(`[tracking] ${hands.length} hand(s): ${summary}`);
  };
}
