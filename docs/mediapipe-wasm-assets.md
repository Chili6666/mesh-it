# MediaPipe WASM Assets (`public/models/wasm/`)

This note explains what lives in `public/models/wasm/`, where it comes from, and how it is loaded.
It exists because the folder is easy to misread: the `.js` files look like source we author and
compile into the `.wasm` files. **That is not what is happening** — see below.

## TL;DR

- These are **prebuilt, third-party artifacts** shipped inside the npm package
  [`@mediapipe/tasks-vision`](https://www.npmjs.com/package/@mediapipe/tasks-vision) (currently
  **v0.10.35**). They are copied verbatim into `public/models/wasm/` so the app loads them from its
  own origin instead of Google's CDN.
- We **do not write or compile** any of these files. Google builds them from MediaPipe's C++ source
  with **[Emscripten](https://emscripten.org/)** (the C/C++ → WebAssembly toolchain).
- The `.js` and `.wasm` files are **siblings**, not source-and-output. Each `.js` is a *loader/glue*
  script; the paired `.wasm` is the compiled engine it instantiates at runtime.

## Folder contents

```
public/models/
  hand_landmarker.task            ~7.8 MB   the trained hand-landmark model (weights + graph)
  wasm/
    vision_wasm_internal.js       ~322 KB   loader — SIMD, single-thread
    vision_wasm_internal.wasm     ~11.1 MB  engine — SIMD, single-thread
    vision_wasm_module_internal.js  ~322 KB loader — SIMD, ES-module variant
    vision_wasm_module_internal.wasm ~11.1 MB engine — SIMD, ES-module variant
    vision_wasm_nosimd_internal.js  ~322 KB loader — no-SIMD fallback
    vision_wasm_nosimd_internal.wasm ~10.5 MB engine — no-SIMD fallback
```

There are **three build variants** of the same engine. MediaPipe's `FilesetResolver` feature-detects
the browser at runtime and picks one:

- **`_internal`** — WebAssembly **SIMD** build (fastest; used by all modern browsers).
- **`_module_internal`** — same SIMD build packaged as an **ES module** for module-context loading.
- **`_nosimd_internal`** — **fallback** for the rare browser without WASM SIMD (smaller `.wasm`
  because it omits SIMD codepaths).

## What each file actually is

### The `.wasm` files — the compiled engine
Binary WebAssembly modules. This is MediaPipe's C++ vision pipeline (the graph runtime that runs the
hand-landmarker model) compiled to WASM. This is where the real work happens: it takes video frames
and produces the 21 hand landmarks. ~11 MB because it embeds the full MediaPipe tasks-vision runtime.

### The `.js` files — the loader / "glue"
Emscripten-generated JavaScript. It is **not** compiled into the `.wasm`; it *loads* the `.wasm`. Its
job:

- fetch and `WebAssembly.instantiate()` the paired `.wasm` binary,
- set up the memory, heap, and the function bridges between JS and the WASM module,
- expose a `ModuleFactory` (an async factory returning the ready module).

You can see its origin in the file header, which documents Emscripten build settings such as
`-sMODULARIZE`, `MINIMAL_RUNTIME`, and the `ModuleFactory` UMD/ES6 export wrapper. These are hallmarks
of Emscripten output — machine-generated, not hand-written.

## Who compiles this, and when

**Google**, on their build infrastructure, as part of releasing `@mediapipe/tasks-vision`. The
Emscripten compile of the C++ sources happens *there*. By the time the package reaches npm, the
`.js` + `.wasm` pairs are finished artifacts. Nothing in this repo compiles them, and `npm run build`
(`tsc --noEmit` + `vite build`) does not touch them — Vite just copies `public/` into `dist/` as-is.

## How the files got into `public/` (and how to refresh them)

They were copied out of the installed package. Verified: the files in `public/models/wasm/` are
byte-for-byte identical (matching SHA-1) to those in
`node_modules/@mediapipe/tasks-vision/wasm/`.

To update after bumping the `@mediapipe/tasks-vision` version, re-copy the folder:

```bash
# from repo root, after `npm install`
cp node_modules/@mediapipe/tasks-vision/wasm/* public/models/wasm/
```

The `hand_landmarker.task` model is fetched separately from Google's model registry and is likewise
bundled locally; it is versioned independently of the WASM runtime.

## How the app loads them

`src/tracking/HandTracker.ts` points MediaPipe at the local copies — **no CDN, no external runtime
fetch** (a hard project rule; see `CLAUDE.md` → "Never introduce runtime CDN/network calls"):

```ts
const WASM_PATH  = `${import.meta.env.BASE_URL}models/wasm`;
const MODEL_PATH = `${import.meta.env.BASE_URL}models/hand_landmarker.task`;

const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
this.landmarker = await HandLandmarker.createFromOptions(fileset, {
  baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
  numHands: 2,
  runningMode: 'VIDEO',
});
```

`FilesetResolver.forVisionTasks(WASM_PATH)` is what scans that directory, feature-detects the browser,
and loads the appropriate `.js` loader + `.wasm` engine variant. `import.meta.env.BASE_URL` keeps the
paths relative so the static `dist/` deploys correctly under the GitHub Pages sub-path.

## Why they're bundled locally instead of using the CDN

- **Privacy / no external dependency** — the app is fully client-side and must not make runtime
  network calls to third parties (`CLAUDE.md`). Bundling the runtime keeps everything on our origin.
- **Deployability** — combined with `base: './'` in `vite.config.ts`, the local WASM + model make the
  static `dist/` deployable to any host or sub-path with zero external calls.

## Practical notes

- **Do not edit these files.** They are generated binaries/glue; hand-edits will be lost on the next
  copy and can corrupt the WASM instantiation. Treat the folder as vendored output.
- **They are large** (~33 MB for the wasm folder + ~7.8 MB model). That is expected — it is the full
  vision runtime. It is served once and cached by the browser.
- **Keep the `.js` and `.wasm` of each variant together.** A loader without its matching engine (or a
  version mismatch) will fail to instantiate.
