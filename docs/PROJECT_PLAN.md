# Project Plan: Browser Hand Tracking Mesh Renderer

## Project Overview
A browser-based, fully client-side application written in TypeScript (ES Modules) that
accesses the user's webcam, detects one or two hands in real time, tracks the complete
21-landmark hand skeleton per hand, and drives a procedurally generated, GPU-skinned 3D
hand mesh rendered with raw WebGL2. Only the generated mesh is rendered — the camera image
is hidden by default. The app runs entirely in the browser with no backend, targeting a
smooth 30–60 FPS.

## Purpose
Provides a real-time, privacy-respecting hand visualization that turns live hand motion into
an expressive 3D mesh without ever displaying or transmitting the camera feed. All processing
happens locally in the browser. It benefits developers and creators exploring gesture-driven
interfaces, AR/VR prototyping, interactive art and installations, and anyone wanting a
low-friction, install-free hand-tracking demo, as well as serving as a clean reference
implementation of MediaPipe landmarks driving a custom WebGL2 skinned mesh.

## Core Functionality
- Request and acquire webcam access via `getUserMedia`, with clear permission/error handling.
- Run MediaPipe Tasks Vision `HandLandmarker` in real time to detect up to two hands.
- Extract the full 21-landmark skeleton per hand, including handedness (left/right) and 3D
  world landmarks, every frame.
- Procedurally generate a watertight, hand-shaped skinned mesh from the 21-landmark topology
  (surface built around the bone graph with automatically computed bone weights).
- Skin/deform the mesh on the GPU each frame so it follows fingers and joints in real time.
- Render only the generated mesh with raw WebGL2 (hand-written shaders and buffers); do not
  display the camera image by default.
- Support one or two hands simultaneously with correct per-hand handedness.
- Provide orbit / zoom / pan camera controls (mouse and touch) with a resettable view.
- Maintain a real-time render/track loop tuned for 30–60 FPS.

## Technology Stack
- **Language**: TypeScript, native ES Modules.
- **Hand tracking**: `@mediapipe/tasks-vision` (`HandLandmarker`, `FilesetResolver`), GPU
  delegate where available, `numHands: 2`, world landmarks enabled. WASM + model assets
  served locally/bundled so the app runs without external services.
- **Rendering**: Raw WebGL2 (`canvas.getContext('webgl2')`) — hand-written GLSL shaders,
  vertex/index buffers, and GPU vertex-shader skinning (bone matrices via uniforms/UBO or a
  bone-matrix texture). No 3D framework.
- **Math**: Lightweight self-contained vector/matrix/quaternion utilities (mat4, vec3, quat)
  for camera, bone transforms, and skinning.
- **Build & tooling**: Vite (dev server + production build) with TypeScript; output is static
  files deployable to any static host (GitHub Pages / Netlify / etc.).
- **Architecture**: Modular separation — camera/webcam module, tracking module (MediaPipe
  wrapper), mesh generation module (procedural geometry + bone weights), skinning/animation
  module, WebGL2 renderer module (shaders, buffers, draw loop), camera-controls module, and
  an app/orchestration entry point. Designed for maintainability and real-time performance.

## Key Features
- Real-time webcam hand detection with the camera image hidden by default.
- Full 21-landmark skeleton tracking per hand.
- Two-hand simultaneous support with correct left/right handedness.
- Procedurally generated, watertight skinned hand mesh (no external 3D assets required).
- GPU vertex-shader skinning driven by per-frame bone matrices for fingers and joints.
- Pure raw WebGL2 rendering pipeline (custom shaders/buffers) — only the mesh is drawn.
- Orbit / zoom / pan camera controls (mouse + touch) with view reset.
- Fully client-side, install-free, privacy-respecting (no camera feed shown or sent).
- Modular, maintainable TypeScript/ESM codebase tuned for 30–60 FPS.

## Related Documents
- None specified. (Canonical MediaPipe Tasks Vision `HandLandmarker` documentation and model
  assets may be consulted during implementation, but no project-specific references were
  provided.)
