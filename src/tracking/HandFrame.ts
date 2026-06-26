// Local: Interfaces/Types
import type { HandLandmark } from './HandLandmark';

/**
 * The classified handedness of a detected hand.
 */
export type Handedness = 'Left' | 'Right';

/**
 * One detected hand for a single video frame.
 */
export interface HandFrame {
  /** The 21 metric world-space landmarks for this hand, in MediaPipe index order */
  worldLandmarks: HandLandmark[];
  /** The 21 normalized image-space landmarks (0..1) for this hand, in MediaPipe index order */
  landmarks: HandLandmark[];
  /** Which hand this is, from MediaPipe's handedness classification */
  handedness: Handedness;
  /** Handedness classification confidence in the range 0..1 */
  score: number;
}
