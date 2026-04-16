uniform float vTime;
uniform vec3 color;
uniform float opacity;
varying vec2 vUv;
uniform float random;
uniform float speed;
uniform float noiseScale;
uniform float detailScale;
uniform float noiseStrength;
uniform float flowJitter;

#define PI 3.141592654

vec2 hash22(vec2 p) {
  p = vec2(
    dot(p, vec2(127.1, 311.7)),
    dot(p, vec2(269.5, 183.3))
  );
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

float simplex_noise(vec2 p) {
  const float K1 = 0.366025404;
  const float K2 = 0.211324865;
  vec2 i = floor(p + (p.x + p.y) * K1);
  vec2 a = p - (i - (i.x + i.y) * K2);
  vec2 o = (a.x < a.y) ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
  vec2 b = a - o + K2;
  vec2 c = a - 1.0 + 2.0 * K2;
  vec3 h = max(0.5 - vec3(dot(a, a), dot(b, b), dot(c, c)), 0.0);
  vec3 n = h * h * h * h * vec3(
    dot(a, hash22(i)),
    dot(b, hash22(i + o)),
    dot(c, hash22(i + 1.0))
  );
  return dot(vec3(70.0), n);
}

float fbm(vec2 p) {
  float res = 0.0;
  float fre = 1.0;
  float amp = 1.0;

  for (int i = 0; i < 3; i++) {
    res += amp * simplex_noise(p * fre);
    fre *= 1.5;
    amp *= 0.45;
  }

  return res;
}

vec3 remapColor(float r) {
  vec3 color0 = color * 0.38;
  vec3 color1 = color * 0.7;
  vec3 color2 = color * 1.15;
  vec3 color3 = color * 0.88;
  float step1 = 0.1;
  float step2 = step1 + 0.2;
  float step3 = step2 + 0.3;
  float f1 = smoothstep(0.0, step1, r);
  float f2 = smoothstep(step1, step2, r);
  float f3 = smoothstep(step2, step3, r);
  float f4 = smoothstep(step3, 1.0, r);

  vec3 res = color0;
  res += (color1 - color0) * f1;
  res += (color2 - color1) * f2;
  res += (color3 - color2) * f3;
  res += -color3 * f4;
  return res;
}

vec3 drawFlameStream(vec2 uv, float timeShift) {
  vec2 coord = vec2(vUv.x - 0.08, (uv.y - 0.5) * 1.0);
  coord.x *= 1.15;
  coord.y *= 0.95;

  // Rotate the flame logic so the stream stretches along +X.
  vec2 flowCoord = vec2(coord.y, coord.x);
  float r = length(flowCoord);
  float angle = 0.5 * atan(flowCoord.y, flowCoord.x) + 0.25 * PI;
  float trace = r * (1.0 - 0.995 * sin(angle)) * 230.0;
  vec2 c1 = flowCoord * (8.5 * noiseScale) + vec2(random * 5.3, -timeShift * 0.85 * flowJitter);
  trace += 0.055 * noiseStrength * smoothstep(-0.05, 0.45, flowCoord.y) * fbm(c1);
  vec2 c2 = flowCoord * (4.0 * detailScale) + vec2(random * 11.7, -0.45 * timeShift * flowJitter);
  float flicker = 1.0 + 0.3 * noiseStrength * fbm(c2);

  return remapColor(trace) * flicker * smoothstep(-0.08, 1.1, flowCoord.y);
}

void main() {
  float time = (-vTime) * speed * 8.0;
  float centeredY = abs(vUv.y - 0.5);
  float sideMask = smoothstep(0.56, 0.0, centeredY);
  float headFade = smoothstep(0.0, 0.04, vUv.x);
  float tailFade = smoothstep(1.0, 0.6, vUv.x);

  vec3 streamColor = drawFlameStream(vUv, time);
  float brightness = dot(streamColor, vec3(0.299, 0.587, 0.114));
  float turbulence = 0.9 + 0.1 * fbm(
    vec2(
      vUv.x * (5.0 * detailScale) - time * 0.06 * flowJitter,
      centeredY * (6.0 * noiseScale) + random * 3.0
    )
  );
  float bodyFill = smoothstep(0.62, 0.06, centeredY) * headFade * tailFade;
  float finalAlpha = (smoothstep(0.0, 0.16, brightness) * 0.78 + bodyFill * 0.4) * sideMask * turbulence * opacity;
  vec3 finalColor = (streamColor + color * bodyFill * 0.18) * sideMask * headFade * tailFade;
  gl_FragColor = vec4(finalColor, finalAlpha);
}
