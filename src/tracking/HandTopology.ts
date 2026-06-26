// Local: Interfaces/Types
import type { Bone } from './Bone';

/** Number of landmarks MediaPipe HandLandmarker reports per hand. */
const LANDMARK_COUNT = 21;

/**
 * Named MediaPipe hand-landmark indices, for readable references elsewhere.
 * See the MediaPipe Hands landmark model for the canonical index layout.
 */
const LANDMARKS = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_DIP: 7,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_DIP: 11,
  MIDDLE_TIP: 12,
  RING_MCP: 13,
  RING_PIP: 14,
  RING_DIP: 15,
  RING_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_DIP: 19,
  PINKY_TIP: 20,
} as const;

/**
 * The hand skeleton as a bone graph: each finger is a chain rooted at the wrist, giving 20 bones.
 * Both mesh generation and skinning consume this ordering, so it is the single source of truth
 * for skeleton layout.
 */
const BONES: readonly Bone[] = [
  // Thumb
  { startIndex: LANDMARKS.WRIST, endIndex: LANDMARKS.THUMB_CMC },
  { startIndex: LANDMARKS.THUMB_CMC, endIndex: LANDMARKS.THUMB_MCP },
  { startIndex: LANDMARKS.THUMB_MCP, endIndex: LANDMARKS.THUMB_IP },
  { startIndex: LANDMARKS.THUMB_IP, endIndex: LANDMARKS.THUMB_TIP },
  // Index finger
  { startIndex: LANDMARKS.WRIST, endIndex: LANDMARKS.INDEX_MCP },
  { startIndex: LANDMARKS.INDEX_MCP, endIndex: LANDMARKS.INDEX_PIP },
  { startIndex: LANDMARKS.INDEX_PIP, endIndex: LANDMARKS.INDEX_DIP },
  { startIndex: LANDMARKS.INDEX_DIP, endIndex: LANDMARKS.INDEX_TIP },
  // Middle finger
  { startIndex: LANDMARKS.WRIST, endIndex: LANDMARKS.MIDDLE_MCP },
  { startIndex: LANDMARKS.MIDDLE_MCP, endIndex: LANDMARKS.MIDDLE_PIP },
  { startIndex: LANDMARKS.MIDDLE_PIP, endIndex: LANDMARKS.MIDDLE_DIP },
  { startIndex: LANDMARKS.MIDDLE_DIP, endIndex: LANDMARKS.MIDDLE_TIP },
  // Ring finger
  { startIndex: LANDMARKS.WRIST, endIndex: LANDMARKS.RING_MCP },
  { startIndex: LANDMARKS.RING_MCP, endIndex: LANDMARKS.RING_PIP },
  { startIndex: LANDMARKS.RING_PIP, endIndex: LANDMARKS.RING_DIP },
  { startIndex: LANDMARKS.RING_DIP, endIndex: LANDMARKS.RING_TIP },
  // Pinky
  { startIndex: LANDMARKS.WRIST, endIndex: LANDMARKS.PINKY_MCP },
  { startIndex: LANDMARKS.PINKY_MCP, endIndex: LANDMARKS.PINKY_PIP },
  { startIndex: LANDMARKS.PINKY_PIP, endIndex: LANDMARKS.PINKY_DIP },
  { startIndex: LANDMARKS.PINKY_DIP, endIndex: LANDMARKS.PINKY_TIP },
];

/**
 * Static description of the hand skeleton: landmark count, named indices, and the bone graph
 * shared by mesh generation and skinning.
 */
export const HandTopology = {
  /** Number of landmarks per hand (21). */
  landmarkCount: LANDMARK_COUNT,
  /** Named landmark indices keyed by anatomical joint. */
  landmarks: LANDMARKS,
  /** The bone graph: 20 bones, each finger rooted at the wrist. */
  bones: BONES,
} as const;
