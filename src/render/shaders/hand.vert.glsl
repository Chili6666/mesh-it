#version 300 es
precision highp float;

// Vertex attributes (locations match RenderAttribLocation in WebGL2Renderer.ts).
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aBoneIndices; // float-encoded bone indices (0..MAX_BONES-1)
layout(location = 3) in vec4 aBoneWeights; // normalized influence weights

const int MAX_BONES = 20;
uniform mat4 uBones[MAX_BONES];
uniform mat4 uView;
uniform mat4 uProjection;
// Per-hand placement offset (world landmarks are hand-centered, so each hand must be positioned
// in the scene from its image-space location).
uniform vec3 uModelOffset;

out vec3 vNormal;
out vec3 vWorldPos;

void main() {
  // Linear blend skinning: weighted sum of the influencing bone matrices.
  mat4 skin =
    aBoneWeights.x * uBones[int(aBoneIndices.x)] +
    aBoneWeights.y * uBones[int(aBoneIndices.y)] +
    aBoneWeights.z * uBones[int(aBoneIndices.z)] +
    aBoneWeights.w * uBones[int(aBoneIndices.w)];

  vec3 worldPos = (skin * vec4(aPosition, 1.0)).xyz + uModelOffset;
  vWorldPos = worldPos;
  // Bones carry uniform scale + rotation, so the upper-left 3x3 transforms normals correctly
  // once renormalized in the fragment shader.
  vNormal = mat3(skin) * aNormal;

  gl_Position = uProjection * uView * vec4(worldPos, 1.0);
}
