uniform vec3 iResolution;
uniform float iTime;
uniform float flameIntensity;
uniform float flameOpacity;
uniform float flameForkLength;
varying vec2 vUv;

float mask(vec2 uv, float radius, float heightScale) {
    uv = vec2(uv.x - 0.5, uv.y - 0.5);
    float dx = uv.x * (0.72 / max(heightScale, 0.001));
    float dy = uv.y * 0.15 + 0.1;
    return (radius * radius) / (dx * dx + dy * dy);
}

float random(vec2 uv) {
    return fract(sin(dot(vec2(100.0, 213.0), uv)) * 3141.0);
}

float value_noise(vec2 uv) {
    vec2 i = floor(uv);
    vec2 f = fract(uv);
    f = f * f * (3.0 - 2.0 * f);

    float b = mix(random(i), random(i + vec2(1.0, 0.0)), f.x);
    float t = mix(random(i + vec2(0.0, 1.0)), random(i + vec2(1.0)), f.x);
    return mix(b, t, f.y);
}

float noise(vec2 uv) {
    float n = value_noise(uv);
    n += value_noise(uv * 2.0) * 0.5;
    n += value_noise(uv * 4.0) * 0.25;
    n += value_noise(uv * 8.0) * 0.125;
    n += value_noise(uv * 16.0) * 0.0625;
    return n / 1.9375;
}

float gaussian(float x, float sigma) {
    float s = max(sigma, 0.0001);
    return exp(-(x * x) / (2.0 * s * s));
}

float softMask(float value, float radius, float feather) {
    return 1.0 - smoothstep(radius, radius + feather, value);
}

void main() {
    float x = clamp(vUv.y, 0.0, 1.0);
    float r = (vUv.x - 0.5) * 2.0;
    float ar = abs(r);
    float frontBlend = 1.0 - smoothstep(0.22, 0.42, x);

    float midBlend = smoothstep(0.14, 0.82, x) * (1.0 - smoothstep(0.72, 0.98, x));
    float edgeNoise = (noise(vec2(vUv.x * 5.4 + 11.0, x * 2.1 - iTime * 0.18)) - 0.5) * 0.075 * midBlend;
    float bodyNoise = (noise(vec2(vUv.x * 3.6 - 9.0, x * 1.5 - iTime * 0.12)) - 0.5) * 0.05 * midBlend;
    r += edgeNoise;
    ar = abs(r);

    float taper = pow(x, 0.84);
    float outerRadius = mix(0.52, 0.02, taper);
    float bodyRadius = mix(0.34, 0.012, pow(x, 0.9));
    float coreRadius = mix(0.22, 0.006, pow(x, 0.92));

    float bodyCone = softMask(ar, bodyRadius, 0.18 * (1.0 - x) + 0.05 + midBlend * 0.04);
    float coreCone = softMask(ar, coreRadius, 0.11 * (1.0 - x) + 0.02 + midBlend * 0.016);
    float haloCone = gaussian(ar, outerRadius * 0.9 + 0.04) * pow(1.0 - x, 0.56);

    float foreconeEnd = flameForkLength;
    float foreconeBlend = 1.0 - smoothstep(0.0, foreconeEnd, x);
    float foreconeT = smoothstep(0.0, foreconeEnd + 0.04, x);
    float foreconeRadius = mix(0.34, bodyRadius * 0.92, foreconeT);
    float foreconeFeather = mix(0.12, 0.045, foreconeT);
    float foreconeCone = softMask(ar, foreconeRadius, foreconeFeather) * foreconeBlend;
    float foreconeGlow = gaussian(ar, foreconeRadius * 1.12 + 0.03) * foreconeBlend;

    vec2 flowUv = vec2(vUv.x * 9.5, x * 1.45 - iTime * 0.7);
    float noiseValue = noise(flowUv);
    float noiseFine = noise(vec2(vUv.x * 15.0 + 7.0, x * 2.2 - iTime * 0.35));

    float baseMask = min(mask(vec2(vUv.x, x), 0.15, 1.0), 1.45);
    float densityThreshold = 0.1;
    float flowIntensity = max(0.0, (noiseValue - densityThreshold) * (baseMask - 0.5));

    float intakeWarp = (noise(vec2(vUv.x * 3.0 + 17.0, x * 1.6 - iTime * 0.1)) - 0.5) * 0.025;
    float intakeEnvelope = smoothstep(-0.06, 0.16, x + intakeWarp);
    intakeEnvelope = intakeEnvelope * intakeEnvelope * (3.0 - 2.0 * intakeEnvelope);
    intakeEnvelope = pow(intakeEnvelope, 0.9);

    float tailWarp = (noise(vec2(vUv.x * 3.5, x * 2.0 - iTime * 0.15)) - 0.5) * 0.04;
    float tailT = smoothstep(0.68, 0.98, x + tailWarp);
    float tailEnvelope = 1.0 - tailT;
    tailEnvelope = tailEnvelope * tailEnvelope * (3.0 - 2.0 * tailEnvelope);

    float tipFade = 1.0 - smoothstep(0.1, 1.0, x);
    tipFade *= tipFade;

    flowIntensity *= intakeEnvelope * tailEnvelope;
    flowIntensity = mix(flowIntensity, pow(max(flowIntensity, 0.0), 0.72), 0.75);

    float bodyDensity = smoothstep(0.22, 0.7, flowIntensity);
    float bodyBreakup = smoothstep(0.34, 0.8, noiseFine);
    float bodyTexture = mix(bodyDensity, bodyBreakup, 0.32);
    bodyTexture = mix(bodyTexture, flowIntensity, 0.24);
    float midPlateau = smoothstep(0.1, 0.24, x) * (1.0 - smoothstep(0.56, 0.82, x));
    bodyTexture = mix(bodyTexture, 0.7, midPlateau * 0.72);

    float mainFlameMask = 1.0;
    float inletBoost = smoothstep(0.015, 0.09, x) * (1.0 - smoothstep(0.18, 0.34, x));
    float coreFlow = coreCone * (0.52 + bodyTexture * 1.0 + inletBoost * 0.55) * mainFlameMask;
    float bodyFlow = bodyCone * (0.16 + bodyTexture * 0.66 + inletBoost * 0.34 + bodyNoise * mix(0.18, 0.04, midPlateau)) * mainFlameMask;
    float haloFlow = haloCone * (0.11 + bodyTexture * 0.56 + bodyNoise * mix(0.12, 0.03, midPlateau)) * mainFlameMask;

    float frontMerge = smoothstep(0.0, 0.12, x);
    frontMerge = mix(frontMerge, 1.0, 1.0 - frontBlend * 0.55);
    bodyFlow *= frontMerge;
    coreFlow *= mix(frontMerge, 1.0, 0.35);

    float foreconeSoftMix = mix(1.0, 0.72, frontBlend);
    float baseCore = max(coreFlow * 0.52, foreconeCone * (0.28 + noiseFine * 0.08 + inletBoost * 0.1) * foreconeSoftMix);
    float highlightX = clamp(x - 0.1, 0.0, 1.0);
    float highlightBodyRadius = mix(0.34, 0.012, pow(highlightX, 0.9));
    float highlightCoreRadius = mix(0.22, 0.006, pow(highlightX, 0.92));
    float highlightCoreCone = softMask(ar, highlightCoreRadius, 0.11 * (1.0 - highlightX) + 0.02 + midBlend * 0.016);
    float highlightForeconeBlend = 1.0 - smoothstep(0.0, foreconeEnd, highlightX);
    float highlightForeconeT = smoothstep(0.0, foreconeEnd + 0.04, highlightX);
    float highlightForeconeRadius = mix(0.34, highlightBodyRadius * 0.92, highlightForeconeT);
    float highlightForeconeFeather = mix(0.12, 0.045, highlightForeconeT);
    float highlightForeconeCone = softMask(ar, highlightForeconeRadius, highlightForeconeFeather) * highlightForeconeBlend;
    float highlightFrontBlend = 1.0 - smoothstep(0.22, 0.42, highlightX);
    float highlightSoftMix = mix(1.0, 0.72, highlightFrontBlend);
    float highlightAxialFade = smoothstep(-0.01, 0.06, highlightX) * (1.0 - smoothstep(0.68, 0.96, highlightX));
    float highlightRadialFade = gaussian(ar, highlightCoreRadius * 1.22 + 0.055);
    float highlightMask = max(
        highlightCoreCone * (0.42 + bodyTexture * 0.16 + inletBoost * 0.28),
        highlightForeconeCone * (0.56 + noiseFine * 0.03 + inletBoost * 0.22) * highlightSoftMix
    );
    highlightMask *= gaussian(ar, highlightCoreRadius * 1.45 + 0.04);
    highlightMask *= mix(0.72, 1.0, highlightRadialFade) * highlightAxialFade;

    float inletHaloFade = smoothstep(-0.06, 0.16, x + intakeWarp * 0.45);
    float whiteBody = max(bodyFlow * 0.32, gaussian(ar, bodyRadius * 0.76 + 0.03) * tailEnvelope * (0.12 + inletBoost * 0.14) * mainFlameMask);
    whiteBody += bodyCone * midPlateau * 0.12 * mainFlameMask;
    float blueHalo = (max(haloFlow - whiteBody * 0.28, 0.0) + foreconeGlow * 0.045 * foreconeSoftMix) * inletHaloFade;
    float blueBody = haloCone * tailEnvelope * (0.12 + bodyTexture * 0.52) * mainFlameMask * inletHaloFade;
    float amberNeck = gaussian(ar, 0.16) * foreconeBlend * smoothstep(0.0, 0.03, x) * 0.18;

    vec3 highlightColor = vec3(1.82, 1.88, 1.98);
    vec3 coreColor = vec3(0.88, 0.96, 1.12);
    vec3 bodyColor = vec3(0.72, 0.82, 1.02);
    vec3 haloColor = vec3(0.16, 0.56, 1.28);
    vec3 trailColor = vec3(0.22, 0.44, 0.9);
    vec3 amberColor = vec3(1.22, 0.86, 0.66);

    vec3 baseFlame = coreColor * baseCore * 0.72
               + bodyColor * whiteBody * 0.92
               + haloColor * blueHalo * 1.08
               + trailColor * blueBody * 0.68
               + amberColor * amberNeck * 0.72;
    vec3 highlightFlame = highlightColor * highlightMask * 0.76;
    vec3 flame = baseFlame + highlightFlame;
    flame += vec3(0.18, 0.24, 0.34) * bodyCone * inletBoost * 0.6;

    float baseAlpha = clamp(
        baseCore * 0.34 +
        whiteBody * 0.5 +
        blueHalo * 0.58 +
        blueBody * 0.32 +
        amberNeck * 0.1,
        0.0,
        1.0
    );
    float highlightAlpha = clamp(highlightMask * 0.24, 0.0, 0.28);
    float alpha = clamp(baseAlpha + highlightAlpha, 0.0, 1.0);

    float leftEdgeFade = smoothstep(-0.12, 0.18, x + intakeWarp * 0.6);
    leftEdgeFade = leftEdgeFade * leftEdgeFade * (3.0 - 2.0 * leftEdgeFade);
    alpha *= flameOpacity * tipFade * leftEdgeFade;
    flame *= flameIntensity * alpha;

    if (alpha < 0.01) discard;

    gl_FragColor = vec4(flame, alpha);
}
