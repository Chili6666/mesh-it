# mesh-it — Browser Hand Tracking Mesh Renderer

A fully client-side TypeScript app that tracks one or two hands from your webcam and renders a
procedurally generated, GPU-skinned 3D hand mesh with **raw WebGL2**. Only the generated mesh is
drawn — the camera image is never displayed or transmitted. Everything runs locally in the browser.

**🔗 Live demo: https://chili6666.github.io/mesh-it/** (allow camera access when prompted)

## Features

- Real-time webcam hand detection (MediaPipe Tasks Vision `HandLandmarker`), up to two hands.
- Full 21-landmark skeleton per hand with handedness.
- Procedurally generated, capsule-per-bone hand mesh (no external 3D assets).
- GPU vertex-shader **linear blend skinning** driven by per-frame bone matrices.
- Pure raw WebGL2 pipeline — hand-written GLSL, buffers, and self-contained math (no 3D framework,
  no `gl-matrix`).
- Orbit / zoom / pan camera (mouse + touch) with view reset.
- Privacy-respecting and install-free: no backend, no network calls at runtime, camera feed hidden.

## Controls

- **Drag** to orbit · **scroll** to zoom · **right-drag** (or Shift+drag) to pan
- **Double-click** or **R** to reset the view
- Touch: one finger orbits, two fingers pinch-zoom and pan

## Getting started

```bash
npm install
npm run dev      # start the Vite dev server, then open the printed URL and allow camera access
```

The MediaPipe WASM runtime and `hand_landmarker.task` model are bundled under `public/models/`, so
the app loads them locally with no CDN or external requests.

## Build

```bash
npm run build    # type-check + production build into dist/ (deployable to any static host)
npm run preview  # preview the production build
```

## Tech stack

TypeScript (ES Modules) · Vite · raw WebGL2 · `@mediapipe/tasks-vision`.

## Project layout

```
src/
  math/        self-contained Vec3 / Mat4 / Quat
  camera/      webcam capture (hidden video, never rendered)
  tracking/    MediaPipe wrapper, landmark types, bone topology
  mesh/        rest pose + procedural mesh generation
  skinning/    per-frame bone matrices
  render/      WebGL2 renderer, shader program, GLSL shaders
  controls/    orbit/zoom/pan camera
  App.ts       orchestration + render loop
docs/          project plan, implementation plan, and per-phase notes
```

See [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for the full design.
