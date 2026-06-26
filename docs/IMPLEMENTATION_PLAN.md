# Implementation Plan: Browser Hand Tracking Mesh Renderer

> A fully client-side TypeScript/WebGL2 app that tracks one or two hands via webcam and renders a
> procedurally generated, GPU-skinned 3D hand mesh in real time. Derived from
> [`docs/PROJECT_PLAN.md`](./PROJECT_PLAN.md).

## Table of Contents
- [1. Constraints](#1-constraints)
- [2. Project Structure](#2-project-structure)
- [3. Interfaces / Type Definitions](#3-interfaces--type-definitions)
- [4. Module Specifications](#4-module-specifications)
- [5. Implementation Phases](#5-implementation-phases)
- [6. Critical Files](#6-critical-files)
- [7. Task Checklist](#7-task-checklist)
- [8. Verification Steps](#8-verification-steps)
- [Related Documents](#related-documents)

> **Note:** The "CSS Variables Specification" section from the standard template is intentionally
> omitted — this project has no themed DOM UI; the entire visual output is a single WebGL2 canvas.

---

## 1. Constraints

| Constraint | Description | Source |
|------------|-------------|--------|
| **Raw WebGL2 only** | Hand-written GLSL shaders, vertex/index buffers, and GPU vertex-shader skinning. No three.js / babylon.js / regl or any scene-graph framework. | Interview |
| **Self-contained math** | Implement `mat4`, `vec3`, `quat` utilities in-repo. No `gl-matrix` or other external math libraries. | Interview |
| **Local/bundled assets** | MediaPipe Tasks Vision WASM binaries and the `HandLandmarker` model are served from the app's own bundle/`public/` — no CDN or runtime fetch to external hosts. | Interview |
| **Camera image never shown** | The raw webcam frame must never be rendered to the page by default. The `<video>` element is offscreen/hidden; only the generated mesh is drawn. | Interview |
| **Fully client-side** | No backend, no telemetry, no transmission of camera frames or landmark data anywhere. All processing is local. | Interview |
| **Procedural mesh only** | The hand mesh is generated at runtime from the 21-landmark topology. No imported `.glb` / `.obj` / `.fbx` assets. | Interview |
| **TypeScript code rules** | Arrow functions only (no `function` keyword); no `any` (use `unknown`); explicit return types on public functions; one exported entity per file; filename matches export; JSDoc on every interface (+ properties) and public function; explicit access modifiers; dependency injection via constructor; typed custom error classes; named constants over magic numbers. | `.claude/rules/typescript.md` |
| **Security rules** | No hardcoded secrets; validate at trust boundaries (`getUserMedia` result, any URL before navigation); never commit `.env`; `.env*` in `.gitignore`. | `.claude/rules/security.md` |

---

## 2. Project Structure

```
mesh-it/
├── index.html                      # Single canvas host + module entry
├── package.json                    # Vite + TypeScript + @mediapipe/tasks-vision
├── tsconfig.json                   # strict: true, ESNext modules
├── vite.config.ts                  # static build config, asset handling for WASM
├── .gitignore                      # includes .env, .env*.local
├── public/
│   └── models/
│       ├── hand_landmarker.task    # bundled MediaPipe model (local asset)
│       └── wasm/                   # bundled tasks-vision WASM binaries
├── src/
│   ├── main.ts                     # App orchestration entry point + RAF loop
│   ├── App.ts                      # Wires modules together; owns the frame loop
│   ├── math/
│   │   ├── Vec3.ts                 # vec3 ops (add, sub, cross, normalize, lerp)
│   │   ├── Mat4.ts                 # mat4 ops (perspective, lookAt, multiply, fromQuat)
│   │   └── Quat.ts                 # quat ops (fromAxisAngle, slerp, rotationBetween)
│   ├── camera/
│   │   └── Webcam.ts               # getUserMedia + hidden <video> + error handling
│   ├── tracking/
│   │   ├── HandTracker.ts          # HandLandmarker wrapper, per-frame detect
│   │   └── HandTopology.ts         # 21-landmark connection/bone graph constants
│   ├── mesh/
│   │   └── HandMeshGenerator.ts    # procedural watertight mesh + bone weights
│   ├── skinning/
│   │   └── Skinner.ts              # per-frame bone matrices from landmarks
│   ├── render/
│   │   ├── WebGL2Renderer.ts       # context, buffers, draw loop
│   │   ├── ShaderProgram.ts        # compile/link helper
│   │   └── shaders/
│   │       ├── hand.vert.glsl      # skinning vertex shader
│   │       └── hand.frag.glsl      # lit fragment shader
│   ├── controls/
│   │   └── OrbitControls.ts        # mouse + touch orbit/zoom/pan + reset
│   └── errors/
│       ├── WebcamError.ts          # typed error for camera access failures
│       └── WebGLError.ts           # typed error for GL/shader failures
└── docs/
    ├── PROJECT_PLAN.md             # source plan (existing)
    ├── IMPLEMENTATION_PLAN.md      # this file
    └── plans/
        ├── phase1.md … phase5.md   # written at the end of each phase
```

---

## 3. Interfaces / Type Definitions

Shared interfaces live one-per-file under their owning module (per Rule 8/18). Representative shapes:

**`src/tracking/HandLandmark.ts`**
```ts
/**
 * A single hand landmark in 3D space, as produced by MediaPipe HandLandmarker.
 */
export interface HandLandmark {
  /** Normalized X (image space, 0..1) or metric X (world landmarks) */
  x: number;
  /** Normalized Y (image space, 0..1) or metric Y (world landmarks) */
  y: number;
  /** Depth relative to wrist; metric for world landmarks */
  z: number;
}
```

**`src/tracking/HandFrame.ts`**
```ts
/**
 * One detected hand for a single video frame.
 */
export interface HandFrame {
  /** The 21 world-space landmarks for this hand, in MediaPipe index order */
  worldLandmarks: HandLandmark[];
  /** The 21 normalized image-space landmarks (for optional 2D use) */
  landmarks: HandLandmark[];
  /** Which hand this is, from MediaPipe handedness classification */
  handedness: 'Left' | 'Right';
  /** Detection confidence score in the range 0..1 */
  score: number;
}
```

**`src/tracking/Bone.ts`**
```ts
/**
 * A bone in the hand skeleton, defined by two landmark indices.
 */
export interface Bone {
  /** Landmark index at the bone's start (parent joint) */
  startIndex: number;
  /** Landmark index at the bone's end (child joint) */
  endIndex: number;
}
```

**`src/mesh/MeshData.ts`**
```ts
/**
 * CPU-side geometry for the procedural hand mesh, ready for GPU upload.
 */
export interface MeshData {
  /** Interleaved or separate vertex positions (xyz per vertex) */
  positions: Float32Array;
  /** Per-vertex normals (xyz per vertex) */
  normals: Float32Array;
  /** Up to 4 bone indices per vertex influencing skinning */
  boneIndices: Uint8Array;
  /** Up to 4 normalized bone weights per vertex (sum ≈ 1) */
  boneWeights: Float32Array;
  /** Triangle index buffer */
  indices: Uint16Array;
  /** Number of bones (= drives bone-matrix uniform/texture size) */
  boneCount: number;
}
```

**`src/render/RenderHand.ts`**
```ts
/**
 * GPU-resident state for one rendered hand instance.
 */
export interface RenderHand {
  /** Vertex array object binding all attribute buffers */
  vao: WebGLVertexArrayObject;
  /** Per-frame bone matrices uploaded to the skinning shader */
  boneMatrices: Float32Array;
  /** Index count for the draw call */
  indexCount: number;
}
```

---

## 4. Module Specifications

- **`Webcam`** — Requests `getUserMedia({ video: true })`, attaches the stream to a hidden
  `<video>` element (never appended to visible DOM / never drawn), exposes `isReady()` and the
  `HTMLVideoElement` for the tracker. Throws `WebcamError` on denial/no-device. Validates the
  resolved track before use (security Rule 4).

- **`HandTracker`** — Wraps `FilesetResolver` + `HandLandmarker`. Loads WASM + model from local
  `public/models/`. Configured with `numHands: 2`, world landmarks enabled, GPU delegate where
  available (CPU fallback). Exposes `detect(video, timestampMs): HandFrame[]`. No external fetches.

- **`HandTopology`** — Static constants: the 21-landmark connection list and the ordered `Bone[]`
  bone graph used by both mesh generation and skinning. Single source of truth for skeleton layout.

- **`HandMeshGenerator`** — Builds a watertight skinned mesh procedurally from the bone graph:
  tube/capsule segments per bone, joints blended, palm webbing, capped fingertips. Computes
  per-vertex bone indices/weights from distance-to-bone falloff (≤4 influences, normalized).
  Returns `MeshData`. Pure CPU; no GL calls (testable in isolation).

- **`Skinner`** — Each frame, converts a `HandFrame`'s world landmarks into a bone-matrix array
  (bind-pose inverse × current bone transform) using `Mat4`/`Quat`. Output feeds the vertex shader.

- **`WebGL2Renderer`** — Owns the `webgl2` context, compiles programs via `ShaderProgram`, uploads
  `MeshData` to VAO/VBO/IBO once, and draws each hand per frame with its bone matrices. Renders
  **only** the mesh (clears to background; no video texture). Handles canvas resize / DPR.

- **`ShaderProgram`** — Compile + link helper with error reporting; throws `WebGLError` on failure.

- **`OrbitControls`** — Mouse (drag-orbit, wheel-zoom, right/middle-drag-pan) and touch
  (one-finger orbit, pinch-zoom, two-finger pan) producing a view matrix. `reset()` restores the
  default framing.

- **`App` / `main`** — Composition root (constructor DI of all modules). Runs the
  `requestAnimationFrame` loop: detect → skin → render. Surfaces webcam/GL errors to a DOM banner.

---

## 5. Implementation Phases

### Phase 1: Foundation
1. Scaffold Vite + TypeScript project; `tsconfig.json` with `strict: true`, ESNext modules.
2. Add `index.html` with a single full-window `<canvas>`.
3. Configure `.gitignore` (`.env`, `.env.local`, `.env*.local`).
4. Implement `math/Vec3.ts`, `math/Mat4.ts`, `math/Quat.ts` with the operations needed downstream
   (perspective, lookAt, multiply, fromQuat, normalize, slerp, etc.).
5. Acquire the WebGL2 context, handle context-creation failure (`WebGLError`), and implement
   canvas resize + device-pixel-ratio handling. Render a cleared frame to prove the pipeline.

**End of Phase Expectations:**
1. Create `docs/plans/phase1.md` documenting what was implemented.
2. Run: `tsc --noEmit` and `npm run build`.
3. Stop here. Do not start with the next phase.

### Phase 2: Tracking
1. Implement `camera/Webcam.ts`: `getUserMedia`, hidden `<video>`, permission/error handling,
   readiness signal. Confirm the camera image is **not** rendered anywhere.
2. Bundle MediaPipe WASM + `hand_landmarker.task` into `public/models/`.
3. Implement `tracking/HandTracker.ts`: `FilesetResolver` + `HandLandmarker` (`numHands: 2`,
   world landmarks, GPU delegate w/ CPU fallback), loading strictly from local assets.
4. Implement `tracking/HandTopology.ts` (connections + `Bone[]`).
5. Per frame, produce `HandFrame[]` (21 world + image landmarks, handedness, score). Log to verify.

**End of Phase Expectations:**
1. Create `docs/plans/phase2.md` documenting what was implemented.
2. Run: `tsc --noEmit` and `npm run build`.
3. Stop here. Do not start with the next phase.

### Phase 3: Mesh Generation
1. Implement `mesh/HandMeshGenerator.ts`: build a watertight mesh from the bone graph
   (per-bone tube segments, blended joints, palm surface, capped tips).
2. Compute per-vertex bone indices + normalized weights (≤4 influences) via distance falloff.
3. Output `MeshData` (positions, normals, boneIndices, boneWeights, indices, boneCount).
4. Establish a bind pose (rest landmark configuration) for skinning to reference later.

**End of Phase Expectations:**
1. Create `docs/plans/phase3.md` documenting what was implemented.
2. Run: `tsc --noEmit` and `npm run build`.
3. Stop here. Do not start with the next phase.

### Phase 4: Skinning & Rendering
1. Author `shaders/hand.vert.glsl` (GPU vertex-shader skinning via bone matrices — uniform array
   or bone-matrix texture) and `shaders/hand.frag.glsl` (simple lit shading).
2. Implement `render/ShaderProgram.ts` and extend `WebGL2Renderer.ts` to upload `MeshData` to a
   VAO/VBO/IBO and draw.
3. Implement `skinning/Skinner.ts`: per-frame bone matrices from `HandFrame` world landmarks
   relative to bind pose.
4. Wire the `App` loop: detect → skin → render. The mesh tracks the hand; only the mesh is drawn.

```
+-----------------------------------------------------+
|  canvas (WebGL2)                                    |
|                                                    |
|              ____                                   |
|             /    \      <- procedural skinned       |
|            | mesh |        hand mesh, lit           |
|             \____/                                  |
|                                                    |
|  (camera feed hidden — never drawn here)            |
+-----------------------------------------------------+
```

**End of Phase Expectations:**
1. Create `docs/plans/phase4.md` documenting what was implemented.
2. Run: `tsc --noEmit` and `npm run build`.
3. Stop here. Do not start with the next phase.

### Phase 5: Controls & Polish
1. Implement `controls/OrbitControls.ts`: mouse + touch orbit/zoom/pan, with `reset()`.
2. Support two hands simultaneously, each with correct left/right handedness and its own mesh.
3. Performance pass: minimize per-frame allocations, reuse buffers/typed arrays, ensure stable
   30–60 FPS; add an optional FPS readout.
4. Final correctness/error UX pass (webcam denial banner, GL failure messaging).

**End of Phase Expectations:**
1. Create `docs/plans/phase5.md` documenting what was implemented.
2. Run: `tsc --noEmit` and `npm run build`.
3. Stop here.

---

## 6. Critical Files

### Phase 1
| File | Action |
|------|--------|
| `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore` | Create |
| `src/math/Vec3.ts`, `src/math/Mat4.ts`, `src/math/Quat.ts` | Create |
| `src/render/WebGL2Renderer.ts`, `src/errors/WebGLError.ts`, `src/main.ts` | Create |

### Phase 2
| File | Action |
|------|--------|
| `src/camera/Webcam.ts`, `src/errors/WebcamError.ts` | Create |
| `src/tracking/HandTracker.ts`, `src/tracking/HandTopology.ts`, `src/tracking/HandFrame.ts`, `src/tracking/HandLandmark.ts`, `src/tracking/Bone.ts` | Create |
| `public/models/hand_landmarker.task`, `public/models/wasm/*` | Add (bundled assets) |

### Phase 3
| File | Action |
|------|--------|
| `src/mesh/HandMeshGenerator.ts`, `src/mesh/MeshData.ts` | Create |

### Phase 4
| File | Action |
|------|--------|
| `src/render/shaders/hand.vert.glsl`, `src/render/shaders/hand.frag.glsl` | Create |
| `src/render/ShaderProgram.ts`, `src/render/RenderHand.ts`, `src/skinning/Skinner.ts` | Create |
| `src/render/WebGL2Renderer.ts`, `src/App.ts`, `src/main.ts` | Modify |

### Phase 5
| File | Action |
|------|--------|
| `src/controls/OrbitControls.ts` | Create |
| `src/App.ts`, `src/render/WebGL2Renderer.ts`, `src/skinning/Skinner.ts` | Modify |

---

## 7. Task Checklist

### Phase 1 — Foundation
- [ ] Vite + TS scaffold, `tsconfig` strict, `index.html` canvas
- [ ] `.gitignore` with `.env*`
- [ ] `Vec3`, `Mat4`, `Quat` utilities
- [ ] WebGL2 context + resize/DPR + cleared frame
- [ ] `docs/plans/phase1.md`; run `tsc --noEmit` + `npm run build`

### Phase 2 — Tracking
- [ ] `Webcam` with hidden video + error handling (no camera render)
- [ ] Bundle MediaPipe WASM + model locally
- [ ] `HandTracker` (numHands: 2, world landmarks, GPU/CPU fallback)
- [ ] `HandTopology` connections + bone graph
- [ ] Per-frame `HandFrame[]` with handedness
- [ ] `docs/plans/phase2.md`; run `tsc --noEmit` + `npm run build`

### Phase 3 — Mesh Generation
- [ ] Watertight procedural mesh from bone graph
- [ ] Per-vertex bone indices + normalized weights (≤4)
- [ ] `MeshData` output + bind pose
- [ ] `docs/plans/phase3.md`; run `tsc --noEmit` + `npm run build`

### Phase 4 — Skinning & Rendering
- [ ] Skinning vertex shader + lit fragment shader
- [ ] `ShaderProgram` + VAO/VBO/IBO upload + draw
- [ ] `Skinner` per-frame bone matrices
- [ ] `App` loop: detect → skin → render (mesh only)
- [ ] `docs/plans/phase4.md`; run `tsc --noEmit` + `npm run build`

### Phase 5 — Controls & Polish
- [ ] `OrbitControls` (mouse + touch) + reset
- [ ] Two-hand support with correct handedness
- [ ] FPS/perf tuning (30–60 FPS, minimal allocations)
- [ ] Error UX (webcam/GL banners)
- [ ] `docs/plans/phase5.md`; run `tsc --noEmit` + `npm run build`

---

## 8. Verification Steps

1. **Build & types:** `tsc --noEmit` passes with no errors; `npm run build` produces a static
   bundle in `dist/` deployable to any static host.
2. **Run:** `npm run dev`, open the app, grant webcam permission. Confirm the camera image is
   **not** displayed anywhere on the page.
3. **Tracking:** Move one hand in view — the procedural mesh appears and follows fingers/joints in
   real time.
4. **Two hands:** Show both hands — two meshes render with correct left/right handedness.
5. **Controls:** Orbit (drag), zoom (wheel/pinch), pan (right/middle-drag or two-finger), and
   `reset` all work via mouse and touch.
6. **Performance:** Sustained 30–60 FPS; no growing memory/allocation churn over time.
7. **Privacy/offline:** With dev tools' Network tab open, confirm no external requests for model
   or WASM assets and no transmission of camera/landmark data.

---

## Related Documents
- [`docs/PROJECT_PLAN.md`](./PROJECT_PLAN.md) — source project plan
- [`.claude/rules/typescript.md`](../.claude/rules/typescript.md) — TypeScript code quality rules
- [`.claude/rules/security.md`](../.claude/rules/security.md) — security rules
- MediaPipe Tasks Vision `HandLandmarker` documentation (consulted during implementation)
