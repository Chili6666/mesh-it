// Third-party
import vertexSource from './shaders/hand.vert.glsl?raw';
import fragmentSource from './shaders/hand.frag.glsl?raw';

// Local: Utilities/Services
import { Mat4 } from '../math/Mat4';
import { ShaderProgram } from './ShaderProgram';
import { WebGLError } from '../errors/WebGLError';

// Local: Interfaces/Types
import type { MeshData } from '../mesh/MeshData';
import type { RenderHand } from './RenderHand';

/** Maximum device-pixel-ratio honored when sizing the drawing buffer, to bound fragment cost. */
const MAX_PIXEL_RATIO = 2;

/** Default clear color (RGBA, 0..1) — matches the page background. */
const CLEAR_COLOR: readonly [number, number, number, number] = [0.043, 0.051, 0.071, 1];

/** Vertical field of view, in radians (~50°). */
const FIELD_OF_VIEW = (50 * Math.PI) / 180;

/** Near and far clip planes, in the same metric units as MediaPipe world landmarks. */
const NEAR_PLANE = 0.01;
const FAR_PLANE = 10;

/** Vertex attribute locations — must match the `layout(location = …)` qualifiers in the shader. */
const ATTRIB_POSITION = 0;
const ATTRIB_NORMAL = 1;
const ATTRIB_BONE_INDICES = 2;
const ATTRIB_BONE_WEIGHTS = 3;

/** Component counts per vertex attribute. */
const POSITION_COMPONENTS = 3;
const NORMAL_COMPONENTS = 3;
const BONE_COMPONENTS = 4;

/**
 * Owns the WebGL2 context and renders the procedurally skinned hand mesh.
 *
 * A single mesh resource is uploaded once and drawn once per detected hand, each with that hand's
 * bone matrices supplied as a uniform array. Per the project constraints, only the mesh is drawn —
 * the camera image is never rendered.
 */
export class WebGL2Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly program: ShaderProgram;
  private readonly projection: Float32Array;
  private mesh: RenderHand | null = null;
  private viewportWidth = 0;
  private viewportHeight = 0;

  /**
   * Creates the renderer, acquires a WebGL2 context, and compiles the hand shader.
   * @param canvas - The canvas element to render into
   * @throws {WebGLError} If a WebGL2 context cannot be created or the shader fails to build
   */
  public constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true });
    if (context === null) {
      throw new WebGLError('WebGL2 is not supported in this browser.');
    }
    this.gl = context;
    this.gl.enable(this.gl.DEPTH_TEST);
    this.gl.clearColor(CLEAR_COLOR[0], CLEAR_COLOR[1], CLEAR_COLOR[2], CLEAR_COLOR[3]);

    this.program = new ShaderProgram(this.gl, vertexSource, fragmentSource);
    this.projection = Mat4.create();
  }

  /**
   * Uploads mesh geometry and skinning attributes to a VAO for repeated drawing.
   * @param mesh - The procedurally generated hand mesh
   * @returns Nothing
   * @throws {WebGLError} If GPU buffers or the VAO cannot be created
   */
  public uploadMesh = (mesh: MeshData): void => {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    if (vao === null) {
      throw new WebGLError('Failed to create vertex array object.');
    }
    gl.bindVertexArray(vao);

    this.bindFloatAttribute(ATTRIB_POSITION, POSITION_COMPONENTS, mesh.positions);
    this.bindFloatAttribute(ATTRIB_NORMAL, NORMAL_COMPONENTS, mesh.normals);
    this.bindByteAttribute(ATTRIB_BONE_INDICES, BONE_COMPONENTS, mesh.boneIndices);
    this.bindFloatAttribute(ATTRIB_BONE_WEIGHTS, BONE_COMPONENTS, mesh.boneWeights);

    const indexBuffer = gl.createBuffer();
    if (indexBuffer === null) {
      throw new WebGLError('Failed to create index buffer.');
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

    gl.bindVertexArray(null);
    this.mesh = { vao, indexCount: mesh.indices.length };
  };

  /**
   * Begins a frame: matches the drawing buffer to the canvas, updates the projection, clears, and
   * activates the shader with the supplied camera.
   * @param view - Column-major view matrix for this frame
   * @param eye - Camera world-space position (length-3), used for specular/rim lighting
   * @returns Nothing
   */
  public beginFrame = (view: Float32Array, eye: Float32Array): void => {
    this.resize();
    this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);

    this.program.use();
    this.gl.uniformMatrix4fv(this.program.uniformLocation('uProjection'), false, this.projection);
    this.gl.uniformMatrix4fv(this.program.uniformLocation('uView'), false, view);
    this.gl.uniform3f(this.program.uniformLocation('uCameraPos'), eye[0]!, eye[1]!, eye[2]!);
  };

  /**
   * Draws the hand mesh deformed by the given bone matrices, translated by a per-hand offset that
   * positions it in the scene. Call once per detected hand, after {@link beginFrame}.
   * @param boneMatrices - `boneCount × 16` column-major matrices for this hand
   * @param offsetX - World-space X placement offset for this hand
   * @param offsetY - World-space Y placement offset for this hand
   * @param offsetZ - World-space Z placement offset for this hand
   * @returns Nothing
   */
  public drawHand = (
    boneMatrices: Float32Array,
    offsetX: number,
    offsetY: number,
    offsetZ: number,
  ): void => {
    if (this.mesh === null) {
      return;
    }
    const gl = this.gl;
    gl.uniformMatrix4fv(this.program.uniformLocation('uBones'), false, boneMatrices);
    gl.uniform3f(this.program.uniformLocation('uModelOffset'), offsetX, offsetY, offsetZ);
    gl.bindVertexArray(this.mesh.vao);
    gl.drawElements(gl.TRIANGLES, this.mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  };

  private resize = (): boolean => {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const displayWidth = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
    const displayHeight = Math.max(1, Math.round(this.canvas.clientHeight * ratio));

    if (displayWidth === this.viewportWidth && displayHeight === this.viewportHeight) {
      return false;
    }

    this.canvas.width = displayWidth;
    this.canvas.height = displayHeight;
    this.viewportWidth = displayWidth;
    this.viewportHeight = displayHeight;
    this.gl.viewport(0, 0, displayWidth, displayHeight);
    Mat4.perspective(this.projection, FIELD_OF_VIEW, displayWidth / displayHeight, NEAR_PLANE, FAR_PLANE);
    return true;
  };

  private bindFloatAttribute = (
    location: number,
    components: number,
    data: Float32Array,
  ): void => {
    const gl = this.gl;
    const buffer = gl.createBuffer();
    if (buffer === null) {
      throw new WebGLError('Failed to create vertex buffer.');
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, components, gl.FLOAT, false, 0, 0);
  };

  private bindByteAttribute = (
    location: number,
    components: number,
    data: Uint8Array,
  ): void => {
    const gl = this.gl;
    const buffer = gl.createBuffer();
    if (buffer === null) {
      throw new WebGLError('Failed to create vertex buffer.');
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    // Bone indices are small integers fed into a float attribute (read as int() in the shader).
    gl.vertexAttribPointer(location, components, gl.UNSIGNED_BYTE, false, 0, 0);
  };
}
