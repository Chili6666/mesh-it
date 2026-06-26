/**
 * Self-contained quaternion operations backed by `Float32Array` in `[x, y, z, w]` order.
 *
 * Operations that produce a quaternion accept an `out` argument so callers can reuse arrays and
 * avoid per-frame allocations.
 */
export const Quat = {
  /**
   * Creates a new identity quaternion `[0, 0, 0, 1]`.
   * @returns A new `Float32Array` of length 4
   */
  create: (): Float32Array => new Float32Array([0, 0, 0, 1]),

  /**
   * Resets `out` to the identity quaternion.
   * @param out - Quaternion to mutate
   * @returns `out`
   */
  identity: (out: Float32Array): Float32Array => {
    out[0] = 0;
    out[1] = 0;
    out[2] = 0;
    out[3] = 1;
    return out;
  },

  /**
   * Builds a quaternion representing a rotation of `radians` about the given axis.
   * @param out - Destination quaternion
   * @param axis - Rotation axis (length-3 array; need not be normalized)
   * @param radians - Rotation angle in radians
   * @returns `out`
   */
  fromAxisAngle: (out: Float32Array, axis: Float32Array, radians: number): Float32Array => {
    const half = radians / 2;
    const s = Math.sin(half);
    const len = Math.hypot(axis[0]!, axis[1]!, axis[2]!) || 1;
    const inv = s / len;
    out[0] = axis[0]! * inv;
    out[1] = axis[1]! * inv;
    out[2] = axis[2]! * inv;
    out[3] = Math.cos(half);
    return out;
  },

  /**
   * Multiplies `a × b`, composing rotation `b` followed by rotation `a`.
   * @param out - Destination quaternion (may alias `a` or `b`)
   * @param a - Left-hand quaternion
   * @param b - Right-hand quaternion
   * @returns `out`
   */
  multiply: (out: Float32Array, a: Float32Array, b: Float32Array): Float32Array => {
    const ax = a[0]!, ay = a[1]!, az = a[2]!, aw = a[3]!;
    const bx = b[0]!, by = b[1]!, bz = b[2]!, bw = b[3]!;
    out[0] = ax * bw + aw * bx + ay * bz - az * by;
    out[1] = ay * bw + aw * by + az * bx - ax * bz;
    out[2] = az * bw + aw * bz + ax * by - ay * bx;
    out[3] = aw * bw - ax * bx - ay * by - az * bz;
    return out;
  },

  /**
   * Normalizes `a` to unit length. A zero-length quaternion becomes the identity.
   * @param out - Destination quaternion
   * @param a - Quaternion to normalize
   * @returns `out`
   */
  normalize: (out: Float32Array, a: Float32Array): Float32Array => {
    const len = Math.hypot(a[0]!, a[1]!, a[2]!, a[3]!);
    if (len === 0) {
      return Quat.identity(out);
    }
    const inv = 1 / len;
    out[0] = a[0]! * inv;
    out[1] = a[1]! * inv;
    out[2] = a[2]! * inv;
    out[3] = a[3]! * inv;
    return out;
  },

  /**
   * Computes the shortest-arc rotation that turns unit vector `from` onto unit vector `to`.
   * @param out - Destination quaternion
   * @param from - Start direction (length-3 array; should be normalized)
   * @param to - Target direction (length-3 array; should be normalized)
   * @returns `out`
   */
  rotationTo: (out: Float32Array, from: Float32Array, to: Float32Array): Float32Array => {
    const dot = from[0]! * to[0]! + from[1]! * to[1]! + from[2]! * to[2]!;
    if (dot > ANTIPARALLEL_THRESHOLD) {
      // Vectors are (nearly) parallel — no rotation needed.
      return Quat.identity(out);
    }
    if (dot < -ANTIPARALLEL_THRESHOLD) {
      // Vectors are (nearly) opposite — rotate 180° about any orthogonal axis.
      let ax = 0;
      let ay = -from[2]!;
      let az = from[1]!;
      if (Math.hypot(ay, az) < EPSILON) {
        ax = -from[2]!;
        ay = 0;
        az = from[0]!;
      }
      const len = Math.hypot(ax, ay, az) || 1;
      out[0] = ax / len;
      out[1] = ay / len;
      out[2] = az / len;
      out[3] = 0;
      return out;
    }
    // General case: build from the cross product and the half-angle relation.
    const cx = from[1]! * to[2]! - from[2]! * to[1]!;
    const cy = from[2]! * to[0]! - from[0]! * to[2]!;
    const cz = from[0]! * to[1]! - from[1]! * to[0]!;
    out[0] = cx;
    out[1] = cy;
    out[2] = cz;
    out[3] = 1 + dot;
    return Quat.normalize(out, out);
  },

  /**
   * Spherically interpolates from `a` to `b` by `t`.
   * @param out - Destination quaternion
   * @param a - Start quaternion (t = 0)
   * @param b - End quaternion (t = 1)
   * @param t - Interpolation factor in the range 0..1
   * @returns `out`
   */
  slerp: (out: Float32Array, a: Float32Array, b: Float32Array, t: number): Float32Array => {
    const ax = a[0]!, ay = a[1]!, az = a[2]!, aw = a[3]!;
    let bx = b[0]!, by = b[1]!, bz = b[2]!, bw = b[3]!;

    let cosom = ax * bx + ay * by + az * bz + aw * bw;
    if (cosom < 0) {
      // Take the shorter path around the hypersphere.
      cosom = -cosom;
      bx = -bx;
      by = -by;
      bz = -bz;
      bw = -bw;
    }

    let scale0: number;
    let scale1: number;
    if (1 - cosom > EPSILON) {
      const omega = Math.acos(cosom);
      const sinom = Math.sin(omega);
      scale0 = Math.sin((1 - t) * omega) / sinom;
      scale1 = Math.sin(t * omega) / sinom;
    } else {
      // Nearly identical — fall back to linear interpolation.
      scale0 = 1 - t;
      scale1 = t;
    }

    out[0] = scale0 * ax + scale1 * bx;
    out[1] = scale0 * ay + scale1 * by;
    out[2] = scale0 * az + scale1 * bz;
    out[3] = scale0 * aw + scale1 * bw;
    return out;
  },
};

/** Smallest meaningful magnitude before values are treated as zero. */
const EPSILON = 1e-6;

/** Dot-product magnitude above which two unit vectors are treated as (anti)parallel. */
const ANTIPARALLEL_THRESHOLD = 0.999999;
