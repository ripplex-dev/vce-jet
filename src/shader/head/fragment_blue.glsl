
uniform vec3 iResolution;
uniform float iTime;
uniform vec3 externalAirColor;
uniform float externalAirLength;
uniform float externalAirHeight;
uniform float externalAirOpacity;
uniform float shaftBoundary;
varying vec2 vUv;

float mask(vec2 uv, float r, float heightScale)
{
    uv -= .5;
    vec2 p = vec2(0., 0.);
    float dx = uv.x - p.x;
    float dy = uv.y - p.y;
    dx *= .75;
    dy *= .15 / max(heightScale, 0.001);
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

    return mix(b,t,f.y);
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
    float flowX = uv.y;
    float flowY = uv.x;

    vec2 nuv3 = vec2(uv.x * 8., uv.y - iTime * 0.7);

    // 深蓝色火焰
    vec4 darkBlue = vec4(0.0, 0.1, 0.6, 1.0);
    float noiseValue = noise(nuv3);
    float shaftBoundaryEnd = min(0.98, shaftBoundary + 0.28);
    float maskValue = mask(uv, .15, 1.0);
    float intakeUniformity = 1.0 - smoothstep(max(0.0, shaftBoundary - 0.22), shaftBoundary, flowX);
    float externalHalfHeight = 0.13 * externalAirHeight;
    float externalBandMask = smoothstep(
        externalHalfHeight + 0.035,
        externalHalfHeight - 0.035,
        abs(flowY - 0.5)
    );
    float flatMaskValue = 0.5 + externalBandMask * 1.8;
    float coreTransition = smoothstep(
        max(0.0, shaftBoundary - 0.22),
        shaftBoundary + 0.34,
        flowX
    );
    float uniformBandBlend = intakeUniformity * (1.0 - coreTransition);
    maskValue = mix(maskValue, flatMaskValue, uniformBandBlend);

    // 计算火焰强度
    float flameIntensity = max(0.0, (noiseValue - 0.1) * (maskValue - 0.5));
    float externalFlowIntensity = externalBandMask * (0.62 + 0.04 * noiseValue);
    flameIntensity = mix(externalFlowIntensity, flameIntensity, coreTransition);

    // 最左侧空气尚未碰到中轴，越往右越接近实体轴，中心遮挡才逐渐生效，
    // 让气流从完整吸入逐步过渡为绕轴分流。
    float shaftCore = 1.0 - smoothstep(0.014, 0.085, abs(uv.x - 0.5));
    float shaftInfluence = smoothstep(shaftBoundary, shaftBoundaryEnd, flowX);
    flameIntensity *= 1.0 - shaftCore * shaftInfluence * 0.92;

    // 蓝色气流位于旋转后的平面左侧。这里把左侧过渡区拉宽，并用更柔和的曲线
    // 模拟外界空气被持续吸入时，亮度从左侧远处逐渐汇聚到主气流里的感觉。
    float intakeFade = smoothstep(0.0, externalAirLength, flowX);
    float intakeBase = 0.34 * smoothstep(0.0, min(0.24, externalAirLength * 0.32), flowX);
    float intakeRamp = min(1.0, intakeBase + pow(intakeFade, 1.38));
    float handoffFade = smoothstep(0.84, 0.64, flowX);
    float alpha = smoothstep(0.0, 0.16, flameIntensity) * intakeRamp * handoffFade;
    alpha *= mix(externalAirOpacity, 1.0, smoothstep(0.0, shaftBoundaryEnd, flowX));
    vec3 intakeColor = mix(externalAirColor, darkBlue.rgb, smoothstep(0.0, shaftBoundaryEnd, flowX));
    gl_FragColor = vec4(intakeColor * flameIntensity * intakeRamp * handoffFade, alpha);
}
