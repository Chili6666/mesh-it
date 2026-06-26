/**
 * Error thrown when webcam access cannot be acquired — permission denied, no device present,
 * or the browser does not support `getUserMedia`.
 */
export class WebcamError extends Error {
  /**
   * Creates a new webcam error.
   * @param message - Human-readable description of the failure
   */
  public constructor(message: string) {
    super(message);
    this.name = 'WebcamError';
  }
}
