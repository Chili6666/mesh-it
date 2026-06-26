/** Raw rest landmark positions in MediaPipe index order. */
const REST_LANDMARK_DATA: readonly (readonly [number, number, number])[] = [
  [0.0, 0.0, 0.0], // 0  WRIST
  [-0.12, 0.05, 0.02], // 1  THUMB_CMC
  [-0.22, 0.14, 0.03], // 2  THUMB_MCP
  [-0.3, 0.22, 0.03], // 3  THUMB_IP
  [-0.36, 0.3, 0.03], // 4  THUMB_TIP
  [-0.08, 0.34, 0.0], // 5  INDEX_MCP
  [-0.09, 0.5, 0.0], // 6  INDEX_PIP
  [-0.1, 0.61, 0.0], // 7  INDEX_DIP
  [-0.1, 0.7, 0.0], // 8  INDEX_TIP
  [0.0, 0.36, 0.0], // 9  MIDDLE_MCP
  [0.0, 0.54, 0.0], // 10 MIDDLE_PIP
  [0.0, 0.66, 0.0], // 11 MIDDLE_DIP
  [0.0, 0.76, 0.0], // 12 MIDDLE_TIP
  [0.08, 0.34, 0.0], // 13 RING_MCP
  [0.09, 0.51, 0.0], // 14 RING_PIP
  [0.1, 0.62, 0.0], // 15 RING_DIP
  [0.1, 0.71, 0.0], // 16 RING_TIP
  [0.16, 0.31, 0.0], // 17 PINKY_MCP
  [0.18, 0.44, 0.0], // 18 PINKY_PIP
  [0.19, 0.53, 0.0], // 19 PINKY_DIP
  [0.19, 0.6, 0.0], // 20 PINKY_TIP
];

/** Per-landmark capsule radius in MediaPipe index order. */
const REST_RADIUS_DATA: readonly number[] = [
  0.1, // 0  WRIST (thick palm base)
  0.06, // 1  THUMB_CMC
  0.05, // 2  THUMB_MCP
  0.042, // 3  THUMB_IP
  0.03, // 4  THUMB_TIP
  0.05, // 5  INDEX_MCP
  0.042, // 6  INDEX_PIP
  0.036, // 7  INDEX_DIP
  0.028, // 8  INDEX_TIP
  0.052, // 9  MIDDLE_MCP
  0.044, // 10 MIDDLE_PIP
  0.037, // 11 MIDDLE_DIP
  0.028, // 12 MIDDLE_TIP
  0.05, // 13 RING_MCP
  0.042, // 14 RING_PIP
  0.035, // 15 RING_DIP
  0.027, // 16 RING_TIP
  0.045, // 17 PINKY_MCP
  0.036, // 18 PINKY_PIP
  0.03, // 19 PINKY_DIP
  0.024, // 20 PINKY_TIP
];

/**
 * Canonical rest ("bind") configuration of the 21 hand landmarks, used to procedurally build the
 * mesh and as the reference pose for skinning.
 *
 * Layout: a flat, open right hand in a right-handed coordinate space — wrist at the origin,
 * fingers extending along +Y, palm in the XY plane (facing −Z). Units are normalized so the
 * wrist-to-middle-fingertip span is roughly 0.76. Indices follow the MediaPipe landmark order.
 */
export const RestPose = {
  /** The 21 rest landmark positions, one length-3 `Float32Array` (x, y, z) per landmark. */
  landmarks: REST_LANDMARK_DATA.map((p) => new Float32Array([p[0], p[1], p[2]])),
  /** Per-landmark mesh radius (capsule thickness) at each joint, length 21. */
  radii: REST_RADIUS_DATA.slice(),
} as const;
