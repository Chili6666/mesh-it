# Phase 5 — Controls & Polish

Status: **Complete**

## What was implemented

### Orbit / zoom / pan camera (`src/controls/OrbitControls.ts`)
- Unified **Pointer Events** for mouse + touch:
  - **Mouse**: left-drag orbits, wheel zooms, right/middle-drag (or Shift+drag) pans.
  - **Touch**: one finger orbits, two fingers pinch-zoom and pan.
- **Reset**: double-click or the `R` key restores the default view.
- Spherical camera around a pan-able target; distance clamped to `[0.1, 3]`, elevation clamped to
  ±1.4 rad to avoid pole flips. At the default azimuth/elevation it reproduces the Phase 4 framing
  exactly (eye `(0,0,0.45)`, up `(0,−1,0)`), so nothing jumps when the app starts.
- All hot-path math reuses internal arrays (no per-event allocation except transient pinch reads);
  `dispose()` detaches every listener.

### Dynamic camera integration
- `WebGL2Renderer` no longer owns a fixed camera. `beginFrame(view, eye)` now takes the view matrix
  and eye position each frame; the App feeds them from `OrbitControls`.

### FPS readout + controls hint
- `#fps` overlay (top-right) updated every 500 ms from the RAF timestamp.
- `#hint` overlay (bottom-left) documents the controls. Both are `pointer-events: none` so they
  never intercept camera drags.

### Two-hand handedness
- Both hands already render simultaneously; each mesh is shaped entirely by **its own** per-bone
  world landmarks, so left and right hands come out correctly **without** mirroring the rest mesh —
  the thumb/finger capsules follow whichever hand's joints drive them. (Skinning uses proper
  rotations + positive uniform scale, so no reflection artifacts.) MediaPipe's occasional duplicate
  `Left/Right` label does not affect rendering, since labels aren't used for geometry.

### Performance
- Per-frame allocations are confined to MediaPipe's own result objects (unavoidable) and the
  reused skinner/controls buffers. The render loop itself allocates nothing.

## Conventions followed
Arrow functions, explicit return types, JSDoc, one export per file, DI (canvas into controls),
named constants for every sensitivity/limit, `import type` for type-only imports.

## Verification
| Check | Command | Result |
|-------|---------|--------|
| Type-check | `tsc --noEmit` | ✅ exit 0 |
| Production build | `vite build` | ✅ 21 modules, ~800ms |
| Dev run | `npm run dev` | Orbit/zoom/pan work via mouse + touch; double-click/R resets; FPS shown; two hands track independently; camera image never shown |

## Manual checks to confirm in-browser
1. Left-drag orbits the hand(s); wheel zooms; right-drag pans; double-click or `R` resets.
2. On a touch device: one finger orbits, pinch zooms/pans.
3. Both hands render and track at once; FPS readout sits in the 30–60 range.

## Tunable knobs
- Camera feel: `ORBIT_SPEED`, `PAN_SPEED`, `ZOOM_SPEED`, `MIN/MAX_DISTANCE`, `MAX_ELEVATION`
  in `OrbitControls.ts`.
- Hand placement spread: `HAND_SPREAD_X` / `HAND_SPREAD_Y` in `App.ts`.
- If orbit pitch/yaw direction feels inverted, flip the signs in `OrbitControls.orbit()`.

## Project status
All five planned phases are complete: Foundation → Tracking → Mesh Generation → Skinning &
Rendering → Controls & Polish. The app is a fully client-side, install-free WebGL2 hand-mesh
renderer with the camera image never displayed.
