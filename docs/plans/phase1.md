# Phase 1 — Foundation

Status: **Complete**

## What was implemented

### Project scaffold
- `package.json` — Vite + TypeScript, `@mediapipe/tasks-vision` declared for later phases.
  Scripts: `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `typecheck`.
- `tsconfig.json` — `strict: true` plus `noUnusedLocals/Parameters`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `isolatedModules`; `noEmit` (Vite handles
  the bundle). Target ES2022, DOM libs.
- `vite.config.ts` — static build, `base: './'` for portable hosting, output to `dist/`, sourcemaps.
- `index.html` — full-window `<canvas id="scene">` + a hidden `#error-banner`. The camera image is
  never placed in the DOM (constraint upheld from the start).
- `.gitignore` — `node_modules/`, `dist/`, and `.env*` (security rule).

### Self-contained math (`src/math/`)
- `Vec3.ts` — `create/copy/set/add/subtract/scale/dot/cross/length/distance/normalize/lerp`.
- `Mat4.ts` — `create/identity/copy/multiply/perspective/lookAt/invert/fromRotationTranslation`
  (column-major, WebGL-ready).
- `Quat.ts` — `create/identity/fromAxisAngle/multiply/normalize/rotationTo/slerp`.
- All `Float32Array`-backed with reusable `out` params to avoid per-frame allocations.
- No external math dependency (constraint upheld).

### WebGL2 context + render loop
- `errors/WebGLError.ts` — typed error class for context/GL failures.
- `render/WebGL2Renderer.ts` — acquires the `webgl2` context (throws `WebGLError` if unsupported),
  enables depth test, manages drawing-buffer sizing against `devicePixelRatio` (capped at 2), and
  clears color+depth each frame.
- `main.ts` — composition root: resolves the canvas, instantiates the renderer (surfacing failures
  to the error banner), and runs a `requestAnimationFrame` loop that resizes + clears.

## Conventions followed
Arrow functions only, explicit return types, JSDoc on public APIs, one export per file, filename
matches export, explicit access modifiers, typed error class, named constants over magic numbers
(per `.claude/rules/typescript.md` and `.claude/rules/security.md`).

## Verification
| Check | Command | Result |
|-------|---------|--------|
| Type-check | `tsc --noEmit` | ✅ exit 0, no errors |
| Production build | `vite build` | ✅ built in ~140ms, 6 modules, `dist/` emitted |
| Dev run | `npm run dev` | Renders a cleared (dark) full-window canvas |

## Notes for next phase
- The renderer exposes `getContext()` so Phase 4's shader/buffer work can reuse the context.
- MediaPipe is installed but not yet wired; Phase 2 adds the webcam + `HandLandmarker` wrapper and
  bundles the WASM/model assets under `public/models/`.
