/**
 * Self-contained 3-component vector operations backed by `Float32Array`.
 *
 * All operations that produce a vector accept an optional `out` argument so callers can reuse
 * existing arrays and avoid per-frame allocations in the render loop.
 */
export const Vec3 = {
  /**
   * Creates a new 3-component vector.
   * @param x - X component (default 0)
   * @param y - Y component (default 0)
   * @param z - Z component (default 0)
   * @returns A new `Float32Array` of length 3
   */
  create: (x = 0, y = 0, z = 0): Float32Array => new Float32Array([x, y, z]),

  /**
   * Copies the components of `a` into `out`.
   * @param out - Destination vector
   * @param a - Source vector
   * @returns `out`
   */
  copy: (out: Float32Array, a: Float32Array): Float32Array => {
    out[0] = a[0]!;
    out[1] = a[1]!;
    out[2] = a[2]!;
    return out;
  },

  /**
   * Sets the components of `out`.
   * @param out - Vector to mutate
   * @param x - X component
   * @param y - Y component
   * @param z - Z component
   * @returns `out`
   */
  set: (out: Float32Array, x: number, y: number, z: number): Float32Array => {
    out[0] = x;
    out[1] = y;
    out[2] = z;
    return out;
  },

  /**
   * Adds `a + b`.
   * @param out - Destination vector
   * @param a - First operand
   * @param b - Second operand
   * @returns `out`
   */
  add: (out: Float32Array, a: Float32Array, b: Float32Array): Float32Array => {
    out[0] = a[0]! + b[0]!;
    out[1] = a[1]! + b[1]!;
    out[2] = a[2]! + b[2]!;
    return out;
  },

  /**
   * Subtracts `a - b`.
   * @param out - Destination vector
   * @param a - Minuend
   * @param b - Subtrahend
   * @returns `out`
   */
  subtract: (out: Float32Array, a: Float32Array, b: Float32Array): Float32Array => {
    out[0] = a[0]! - b[0]!;
    out[1] = a[1]! - b[1]!;
    out[2] = a[2]! - b[2]!;
    return out;
  },

  /**
   * Scales `a` by scalar `s`.
   * @param out - Destination vector
   * @param a - Vector to scale
   * @param s - Scalar factor
   * @returns `out`
   */
  scale: (out: Float32Array, a: Float32Array, s: number): Float32Array => {
    out[0] = a[0]! * s;
    out[1] = a[1]! * s;
    out[2] = a[2]! * s;
    return out;
  },

  /**
   * Computes the dot product of `a` and `b`.
   * @param a - First operand
   * @param b - Second operand
   * @returns The scalar dot product
   */
  dot: (a: Float32Array, b: Float32Array): number =>
    a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!,

  /**
   * Computes the cross product `a × b`.
   * @param out - Destination vector
   * @param a - First operand
   * @param b - Second operand
   * @returns `out`
   */
  cross: (out: Float32Array, a: Float32Array, b: Float32Array): Float32Array => {
    const ax = a[0]!;
    const ay = a[1]!;
    const az = a[2]!;
    const bx = b[0]!;
    const by = b[1]!;
    const bz = b[2]!;
    out[0] = ay * bz - az * by;
    out[1] = az * bx - ax * bz;
    out[2] = ax * by - ay * bx;
    return out;
  },

  /**
   * Computes the Euclidean length of `a`.
   * @param a - Vector to measure
   * @returns The length (magnitude)
   */
  length: (a: Float32Array): number => Math.hypot(a[0]!, a[1]!, a[2]!),

  /**
   * Computes the Euclidean distance between `a` and `b`.
   * @param a - First point
   * @param b - Second point
   * @returns The distance
   */
  distance: (a: Float32Array, b: Float32Array): number =>
    Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!),

  /**
   * Normalizes `a` to unit length. A zero-length vector is left as zero.
   * @param out - Destination vector
   * @param a - Vector to normalize
   * @returns `out`
   */
  normalize: (out: Float32Array, a: Float32Array): Float32Array => {
    const len = Math.hypot(a[0]!, a[1]!, a[2]!);
    if (len === 0) {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0;
      return out;
    }
    const inv = 1 / len;
    out[0] = a[0]! * inv;
    out[1] = a[1]! * inv;
    out[2] = a[2]! * inv;
    return out;
  },

  /**
   * Linearly interpolates from `a` to `b` by `t`.
   * @param out - Destination vector
   * @param a - Start vector (t = 0)
   * @param b - End vector (t = 1)
   * @param t - Interpolation factor in the range 0..1
   * @returns `out`
   */
  lerp: (out: Float32Array, a: Float32Array, b: Float32Array, t: number): Float32Array => {
    out[0] = a[0]! + (b[0]! - a[0]!) * t;
    out[1] = a[1]! + (b[1]! - a[1]!) * t;
    out[2] = a[2]! + (b[2]! - a[2]!) * t;
    return out;
  },
};
