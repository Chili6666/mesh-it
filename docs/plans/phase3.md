# Phase 3 — Mesh Generation

Status: **Complete**

## What was implemented

### Bind pose (`src/mesh/RestPose.ts`)
- Canonical rest configuration of all 21 landmarks: a flat, open **right hand** — wrist at the
  origin, fingers along +Y, palm in the XY plane (facing −Z), normalized so wrist→middle-tip ≈ 0.76.
- Per-joint capsule **radii** (thick wrist/palm tapering to thin fingertips), length 21.
- This is the single reference pose both mesh generation (here) and skinning (Phase 4) build from.

### Geometry type (`src/mesh/MeshData.ts`)
- `MeshData` interface: parallel per-vertex arrays — `positions`, `normals` (3 floats each),
  `boneIndices` (`Uint8Array`, 4/vertex), `boneWeights` (`Float32Array`, 4/vertex), the `indices`
  triangle buffer (`Uint16Array`), plus `vertexCount` and `boneCount`.

### Procedural generator (`src/mesh/HandMeshGenerator.ts`)
- Walks `HandTopology.bones` (20 bones) and emits a **tapered capsule** per bone:
  cylindrical body (ring at each end, `RADIAL_SEGMENTS = 8`) + a **hemispherical cap**
  (`CAP_BANDS = 2`) closing each end. Each capsule is individually watertight; the overlapping
  union reads as a solid hand, with thick proximal/palm capsules filling the palm region.
- Builds an orthonormal basis per bone axis; analytic outward **normals** (radial on the body,
  `(v − center)/r` on the caps) so lighting works regardless of triangle winding.
- **Skinning weights**: for every vertex, inverse-squared distance to each bone segment selects the
  top `MAX_INFLUENCES = 4` bones; weights are normalized to sum ≈ 1. Body vertices are dominated by
  their own bone; vertices near a shared joint blend into the adjacent bone, so linear blend
  skinning bends joints smoothly without cracks.

### App wiring
- `App.start()` now generates the mesh once and logs
  `[mesh] generated <V> vertices, <T> triangles, <B> bones`, storing the result in a `meshData`
  field for Phase 4 GPU upload. The render step still only clears the canvas.

## Geometry budget (per hand)
| | Per capsule | × 20 bones |
|--|--|--|
| Vertices | 34 | **680** |
| Triangles | 64 | **1280** |

Well under the `Uint16` index limit (65 535); comfortable for two hands at 60 FPS.

## Conventions followed
Arrow functions only (no `function` keyword), explicit return types, JSDoc, one export per file,
named constants for all tunables (`RADIAL_SEGMENTS`, `CAP_BANDS`, `MAX_INFLUENCES`,
`WEIGHT_EPSILON`, …), `import type` for type-only imports.

## Verification
| Check | Command | Result |
|-------|---------|--------|
| Type-check | `tsc --noEmit` | ✅ exit 0 |
| Production build | `vite build` | ✅ 14 modules, ~800ms |
| Dev run | `npm run dev` | Console logs `[mesh] generated 680 vertices, 1280 triangles, 20 bones` |

## Notes for next phase
- `MeshData` uploads to a VAO/VBO/IBO in Phase 4; `boneIndices`/`boneWeights` feed the skinning
  vertex shader.
- The bind pose lives in `RestPose`; Phase 4's `Skinner` computes each frame's bone matrix as
  `currentBoneTransform × inverse(bindBoneTransform)`, where the bind transform is derived from
  `RestPose.landmarks` + `HandTopology.bones` (same source this mesh was built from).
