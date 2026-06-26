// Local: Utilities/Services
import { WebGLError } from '../errors/WebGLError';

/**
 * Compiles and links a WebGL2 shader program from vertex and fragment GLSL sources, and caches
 * uniform locations for fast per-frame access.
 */
export class ShaderProgram {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly uniformLocations = new Map<string, WebGLUniformLocation | null>();

  /**
   * Compiles and links the program.
   * @param gl - The WebGL2 rendering context
   * @param vertexSource - GLSL source for the vertex shader
   * @param fragmentSource - GLSL source for the fragment shader
   * @throws {WebGLError} If a shader fails to compile or the program fails to link
   */
  public constructor(
    gl: WebGL2RenderingContext,
    vertexSource: string,
    fragmentSource: string,
  ) {
    this.gl = gl;
    const vertex = this.compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = this.compile(gl.FRAGMENT_SHADER, fragmentSource);

    const program = gl.createProgram();
    if (program === null) {
      throw new WebGLError('Failed to create shader program.');
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    // Shaders can be deleted once linked; the program retains the compiled code.
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);

    if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) {
      const log = gl.getProgramInfoLog(program) ?? 'unknown link error';
      gl.deleteProgram(program);
      throw new WebGLError(`Shader program link failed: ${log}`);
    }
    this.program = program;
  }

  /**
   * Activates this program for subsequent draw calls.
   * @returns Nothing
   */
  public use = (): void => {
    this.gl.useProgram(this.program);
  };

  /**
   * Returns the (cached) location of a uniform.
   * @param name - The uniform name as declared in the shader
   * @returns The uniform location, or `null` if the uniform is not active
   */
  public uniformLocation = (name: string): WebGLUniformLocation | null => {
    const cached = this.uniformLocations.get(name);
    if (cached !== undefined) {
      return cached;
    }
    const location = this.gl.getUniformLocation(this.program, name);
    this.uniformLocations.set(name, location);
    return location;
  };

  private compile = (type: GLenum, source: string): WebGLShader => {
    const shader = this.gl.createShader(type);
    if (shader === null) {
      throw new WebGLError('Failed to create shader object.');
    }
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    if (this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS) !== true) {
      const log = this.gl.getShaderInfoLog(shader) ?? 'unknown compile error';
      this.gl.deleteShader(shader);
      const kind = type === this.gl.VERTEX_SHADER ? 'vertex' : 'fragment';
      throw new WebGLError(`${kind} shader compile failed: ${log}`);
    }
    return shader;
  };
}
