# CLAUDE.md

Browser hand-tracking mesh renderer: webcam → MediaPipe 21-landmark hand skeleton → procedurally
generated, GPU-skinned 3D hand mesh drawn in **raw WebGL2**. Fully client-side, no backend, target
30–60 FPS. The camera image is never shown or transmitted — only the generated mesh is rendered.

## Commands
```bash
npm run dev        # Vite dev server; open printed URL, allow camera
npm run build      # tsc --noEmit type-check + vite build → dist/
npm run preview    # serve the production build
npm run typecheck  # type-check only (no emit)
```
No test runner is configured. `npm run build` (type-check + bundle) is the gate before pushing.

## Structure
```
src/
  math/        self-contained Vec3 / Mat4 / Quat (no gl-matrix)
  camera/      Webcam — getUserMedia capture into a hidden, never-rendered <video>
  tracking/    HandTracker (MediaPipe wrapper) + landmark/bone/topology types
  mesh/        RestPose + HandMeshGenerator (procedural geometry, bone weights)
  skinning/    Skinner — per-frame bone matrices
  render/      WebGL2Renderer, ShaderProgram, RenderHand, shaders/*.glsl
  controls/    OrbitControls — orbit/zoom/pan, mouse + touch
  errors/      typed WebGLError / WebcamError
  App.ts       orchestration + render loop;  main.ts  entry point
public/models/ bundled MediaPipe WASM runtime + hand_landmarker.task
docs/          PROJECT_PLAN, IMPLEMENTATION_PLAN, plans/phaseN.md
```

## Conventions
- Follow `.claude/rules/typescript.md` and `.claude/rules/security.md`. **Ignore `react.md`** — this
  is not a React app (raw WebGL2 + DOM, no JSX/hooks).
- Arrow functions only, never the `function` keyword. No `any`; explicit return types on public APIs.
- One exported entity per file; filename matches the export (PascalCase class/type, kebab-case utils).
  No `I` prefix on interfaces. JSDoc on interfaces and their properties.
- Imports grouped `// Third-party` then `// Local`, alphabetized, single quotes.
- GLSL lives in `src/render/shaders/*.glsl`, imported as strings — keep shaders out of `.ts` literals.

## Never do
- **Never display or transmit the camera feed.** The `<video>` stays hidden; only the mesh is drawn.
  No frame upload, no analytics with image data — privacy is the product.
- **Never add a 3D framework or `gl-matrix`.** Raw WebGL2 + the in-repo `math/` utilities only.
- **Never introduce runtime CDN/network calls.** MediaPipe WASM + model load from `public/models/`.
- **Never commit `package-lock.json` with `repo.inform-software.com` URLs.** The internal Artifactory
  is unreachable from CI — `resolved` URLs must stay `registry.npmjs.org` (see Build/CI below).
- **Never read or print `.env*` files** (security.md Rule 11).

## Architecture decisions (rationale)
- **Raw WebGL2, no framework** — the project's purpose is a clean reference of MediaPipe landmarks
  driving a custom skinned mesh; a framework would hide exactly what it means to demonstrate.
- **Self-contained math** — zero runtime deps keeps the bundle small and the skinning math auditable.
- **Procedural mesh from bone topology** — no external 3D assets; the hand is generated from the
  21-landmark graph with computed bone weights, so it ships self-contained.
- **GPU vertex-shader skinning** — deforming in the vertex shader keeps the per-frame CPU cost flat
  and holds 30–60 FPS for one or two hands.
- **Bundled MediaPipe assets + `base: './'` in `vite.config.ts`** — relative asset paths and local
  WASM/model make the static `dist/` deployable to any host/sub-path with no external dependency.

## Build / CI
- Deploys to GitHub Pages via `.github/workflows/deploy.yml` on push to `main`; live at
  https://chili6666.github.io/mesh-it/ (Pages source must be set to "GitHub Actions").
- The lockfile is pinned to public npm so CI runners can install. A local `npm install` (against the
  corporate Artifactory) may rewrite `resolved` URLs back to `repo.inform-software.com`; if so, run:
  `sed -i 's#https://repo.inform-software.com/artifactory/api/npm/npmjs/#https://registry.npmjs.org/#g' package-lock.json`
  Do **not** commit an `.npmrc` pointing at public npm — it breaks local installs behind the proxy.
