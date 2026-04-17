
uniform vec3 iResolution;
uniform float iTime;
uniform vec3 airflowColor;
uniform float airflowOpacity;
uniform float airflowGain;
uniform float airflowDensity;
uniform float airflowSplitStart;
uniform float airflowSplitHeight;
uniform float airflowHeight;
uniform float airflowLength;
uniform float airflowIntakeLength;
uniform float airflowActiveEnd;
varying vec2 vUv;

float mask(vec2 uv, float r, float heightScale)
{
    uv = vec2(uv.x - .5, uv.y - .5);
    vec2 p = vec2(0., 0.);
    float dx = uv.x - p.x;
    float dy = uv.y - p.y;
    dx *= .75 / max(heightScale, 0.001);
    dy *= .15;
    dy += .1;

    return (r * r) / (dx * dx + dy * dy);
}

float random(vec2 uv)
{
    return fract(sin(dot(vec2(100., 213.), uv)) * 3141.);
}

float value_noise(vec2 uv)
{
    vec2 i = floor(uv);
    vec2 f = fract(uv);

    f = f * f * (3. - 2. * f);

    float b = mix(random(i), random(i + vec2(1., 0.)), f.x);
    float t = mix(random(i + vec2(0., 1.)), random(i + vec2(1.)), f.x);

    return mix(b, t, f.y);
}

float noise(vec2 uv)
{
    float n = value_noise(uv);
    n += value_noise(uv * 2.) * 0.5;
    n += value_noise(uv * 4.) * 0.25;
    n += value_noise(uv * 8.) * 0.125;
    n += value_noise(uv * 16.) * 0.0625;

    return n / 1.9375;
}

void main()
{
    vec2 uv = vUv;
    float intakeLength = airflowIntakeLength;
    float coreY = max(0.0, uv.y - intakeLength);
    float activeEnd = airflowActiveEnd * airflowLength;
    float flowX = clamp(coreY / max(activeEnd, 0.001), 0.0, 1.0);
    vec2 nuv3 = vec2(uv.x * 8., coreY - iTime * 0.7);

    float noiseValue = noise(nuv3);
    float maskValue = min(mask(uv, .15, airflowHeight), 1.45);
    float densityThreshold = 0.1 / max(airflowDensity, 0.001);
    float airflowIntensity = max(0.0, (noiseValue - densityThreshold) * (maskValue - 0.5));

    // 在中后段逐渐把中心挖空，让头部气流从单股分为上下两股。
    float splitSpan = intakeLength + activeEnd;
    float splitStartPos = airflowSplitStart * splitSpan;
    float splitWidth = 0.22 * activeEnd;
    float splitProgress = smoothstep(splitStartPos - splitWidth, splitStartPos, uv.y);
    float gapHalfWidth = mix(0.0, airflowSplitHeight, splitProgress);
    float gapSoftness = mix(0.018, 0.045, splitProgress);
    float centerDistance = abs(uv.x - 0.5);
    float splitMask = smoothstep(gapHalfWidth - gapSoftness, gapHalfWidth + gapSoftness, centerDistance);
    airflowIntensity *= mix(1.0, splitMask, splitProgress);

    float intakeFeather = intakeLength;
    float intakeWarp = (noise(vec2(uv.x * 3.0 + 17.0, uv.y * 1.6 - iTime * 0.1)) - 0.5) * 0.03;
    float intakeEnvelope = smoothstep(-0.02, intakeFeather, uv.y + intakeWarp);
    intakeEnvelope = intakeEnvelope * intakeEnvelope * (3.0 - 2.0 * intakeEnvelope);
    intakeEnvelope = pow(intakeEnvelope, 0.7);
    airflowIntensity *= intakeEnvelope;

    float tailFeather = 0.36;
    float tailWarp = (noise(vec2(uv.x * 3.5, uv.y * 2.0 - iTime * 0.15)) - 0.5) * 0.05;
    float tailT = smoothstep(max(0.0, activeEnd - tailFeather), activeEnd + 0.02, coreY + tailWarp);
    float tailEnvelope = 1.0 - tailT;
    tailEnvelope = tailEnvelope * tailEnvelope * (3.0 - 2.0 * tailEnvelope);
    airflowIntensity *= tailEnvelope;

    airflowIntensity *= airflowGain;
    airflowIntensity = mix(airflowIntensity, pow(max(airflowIntensity, 0.0), 0.72), 0.75);

    gl_FragColor = vec4(airflowColor * airflowIntensity, airflowIntensity * airflowOpacity);
}
