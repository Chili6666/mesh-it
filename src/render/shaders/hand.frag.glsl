#version 300 es
precision highp float;

in vec3 vNormal;
in vec3 vWorldPos;

uniform vec3 uCameraPos;

out vec4 fragColor;

const vec3 KEY_DIR = normalize(vec3(0.4, 0.9, 0.6));    // main warm light, upper-front
const vec3 FILL_DIR = normalize(vec3(-0.6, 0.2, -0.4)); // dim cool back-fill, opposite side
const vec3 BASE_COLOR = vec3(0.85, 0.55, 0.45);         // warm skin tone
const vec3 KEY_COLOR = vec3(1.0, 0.96, 0.9);            // slightly warm key
const vec3 FILL_COLOR = vec3(0.32, 0.36, 0.46);         // cool fill, lifts shadow side
// Hemisphere ambient: a skylight tint above blending to a warmer bounce below, so no facet
// ever falls to pure black the way a single low ambient term did.
const vec3 SKY_AMBIENT = vec3(0.30, 0.32, 0.40);
const vec3 GROUND_AMBIENT = vec3(0.22, 0.16, 0.14);
const float SPECULAR_POWER = 32.0;
const float SPECULAR_STRENGTH = 0.18;
const float RIM_POWER = 4.0;
const float RIM_STRENGTH = 0.14;

// Half-Lambert wrap: softens the light/dark terminator into the gentle falloff skin has,
// removing the harsh dark blotches a raw max(dot, 0) produces on a rounded surface.
float wrapDiffuse(vec3 n, vec3 l) {
  float d = dot(n, l) * 0.5 + 0.5;
  return d * d;
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(uCameraPos - vWorldPos);
  // Two-sided shading: flip inward-facing normals so back faces are lit too.
  if (dot(n, viewDir) < 0.0) {
    n = -n;
  }

  // Hemisphere ambient term, keyed off how "up" the normal points.
  vec3 ambient = mix(GROUND_AMBIENT, SKY_AMBIENT, n.y * 0.5 + 0.5);

  vec3 diffuse = wrapDiffuse(n, KEY_DIR) * KEY_COLOR + wrapDiffuse(n, FILL_DIR) * FILL_COLOR;

  // Specular only from the key light, tightened so it reads as a soft sheen, not hot spikes.
  vec3 halfVec = normalize(KEY_DIR + viewDir);
  float specular = pow(max(dot(n, halfVec), 0.0), SPECULAR_POWER) * SPECULAR_STRENGTH;

  float rim = pow(1.0 - max(dot(n, viewDir), 0.0), RIM_POWER) * RIM_STRENGTH;

  vec3 color = (ambient + diffuse) * BASE_COLOR + specular * KEY_COLOR + rim * SKY_AMBIENT;
  fragColor = vec4(color, 1.0);
}
