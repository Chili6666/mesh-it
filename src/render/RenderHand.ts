/**
 * GPU-resident geometry for the hand mesh: a vertex array object bound to its attribute/index
 * buffers, plus the index count for the draw call. A single instance is shared across all detected
 * hands — each hand is drawn by binding this VAO and supplying that hand's bone matrices.
 */
export interface RenderHand {
  /** Vertex array object binding all attribute buffers and the index buffer */
  vao: WebGLVertexArrayObject;
  /** Number of indices to draw (length of the mesh index buffer) */
  indexCount: number;
}
