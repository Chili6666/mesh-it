// Local: Utilities/Services
import { WebcamError } from '../errors/WebcamError';

/** Requested capture width hint, in pixels. */
const REQUEST_WIDTH = 1280;

/** Requested capture height hint, in pixels. */
const REQUEST_HEIGHT = 720;

/**
 * Manages webcam capture for hand tracking.
 *
 * The stream is attached to a detached `<video>` element that is **never** added to the visible
 * DOM and is never drawn to the canvas — only its pixels are read by the tracker. This upholds
 * the project constraint that the camera image is never displayed by default.
 */
export class Webcam {
  private readonly video: HTMLVideoElement;
  private stream: MediaStream | null = null;
  private ready = false;

  /**
   * Creates a webcam wrapper with a detached, muted, inline-playing video element.
   */
  public constructor() {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    this.video = video;
  }

  /**
   * Requests camera access and begins streaming into the internal video element.
   * Resolves once the first frame is available and the video has non-zero dimensions.
   * @returns A promise that resolves when the webcam is ready
   * @throws {WebcamError} If `getUserMedia` is unsupported, denied, or no camera is available
   */
  public start = async (): Promise<void> => {
    if (navigator.mediaDevices?.getUserMedia === undefined) {
      throw new WebcamError('This browser does not support camera access (getUserMedia).');
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: REQUEST_WIDTH },
          height: { ideal: REQUEST_HEIGHT },
          facingMode: 'user',
        },
        audio: false,
      });
    } catch (error) {
      throw new WebcamError(this.describeGetUserMediaError(error));
    }

    this.stream = stream;
    this.video.srcObject = stream;
    await this.awaitReady();
    this.ready = true;
  };

  /**
   * Reports whether the webcam is streaming and has produced a usable frame.
   * @returns `true` once the first frame with non-zero dimensions is available
   */
  public isReady = (): boolean => this.ready;

  /**
   * Returns the internal video element, the source for tracker frame reads.
   * @returns The detached `HTMLVideoElement` backing the stream
   */
  public getVideoElement = (): HTMLVideoElement => this.video;

  /**
   * Stops all tracks and releases the camera.
   * @returns Nothing
   */
  public stop = (): void => {
    if (this.stream !== null) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    this.video.srcObject = null;
    this.ready = false;
  };

  private awaitReady = (): Promise<void> => {
    return new Promise<void>((resolve, reject) => {
      const onLoaded = (): void => {
        this.video
          .play()
          .then(() => resolve())
          .catch((error: unknown) =>
            reject(new WebcamError(`Failed to start video playback: ${String(error)}`)),
          );
      };
      if (this.video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        onLoaded();
        return;
      }
      this.video.addEventListener('loadeddata', onLoaded, { once: true });
    });
  };

  private describeGetUserMediaError = (error: unknown): string => {
    if (error instanceof DOMException) {
      switch (error.name) {
        case 'NotAllowedError':
        case 'SecurityError':
          return 'Camera permission was denied. Please allow camera access and reload.';
        case 'NotFoundError':
        case 'DevicesNotFoundError':
          return 'No camera device was found.';
        case 'NotReadableError':
          return 'The camera is already in use by another application.';
        default:
          return `Could not access the camera: ${error.name}.`;
      }
    }
    return 'Could not access the camera.';
  };
}
