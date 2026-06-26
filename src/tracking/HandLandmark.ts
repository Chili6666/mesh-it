/**
 * A single hand landmark in 3D space, as produced by MediaPipe HandLandmarker.
 *
 * For normalized image-space landmarks, `x` and `y` are in the range 0..1 and `z` is depth
 * relative to the wrist. For world landmarks, all three components are metric (meters) and
 * centred on the hand's approximate geometric center.
 */
export interface HandLandmark {
  /** Horizontal position — normalized 0..1 (image space) or metric (world space) */
  x: number;
  /** Vertical position — normalized 0..1 (image space) or metric (world space) */
  y: number;
  /** Depth relative to the wrist — normalized (image space) or metric (world space) */
  z: number;
}
