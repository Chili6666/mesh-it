#version 300 es
precision highp float;

in vec3 vNormal;
in vec3 vWorldPos;

uniform vec3 uCameraPos;

out vec4 fragColor;

const vec3 LIGHT_DIR = normalize(vec3(0.4, 0.9, 0.6));
const vec3 BASE_COLOR = vec3(0.85, 0.55, 0.45); // warm skin tone
const vec3 AMBIENT = vec3(0.16, 0.18, 0.24);
const float SPECULAR_POWER = 24.0;
const float SPECULAR_STRENGTH = 0.25;
const float RIM_POWER = 3.0;
const float RIM_STRENGTH = 0.2;

void main() {
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(uCameraPos - vWorldPos);
  // Two-sided shading: flip inward-facing normals so back faces are lit too.
  if (dot(n, viewDir) < 0.0) {
    n = -n;
  }

  float diffuse = max(dot(n, LIGHT_DIR), 0.0);
  vec3 halfVec = normalize(LIGHT_DIR + viewDir);
  float specular = pow(max(dot(n, halfVec), 0.0), SPECULAR_POWER) * SPECULAR_STRENGTH;
  float rim = pow(1.0 - max(dot(n, viewDir), 0.0), RIM_POWER) * RIM_STRENGTH;

  vec3 color = AMBIENT * BASE_COLOR + diffuse * BASE_COLOR + specular + rim;
  fragColor = vec4(color, 1.0);
}
