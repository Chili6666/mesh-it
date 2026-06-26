/**
 * CPU-side geometry for the procedural hand mesh, generated in bind pose and ready for GPU upload.
 *
 * All per-vertex arrays are parallel: vertex `i` occupies indices `i*3..i*3+2` in {@link positions}
 * and {@link normals}, and `i*4..i*4+3` in {@link boneIndices} and {@link boneWeights}.
 */
export interface MeshData {
  /** Bind-pose vertex positions, 3 floats (x, y, z) per vertex */
  positions: Float32Array;
  /** Per-vertex unit normals, 3 floats (x, y, z) per vertex */
  normals: Float32Array;
  /** Up to 4 bone indices per vertex that influence skinning */
  boneIndices: Uint8Array;
  /** Up to 4 normalized bone weights per vertex, summing to ~1 */
  boneWeights: Float32Array;
  /** Triangle index buffer referencing the vertex arrays */
  indices: Uint16Array;
  /** Number of vertices (length of `positions` / 3) */
  vertexCount: number;
  /** Number of bones driving skinning (sizes the per-frame bone-matrix array) */
  boneCount: number;
}
