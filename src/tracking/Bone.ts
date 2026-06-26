/**
 * A bone in the hand skeleton, defined by the two landmark indices it spans.
 *
 * Bones form the graph that both mesh generation (surface built around bones) and skinning
 * (per-bone transforms) operate on. `startIndex` is the parent (closer to the wrist) and
 * `endIndex` is the child (toward the fingertip).
 */
export interface Bone {
  /** Landmark index at the bone's start (parent joint, toward the wrist) */
  startIndex: number;
  /** Landmark index at the bone's end (child joint, toward the fingertip) */
  endIndex: number;
}
