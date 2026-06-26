// Local: Utilities/Services
import { HandTopology } from '../tracking/HandTopology';
import { RestPose } from './RestPose';

// Local: Interfaces/Types
import type { MeshData } from './MeshData';

/** Full circle in radians. */
const TWO_PI = Math.PI * 2;

/** Quarter circle in radians (equator to pole of a hemisphere cap). */
const HALF_PI = Math.PI / 2;

/** Number of vertices around each capsule ring. Higher is smoother but heavier. */
const RADIAL_SEGMENTS = 8;

/** Number of latitude bands per hemisphere end cap. */
const CAP_BANDS = 2;

/** Maximum number of bones that may influence a single vertex. */
const MAX_INFLUENCES = 4;

/** Added to squared distance when computing inverse-distance weights, to avoid division by zero. */
const WEIGHT_EPSILON = 1e-5;

/** Axis-component magnitude above which a different reference axis is chosen for the basis. */
const AXIS_PARALLEL_LIMIT = 0.9;

/**
 * Procedurally generates a hand-shaped, GPU-skinnable mesh from the rest-pose bone graph.
 *
 * Each of the 20 bones becomes a tapered capsule (cylindrical body + hemispherical end caps),
 * watertight on its own; the overlapping union reads as a solid hand. Vertices are skinned with
 * up to four bone influences computed from inverse-distance falloff to the bone segments, so the
 * shared joints between adjacent capsules deform together smoothly under linear blend skinning.
 *
 * Output positions are in {@link RestPose} space — the bind pose the skinner deforms from.
 */
export class HandMeshGenerator {
  private positions: number[] = [];
  private normals: number[] = [];
  private indices: number[] = [];

  /**
   * Builds the full hand mesh in bind pose.
   * @returns The generated geometry and skinning data
   */
  public generate = (): MeshData => {
    this.positions = [];
    this.normals = [];
    this.indices = [];

    for (const bone of HandTopology.bones) {
      const p0 = RestPose.landmarks[bone.startIndex]!;
      const p1 = RestPose.landmarks[bone.endIndex]!;
      const r0 = RestPose.radii[bone.startIndex]!;
      const r1 = RestPose.radii[bone.endIndex]!;
      this.addCapsule(p0, p1, r0, r1);
    }

    const positions = new Float32Array(this.positions);
    const normals = new Float32Array(this.normals);
    const indices = new Uint16Array(this.indices);
    const vertexCount = positions.length / 3;
    const { boneIndices, boneWeights } = this.computeBoneWeights(positions, vertexCount);

    return {
      positions,
      normals,
      boneIndices,
      boneWeights,
      indices,
      vertexCount,
      boneCount: HandTopology.bones.length,
    };
  };

  private addCapsule = (
    p0: Float32Array,
    p1: Float32Array,
    r0: number,
    r1: number,
  ): void => {
    let axX = p1[0]! - p0[0]!;
    let axY = p1[1]! - p0[1]!;
    let axZ = p1[2]! - p0[2]!;
    const axisLength = Math.hypot(axX, axY, axZ) || 1;
    axX /= axisLength;
    axY /= axisLength;
    axZ /= axisLength;

    // Build an orthonormal basis (u, w) spanning the plane perpendicular to the axis.
    const refX = Math.abs(axX) < AXIS_PARALLEL_LIMIT ? 1 : 0;
    const refY = refX === 1 ? 0 : 1;
    let uX = refY * axZ - 0 * axY;
    let uY = 0 * axX - refX * axZ;
    let uZ = refX * axY - refY * axX;
    const uLen = Math.hypot(uX, uY, uZ) || 1;
    uX /= uLen;
    uY /= uLen;
    uZ /= uLen;
    const wX = axY * uZ - axZ * uY;
    const wY = axZ * uX - axX * uZ;
    const wZ = axX * uY - axY * uX;

    // Cylindrical body: a ring at each end, connected with quads.
    const ring0 = this.addRing(p0, r0, uX, uY, uZ, wX, wY, wZ);
    const ring1 = this.addRing(p1, r1, uX, uY, uZ, wX, wY, wZ);
    this.connectRings(ring0, ring1);

    // Hemispherical caps closing each end (p1 along +axis, p0 along −axis).
    this.addCap(p1, r1, axX, axY, axZ, uX, uY, uZ, wX, wY, wZ, ring1);
    this.addCap(p0, r0, -axX, -axY, -axZ, uX, uY, uZ, wX, wY, wZ, ring0);
  };

  private addRing = (
    center: Float32Array,
    radius: number,
    uX: number,
    uY: number,
    uZ: number,
    wX: number,
    wY: number,
    wZ: number,
  ): number => {
    const startIndex = this.positions.length / 3;
    for (let i = 0; i < RADIAL_SEGMENTS; i++) {
      const angle = (TWO_PI * i) / RADIAL_SEGMENTS;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const dirX = c * uX + s * wX;
      const dirY = c * uY + s * wY;
      const dirZ = c * uZ + s * wZ;
      this.pushVertex(
        center[0]! + dirX * radius,
        center[1]! + dirY * radius,
        center[2]! + dirZ * radius,
        dirX,
        dirY,
        dirZ,
      );
    }
    return startIndex;
  };

  private addCap = (
    apexCenter: Float32Array,
    radius: number,
    axX: number,
    axY: number,
    axZ: number,
    uX: number,
    uY: number,
    uZ: number,
    wX: number,
    wY: number,
    wZ: number,
    equatorRing: number,
  ): void => {
    let prevRing = equatorRing;
    // Intermediate latitude rings between the equator and the pole.
    for (let band = 1; band < CAP_BANDS; band++) {
      const phi = (HALF_PI * band) / CAP_BANDS;
      const ringRadius = radius * Math.cos(phi);
      const offset = radius * Math.sin(phi);
      const ringStart = this.positions.length / 3;
      for (let i = 0; i < RADIAL_SEGMENTS; i++) {
        const angle = (TWO_PI * i) / RADIAL_SEGMENTS;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const dirX = c * uX + s * wX;
        const dirY = c * uY + s * wY;
        const dirZ = c * uZ + s * wZ;
        const vx = apexCenter[0]! + axX * offset + dirX * ringRadius;
        const vy = apexCenter[1]! + axY * offset + dirY * ringRadius;
        const vz = apexCenter[2]! + axZ * offset + dirZ * ringRadius;
        const nx = vx - apexCenter[0]!;
        const ny = vy - apexCenter[1]!;
        const nz = vz - apexCenter[2]!;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        this.pushVertex(vx, vy, vz, nx / nLen, ny / nLen, nz / nLen);
      }
      this.connectRings(prevRing, ringStart);
      prevRing = ringStart;
    }
    // Pole vertex and the fan that closes the cap.
    const pole = this.pushVertex(
      apexCenter[0]! + axX * radius,
      apexCenter[1]! + axY * radius,
      apexCenter[2]! + axZ * radius,
      axX,
      axY,
      axZ,
    );
    for (let i = 0; i < RADIAL_SEGMENTS; i++) {
      const a = prevRing + i;
      const b = prevRing + ((i + 1) % RADIAL_SEGMENTS);
      this.indices.push(a, b, pole);
    }
  };

  private connectRings = (ringA: number, ringB: number): void => {
    for (let i = 0; i < RADIAL_SEGMENTS; i++) {
      const next = (i + 1) % RADIAL_SEGMENTS;
      const a = ringA + i;
      const b = ringA + next;
      const c = ringB + i;
      const d = ringB + next;
      this.indices.push(a, c, b);
      this.indices.push(b, c, d);
    }
  };

  private pushVertex = (
    px: number,
    py: number,
    pz: number,
    nx: number,
    ny: number,
    nz: number,
  ): number => {
    const index = this.positions.length / 3;
    this.positions.push(px, py, pz);
    this.normals.push(nx, ny, nz);
    return index;
  };

  private computeBoneWeights = (
    positions: Float32Array,
    vertexCount: number,
  ): { boneIndices: Uint8Array; boneWeights: Float32Array } => {
    const bones = HandTopology.bones;
    const boneIndices = new Uint8Array(vertexCount * MAX_INFLUENCES);
    const boneWeights = new Float32Array(vertexCount * MAX_INFLUENCES);

    const bestIndex = new Array<number>(MAX_INFLUENCES);
    const bestWeight = new Array<number>(MAX_INFLUENCES);

    for (let v = 0; v < vertexCount; v++) {
      const px = positions[v * 3]!;
      const py = positions[v * 3 + 1]!;
      const pz = positions[v * 3 + 2]!;

      bestIndex.fill(0);
      bestWeight.fill(-1);

      for (let b = 0; b < bones.length; b++) {
        const bone = bones[b]!;
        const start = RestPose.landmarks[bone.startIndex]!;
        const end = RestPose.landmarks[bone.endIndex]!;
        const dist = this.distanceToSegment(px, py, pz, start, end);
        const weight = 1 / (dist * dist + WEIGHT_EPSILON);

        // Insert into the top-N influences, replacing the current weakest slot.
        let minSlot = 0;
        for (let s = 1; s < MAX_INFLUENCES; s++) {
          if (bestWeight[s]! < bestWeight[minSlot]!) {
            minSlot = s;
          }
        }
        if (weight > bestWeight[minSlot]!) {
          bestWeight[minSlot] = weight;
          bestIndex[minSlot] = b;
        }
      }

      let sum = 0;
      for (let s = 0; s < MAX_INFLUENCES; s++) {
        sum += Math.max(0, bestWeight[s]!);
      }
      const inv = sum > 0 ? 1 / sum : 0;
      for (let s = 0; s < MAX_INFLUENCES; s++) {
        const out = v * MAX_INFLUENCES + s;
        boneIndices[out] = bestIndex[s]!;
        boneWeights[out] = Math.max(0, bestWeight[s]!) * inv;
      }
    }

    return { boneIndices, boneWeights };
  };

  private distanceToSegment = (
    px: number,
    py: number,
    pz: number,
    a: Float32Array,
    b: Float32Array,
  ): number => {
    const abX = b[0]! - a[0]!;
    const abY = b[1]! - a[1]!;
    const abZ = b[2]! - a[2]!;
    const apX = px - a[0]!;
    const apY = py - a[1]!;
    const apZ = pz - a[2]!;
    const abLenSq = abX * abX + abY * abY + abZ * abZ;
    let t = abLenSq > 0 ? (apX * abX + apY * abY + apZ * abZ) / abLenSq : 0;
    t = Math.max(0, Math.min(1, t));
    const dx = apX - abX * t;
    const dy = apY - abY * t;
    const dz = apZ - abZ * t;
    return Math.hypot(dx, dy, dz);
  };
}
