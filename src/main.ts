// Local: Utilities/Services
import { App } from './App';

/** ID of the scene canvas declared in index.html. */
const CANVAS_ID = 'scene';

/** ID of the error banner element declared in index.html. */
const ERROR_BANNER_ID = 'error-banner';

/**
 * Displays a fatal error message in the page banner.
 * @param message - The message to show the user
 */
const showError = (message: string): void => {
  const banner = document.getElementById(ERROR_BANNER_ID);
  if (banner === null) {
    return;
  }
  banner.textContent = message;
  banner.dataset['visible'] = 'true';
};

/**
 * Bootstraps the application: resolves the canvas, constructs the app graph, and starts it.
 * @returns Nothing
 */
const main = (): void => {
  const canvas = document.getElementById(CANVAS_ID);
  if (!(canvas instanceof HTMLCanvasElement)) {
    showError(`Canvas element #${CANVAS_ID} was not found.`);
    return;
  }

  let app: App;
  try {
    app = new App(canvas, showError);
  } catch (error) {
    showError(error instanceof Error ? error.message : 'Failed to initialize WebGL2.');
    return;
  }

  void app.start();
};

main();
