# Phase 2 — Tracking

Status: **Complete**

## What was implemented

### Local MediaPipe assets (no CDN)
- Copied the `@mediapipe/tasks-vision` WASM runtime from `node_modules` into
  `public/models/wasm/` (SIMD + no-SIMD variants, ~10 MB each).
- Downloaded the `hand_landmarker.task` model (float16, ~7.6 MB) into `public/models/`.
- Verified both are emitted into `dist/models/` by the production build — the app loads the
  runtime and model strictly from local, bundled assets (constraint upheld).

### Webcam capture (`src/camera/`)
- `errors/WebcamError.ts` — typed error for camera-access failures.
- `camera/Webcam.ts` — `getUserMedia` (`facingMode: 'user'`, 1280×720 ideal), attaches the stream
  to a **detached** `<video>` element that is never added to the DOM and never drawn. `start()`
  resolves after the first frame; `isReady()`, `getVideoElement()`, and `stop()` round it out.
  Maps `DOMException` names (`NotAllowedError`, `NotFoundError`, `NotReadableError`, …) to clear
  user-facing messages.

### Tracking types + topology (`src/tracking/`)
- `HandLandmark.ts`, `HandFrame.ts` (+ `Handedness` type), `Bone.ts` — JSDoc'd shared interfaces.
- `HandTopology.ts` — landmark count (21), named landmark indices, and the 20-bone graph (each
  finger rooted at the wrist). Single source of truth for skeleton layout used later by mesh
  generation and skinning.

### HandTracker wrapper (`src/tracking/HandTracker.ts`)
- `FilesetResolver.forVisionTasks(WASM_PATH)` + `HandLandmarker.createFromOptions` with
  `numHands: 2`, `runningMode: 'VIDEO'`, GPU delegate, model from `MODEL_PATH`.
- Paths built from `import.meta.env.BASE_URL` so they resolve under any deploy sub-path.
- `detect(video, timestampMs)` maps `HandLandmarkerResult` → `HandFrame[]` (world + image
  landmarks, handedness, score). `close()` releases resources.

### App wiring
- `App.ts` — orchestration root (constructor DI of renderer + webcam + tracker + error callback).
  `start()` awaits webcam + tracker init (surfacing failures to the banner) then runs the
  detect → render loop. Render still only clears; detected hands are logged (throttled to every
  60 frames) as `"[tracking] N hand(s): Right (98%), Left (95%)"`.
- `main.ts` — slimmed to resolve the canvas and bootstrap `App`.

## Conventions followed
Arrow functions, explicit return types, JSDoc, one export per file, typed errors, DI, named
constants, `import type` for type-only imports (`verbatimModuleSyntax`). No camera image rendered.

## Verification
| Check | Command | Result |
|-------|---------|--------|
| Type-check | `tsc --noEmit` | ✅ exit 0 |
| Production build | `vite build` | ✅ 11 modules, built in ~700ms |
| Assets bundled | inspect `dist/models` | ✅ WASM + model present in output |
| Dev run | `npm run dev` | Prompts for camera; console logs detected hands + handedness; camera image never shown |

## Notes for next phase
- `HandFrame.worldLandmarks` (metric, 21 points) is the input for Phase 3 mesh generation and
  Phase 4 skinning; `HandTopology.bones` defines the skeleton both consume.
- Handedness is reported as MediaPipe classifies it; correct left/right display handling is a
  Phase 5 concern.
