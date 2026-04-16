uniform vec3 iResolution;
uniform float iTime;
uniform sampler2D iChannel0;
varying vec2 vUv;

float norm(float a, float b, float t) {
	return (t - a) / (b - a);
}

float map(float a, float b, float c, float d, float t) {
	return norm(a, b, t) * (d-c) + c;
}

float bar(float t, float s, float e, float blur) {
    //blur = 0.001; // for testing strips
    return smoothstep(s-blur, s+blur, t) * smoothstep(e+blur, e-blur, t);
}

vec3 blurredBar(vec2 uv, vec2 p, vec2 blur, vec3 color) {
    float b = map(1.0, -1.0, blur.s, blur.t, uv.t);
    b = pow(b, 2.0);
	return bar(uv.s, p.s, p.t, b) * color;
}

vec3 fire(vec2 uv) {

    const float maxblur = 1.0;
    const float minblur = 0.001;
    const float start = -0.1;
    const float end = 0.1;

    float y = uv.y;
    float m = sin(y * 10.0 + iTime * 6.0) * 0.01;
    float x = uv.x - m;

    vec3 mask = blurredBar(vec2(x, y), vec2(start, end), vec2(maxblur, minblur), vec3(1.0, 1.0, 0.0)) +
        blurredBar(vec2(x, y), vec2(start-0.1, end+0.1), vec2(maxblur+0.2, minblur-0.2), vec3(1.0, 0.0, 0.0));

    vec3 fade = vec3(0.5) - y;

    return mask * fade;
}

vec3 distortion(vec2 uv, vec3 image) {
	vec2 d = uv.xy;
    vec4 c = texture2D(iChannel0, d);
	d.y += c.y * sin(iTime / 3.0);


    // pulse a composite mask
    float blur = map(-1.0, 1.0, 0.30, 0.5, sin(iTime * 4.0));

    // make the mask wave as function of uv.y
    uv.x += sin(uv.y * 10.0 + iTime * 6.0) * 0.01;

    // shift the mask up a bit
    uv.y -= 0.5;

    // taper start and end x components as a function of uv.y and taper attennuation
    float taper = 0.05;
    float mask = bar(uv.x, -5.0 * -uv.y * taper, 5.0 * -uv.y * taper, blur / 5.0);

    //return vec3(mask); // for testing
	return mask * (image - vec3(c) * .2);
}

void main() {
	vec2 uv = vUv;
    uv -= 0.5;
    uv.x *= iResolution.x / iResolution.y;
	gl_FragColor = vec4(distortion(uv, fire(uv)), 1.0);
}
