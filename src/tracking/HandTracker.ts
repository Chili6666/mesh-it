// Third-party
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { Category, HandLandmarkerResult } from '@mediapipe/tasks-vision';

// Local: Interfaces/Types
import type { HandFrame, Handedness } from './HandFrame';
import type { HandLandmark } from './HandLandmark';

/** Directory (relative to the app base) holding the bundled tasks-vision WASM binaries. */
const WASM_PATH = `${import.meta.env.BASE_URL}models/wasm`;

/** Path (relative to the app base) to the bundled HandLandmarker model. */
const MODEL_PATH = `${import.meta.env.BASE_URL}models/hand_landmarker.task`;

/** Maximum number of hands to detect simultaneously. */
const MAX_HANDS = 2;

/**
 * Wraps MediaPipe's `HandLandmarker`, loading the WASM runtime and model strictly from local,
 * bundled assets (no CDN or external runtime fetch). Produces a normalized {@link HandFrame}
 * per detected hand each video frame.
 */
export class HandTracker {
  private landmarker: HandLandmarker | null = null;

  /**
   * Loads the WASM fileset and creates the `HandLandmarker` in VIDEO mode for up to two hands,
   * with world landmarks enabled and a GPU delegate where available.
   * @returns A promise that resolves once the tracker is ready to detect
   */
  public init = async (): Promise<void> => {
    const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
    this.landmarker = await HandLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: MODEL_PATH,
        delegate: 'GPU',
      },
      numHands: MAX_HANDS,
      runningMode: 'VIDEO',
    });
  };

  /**
   * Detects hands in a single video frame.
   * @param video - The source video element (from the webcam)
   * @param timestampMs - A monotonically increasing timestamp, in milliseconds
   * @returns One {@link HandFrame} per detected hand (length 0..2)
   */
  public detect = (video: HTMLVideoElement, timestampMs: number): HandFrame[] => {
    if (this.landmarker === null) {
      return [];
    }
    // Skip frames before the video has decoded real pixels; detecting on a zero-dimension
    // frame yields silent empty results (and the NORM_RECT/IMAGE_DIMENSIONS warning).
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0) {
      return [];
    }
    const result = this.landmarker.detectForVideo(video, timestampMs);
    return this.toHandFrames(result);
  };

  /**
   * Releases the underlying MediaPipe resources.
   * @returns Nothing
   */
  public close = (): void => {
    this.landmarker?.close();
    this.landmarker = null;
  };

  private toHandFrames = (result: HandLandmarkerResult): HandFrame[] => {
    const frames: HandFrame[] = [];
    for (let i = 0; i < result.worldLandmarks.length; i++) {
      const worldLandmarks = result.worldLandmarks[i];
      const landmarks = result.landmarks[i];
      const handednessCategories = result.handedness[i];
      if (worldLandmarks === undefined || landmarks === undefined) {
        continue;
      }
      frames.push({
        worldLandmarks: worldLandmarks.map(this.toLandmark),
        landmarks: landmarks.map(this.toLandmark),
        handedness: this.toHandedness(handednessCategories?.[0]),
        score: handednessCategories?.[0]?.score ?? 0,
      });
    }
    return frames;
  };

  private toLandmark = (point: { x: number; y: number; z: number }): HandLandmark => ({
    x: point.x,
    y: point.y,
    z: point.z,
  });

  private toHandedness = (category: Category | undefined): Handedness =>
    category?.categoryName === 'Left' ? 'Left' : 'Right';
}
