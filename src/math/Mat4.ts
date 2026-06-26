/**
 * Self-contained 4×4 matrix operations backed by `Float32Array`, stored in column-major order
 * to match WebGL's `uniformMatrix4fv` expectations.
 *
 * Operations that produce a matrix accept an `out` argument so callers can reuse arrays and avoid
 * per-frame allocations.
 */
export const Mat4 = {
  /**
   * Creates a new 4×4 identity matrix.
   * @returns A new `Float32Array` of length 16 set to the identity
   */
  create: (): Float32Array =>
    new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),

  /**
   * Resets `out` to the identity matrix.
   * @param out - Matrix to mutate
   * @returns `out`
   */
  identity: (out: Float32Array): Float32Array => {
    out.set(IDENTITY);
    return out;
  },

  /**
   * Copies `a` into `out`.
   * @param out - Destination matrix
   * @param a - Source matrix
   * @returns `out`
   */
  copy: (out: Float32Array, a: Float32Array): Float32Array => {
    out.set(a);
    return out;
  },

  /**
   * Multiplies `a × b` (apply `b` first, then `a`).
   * @param out - Destination matrix (may alias `a` or `b`)
   * @param a - Left-hand matrix
   * @param b - Right-hand matrix
   * @returns `out`
   */
  multiply: (out: Float32Array, a: Float32Array, b: Float32Array): Float32Array => {
    const a00 = a[0]!, a01 = a[1]!, a02 = a[2]!, a03 = a[3]!;
    const a10 = a[4]!, a11 = a[5]!, a12 = a[6]!, a13 = a[7]!;
    const a20 = a[8]!, a21 = a[9]!, a22 = a[10]!, a23 = a[11]!;
    const a30 = a[12]!, a31 = a[13]!, a32 = a[14]!, a33 = a[15]!;

    for (let i = 0; i < MATRIX_COLUMNS; i++) {
      const col = i * MATRIX_COLUMNS;
      const b0 = b[col]!, b1 = b[col + 1]!, b2 = b[col + 2]!, b3 = b[col + 3]!;
      out[col] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[col + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[col + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[col + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    }
    return out;
  },

  /**
   * Builds a perspective projection matrix.
   * @param out - Destination matrix
   * @param fovYRadians - Vertical field of view in radians
   * @param aspect - Aspect ratio (width / height)
   * @param near - Near clip plane distance (> 0)
   * @param far - Far clip plane distance (> near)
   * @returns `out`
   */
  perspective: (
    out: Float32Array,
    fovYRadians: number,
    aspect: number,
    near: number,
    far: number,
  ): Float32Array => {
    const f = 1 / Math.tan(fovYRadians / 2);
    const nf = 1 / (near - far);
    out[0] = f / aspect;
    out[1] = 0;
    out[2] = 0;
    out[3] = 0;
    out[4] = 0;
    out[5] = f;
    out[6] = 0;
    out[7] = 0;
    out[8] = 0;
    out[9] = 0;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[12] = 0;
    out[13] = 0;
    out[14] = 2 * far * near * nf;
    out[15] = 0;
    return out;
  },

  /**
   * Builds a view matrix looking from `eye` toward `center` with the given `up` direction.
   * @param out - Destination matrix
   * @param eye - Camera position (length-3 array)
   * @param center - Target point (length-3 array)
   * @param up - Up direction (length-3 array)
   * @returns `out`
   */
  lookAt: (
    out: Float32Array,
    eye: Float32Array,
    center: Float32Array,
    up: Float32Array,
  ): Float32Array => {
    const eyeX = eye[0]!, eyeY = eye[1]!, eyeZ = eye[2]!;

    let z0 = eyeX - center[0]!;
    let z1 = eyeY - center[1]!;
    let z2 = eyeZ - center[2]!;
    let len = Math.hypot(z0, z1, z2) || 1;
    z0 /= len;
    z1 /= len;
    z2 /= len;

    let x0 = up[1]! * z2 - up[2]! * z1;
    let x1 = up[2]! * z0 - up[0]! * z2;
    let x2 = up[0]! * z1 - up[1]! * z0;
    len = Math.hypot(x0, x1, x2) || 1;
    x0 /= len;
    x1 /= len;
    x2 /= len;

    const y0 = z1 * x2 - z2 * x1;
    const y1 = z2 * x0 - z0 * x2;
    const y2 = z0 * x1 - z1 * x0;

    out[0] = x0;
    out[1] = y0;
    out[2] = z0;
    out[3] = 0;
    out[4] = x1;
    out[5] = y1;
    out[6] = z1;
    out[7] = 0;
    out[8] = x2;
    out[9] = y2;
    out[10] = z2;
    out[11] = 0;
    out[12] = -(x0 * eyeX + x1 * eyeY + x2 * eyeZ);
    out[13] = -(y0 * eyeX + y1 * eyeY + y2 * eyeZ);
    out[14] = -(z0 * eyeX + z1 * eyeY + z2 * eyeZ);
    out[15] = 1;
    return out;
  },

  /**
   * Inverts `a`. If `a` is singular, `out` is left unchanged and `null` is returned.
   * @param out - Destination matrix
   * @param a - Matrix to invert
   * @returns `out`, or `null` if `a` is not invertible
   */
  invert: (out: Float32Array, a: Float32Array): Float32Array | null => {
    const a00 = a[0]!, a01 = a[1]!, a02 = a[2]!, a03 = a[3]!;
    const a10 = a[4]!, a11 = a[5]!, a12 = a[6]!, a13 = a[7]!;
    const a20 = a[8]!, a21 = a[9]!, a22 = a[10]!, a23 = a[11]!;
    const a30 = a[12]!, a31 = a[13]!, a32 = a[14]!, a33 = a[15]!;

    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;

    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (det === 0) {
      return null;
    }
    det = 1 / det;

    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  },

  /**
   * Builds a matrix from a rotation quaternion and a translation vector.
   * @param out - Destination matrix
   * @param q - Rotation quaternion (length-4 array: x, y, z, w)
   * @param t - Translation vector (length-3 array)
   * @returns `out`
   */
  fromRotationTranslation: (
    out: Float32Array,
    q: Float32Array,
    t: Float32Array,
  ): Float32Array => {
    const x = q[0]!, y = q[1]!, z = q[2]!, w = q[3]!;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;

    out[0] = 1 - (yy + zz);
    out[1] = xy + wz;
    out[2] = xz - wy;
    out[3] = 0;
    out[4] = xy - wz;
    out[5] = 1 - (xx + zz);
    out[6] = yz + wx;
    out[7] = 0;
    out[8] = xz + wy;
    out[9] = yz - wx;
    out[10] = 1 - (xx + yy);
    out[11] = 0;
    out[12] = t[0]!;
    out[13] = t[1]!;
    out[14] = t[2]!;
    out[15] = 1;
    return out;
  },
};

/** Number of rows/columns in a 4×4 matrix. */
const MATRIX_COLUMNS = 4;

/** Shared identity source used by {@link Mat4.identity}. */
const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
