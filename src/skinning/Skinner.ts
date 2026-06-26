// Local: Utilities/Services
import { HandTopology } from '../tracking/HandTopology';
import { Quat } from '../math/Quat';
import { RestPose } from '../mesh/RestPose';

// Local: Interfaces/Types
import type { HandFrame } from '../tracking/HandFrame';

/** Number of floats in a 4x4 matrix. */
const MATRIX_FLOATS = 16;

/** Minimum bone length (rest or current) treated as non-degenerate. */
const MIN_BONE_LENGTH = 1e-5;

/**
 * Computes per-frame bone matrices that deform the bind-pose mesh to follow tracked hand motion.
 *
 * Skinning is position-driven and non-hierarchical: each bone's transform is derived directly from
 * its two world-space landmark endpoints. For a bone with bind endpoints (s0, e0) and current
 * endpoints (s1, e1), the matrix is
 *
 *   M = T(s1) · (s · R) · T(−s0)
 *
 * where `R` rotates the bind direction onto the current direction and `s = |e1−s1| / |e0−s0|` is
 * the uniform length scale. Adjacent bones share a joint landmark, so their matrices agree there
 * and linear blend skinning bends joints without gaps.
 */
export class Skinner {
  private readonly bindStart: Float32Array[];
  private readonly bindDirection: Float32Array[];
  private readonly bindLength: number[];
  private readonly matrices: Float32Array;
  private readonly rotation: Float32Array;
  private readonly currentDir: Float32Array;

  /**
   * Precomputes per-bone bind-pose data from the rest pose and bone graph.
   */
  public constructor() {
    const bones = HandTopology.bones;
    this.bindStart = [];
    this.bindDirection = [];
    this.bindLength = [];
    this.matrices = new Float32Array(bones.length * MATRIX_FLOATS);
    this.rotation = Quat.create();
    this.currentDir = new Float32Array(3);

    for (const bone of bones) {
      const start = RestPose.landmarks[bone.startIndex]!;
      const end = RestPose.landmarks[bone.endIndex]!;
      const dx = end[0]! - start[0]!;
      const dy = end[1]! - start[1]!;
      const dz = end[2]! - start[2]!;
      const length = Math.hypot(dx, dy, dz) || MIN_BONE_LENGTH;
      this.bindStart.push(new Float32Array([start[0]!, start[1]!, start[2]!]));
      this.bindDirection.push(new Float32Array([dx / length, dy / length, dz / length]));
      this.bindLength.push(length);
    }
  }

  /**
   * Computes the bone matrices for one detected hand.
   * @param hand - The detected hand whose world landmarks drive the skeleton
   * @returns A reused `Float32Array` of `boneCount × 16` column-major matrices (valid until the
   *   next call)
   */
  public computeBoneMatrices = (hand: HandFrame): Float32Array => {
    const bones = HandTopology.bones;
    for (let b = 0; b < bones.length; b++) {
      const bone = bones[b]!;
      const start = hand.worldLandmarks[bone.startIndex]!;
      const end = hand.worldLandmarks[bone.endIndex]!;

      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const dz = end.z - start.z;
      const currentLength = Math.hypot(dx, dy, dz) || MIN_BONE_LENGTH;
      this.currentDir[0] = dx / currentLength;
      this.currentDir[1] = dy / currentLength;
      this.currentDir[2] = dz / currentLength;

      const scale = currentLength / this.bindLength[b]!;
      const q = Quat.rotationTo(this.rotation, this.bindDirection[b]!, this.currentDir);
      this.writeMatrix(b, q, scale, start.x, start.y, start.z);
    }
    return this.matrices;
  };

  private writeMatrix = (
    boneIndex: number,
    q: Float32Array,
    scale: number,
    sx: number,
    sy: number,
    sz: number,
  ): void => {
    const x = q[0]!;
    const y = q[1]!;
    const z = q[2]!;
    const w = q[3]!;
    const x2 = x + x;
    const y2 = y + y;
    const z2 = z + z;
    const xx = x * x2;
    const yy = y * y2;
    const zz = z * z2;
    const xy = x * y2;
    const xz = x * z2;
    const yz = y * z2;
    const wx = w * x2;
    const wy = w * y2;
    const wz = w * z2;

    // Rotation matrix rows (R), scaled uniformly by `scale` to form R'.
    const r00 = scale * (1 - (yy + zz));
    const r01 = scale * (xy - wz);
    const r02 = scale * (xz + wy);
    const r10 = scale * (xy + wz);
    const r11 = scale * (1 - (xx + zz));
    const r12 = scale * (yz - wx);
    const r20 = scale * (xz - wy);
    const r21 = scale * (yz + wx);
    const r22 = scale * (1 - (xx + yy));

    // Translation t = currentStart − R' · bindStart.
    const bind = this.bindStart[boneIndex]!;
    const bx = bind[0]!;
    const by = bind[1]!;
    const bz = bind[2]!;
    const tx = sx - (r00 * bx + r01 * by + r02 * bz);
    const ty = sy - (r10 * bx + r11 * by + r12 * bz);
    const tz = sz - (r20 * bx + r21 * by + r22 * bz);

    // Column-major 4x4 (column c, row r at offset c*4 + r).
    const o = boneIndex * MATRIX_FLOATS;
    this.matrices[o] = r00;
    this.matrices[o + 1] = r10;
    this.matrices[o + 2] = r20;
    this.matrices[o + 3] = 0;
    this.matrices[o + 4] = r01;
    this.matrices[o + 5] = r11;
    this.matrices[o + 6] = r21;
    this.matrices[o + 7] = 0;
    this.matrices[o + 8] = r02;
    this.matrices[o + 9] = r12;
    this.matrices[o + 10] = r22;
    this.matrices[o + 11] = 0;
    this.matrices[o + 12] = tx;
    this.matrices[o + 13] = ty;
    this.matrices[o + 14] = tz;
    this.matrices[o + 15] = 1;
  };
}
