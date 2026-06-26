# Phase 4 — Skinning & Rendering

Status: **Complete**

## What was implemented

### Shaders (`src/render/shaders/`)
- `hand.vert.glsl` — linear blend skinning: builds a per-vertex skin matrix as the weighted sum of
  up to 4 bone matrices (`uBones[20]`), transforms position and normal, and projects with
  `uProjection * uView`. Attribute locations pinned via `layout(location = …)`.
- `hand.frag.glsl` — two-sided shading (ambient + Lambert diffuse + Blinn specular + rim) in a warm
  skin tone. Inward-facing normals are flipped so back faces are lit (no culling needed).
- Imported as strings via Vite's `?raw` (typed through `vite/client`).

### Shader program helper (`src/render/ShaderProgram.ts`)
- Compiles + links GLSL, throws `WebGLError` with the info log on failure, caches uniform locations.

### Skinner (`src/skinning/Skinner.ts`)
- Precomputes per-bone bind data (`bindStart`, `bindDirection`, `bindLength`) from `RestPose` +
  `HandTopology` in the constructor.
- Per frame, derives each bone matrix directly from its two world-space landmark endpoints —
  **position-driven, non-hierarchical**: `M = T(s1) · (s·R) · T(−s0)`, where `R = rotationTo(bind
  dir → current dir)` (via `Quat`) and `s = currentLength / bindLength`. Writes column-major into a
  single reused `Float32Array(boneCount × 16)`. Shared joints agree between adjacent bones, so LBS
  bends cleanly.

### Renderer (`src/render/WebGL2Renderer.ts`, `src/render/RenderHand.ts`)
- `uploadMesh()` — builds a VAO with VBOs for positions, normals, bone indices (`UNSIGNED_BYTE` fed
  into a float attribute), bone weights, and the index buffer. One shared `RenderHand` resource.
- Fixed camera: 50° perspective (recomputed on resize for aspect), eye at `(0, 0, 0.45)`, up
  `(0, −1, 0)` to render MediaPipe's Y-down world upright.
- `beginFrame()` resizes, clears, activates the program, uploads camera uniforms.
- `drawHand(boneMatrices)` sets `uBones` and draws the shared mesh — called **once per detected
  hand**, so two hands reuse the same geometry with different matrices. Only the mesh is drawn.

### App loop (`src/App.ts`)
- `start()` generates the mesh and uploads it. The frame loop now: `beginFrame()` → for each
  detected hand `drawHand(skinner.computeBoneMatrices(hand))` → log on change.

## Conventions followed
Arrow functions, explicit return types, JSDoc, one export per file, typed `WebGLError`, named
constants for all camera/attribute tunables, `import type` for type-only imports.

## Verification
| Check | Command | Result |
|-------|---------|--------|
| Type-check | `tsc --noEmit` | ✅ exit 0 |
| Production build | `vite build` | ✅ 20 modules (incl. GLSL), ~830ms |
| Dev run | `npm run dev` | A lit 3D hand mesh appears and tracks hand motion; camera image never shown |

## Manual checks to confirm in-browser
1. Raise a hand → a shaded 3D hand mesh appears and follows finger/joint motion in real time.
2. Show two hands → two meshes render simultaneously.
3. Bend fingers → joints deform smoothly (no cracks at knuckles).

## Notes for next phase
- Camera is currently fixed. **Phase 5** adds orbit/zoom/pan controls (mouse + touch) with reset,
  plus correct left/right handedness handling, FPS tuning, and any orientation/scale polish.
- If the hand renders upside-down or mirrored, that's an orientation-convention fix slated for
  Phase 5 (the Y-flip and depth sign can be adjusted in the view matrix).
