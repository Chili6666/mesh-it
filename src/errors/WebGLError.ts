/**
 * Error thrown when a WebGL2 context cannot be created or a GL resource fails to initialize.
 */
export class WebGLError extends Error {
  /**
   * Creates a new WebGL error.
   * @param message - Human-readable description of the failure
   */
  public constructor(message: string) {
    super(message);
    this.name = 'WebGLError';
  }
}
