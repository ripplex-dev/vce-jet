#define PI 3.141592654

uniform float iTime;
uniform vec2 iResolution;
uniform vec3 flameColor;
uniform float flameSpeed;
varying vec2 vUv;

vec2 hash22(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)),
        dot(p, vec2(269.5, 183.3)));
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

float simplex_noise(vec2 p) {
    const float K1 = 0.366025404; // (sqrt(3)-1)/2;
    const float K2 = 0.211324865; // (3-sqrt(3))/6;
    vec2 i = floor(p + (p.x + p.y) * K1);
    vec2 a = p - (i - (i.x + i.y) * K2);
    vec2 o = (a.x < a.y) ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
    vec2 b = a - o + K2;
    vec2 c = a - 1.0 + 2.0 * K2;
    vec3 h = max(0.5 - vec3(dot(a, a), dot(b, b), dot(c, c)), 0.0);
    vec3 n = h * h * h * h * vec3(dot(a, hash22(i)), dot(b, hash22(i + o)), dot(c, hash22(i + 1.0)));
    return dot(vec3(70.0, 70.0, 70.0), n);
}

float fbm(vec2 p) {
    float res = 0.0;
    float fre = 1.0;
    float ap = 1.0;
    for(int i = 0; i < 3; i++) {
       res += ap * simplex_noise(p * fre);
       fre *= 1.5;
       ap *= 0.45;
    }
    return res;
}

float lerp(float a, float b, float x) {
    return clamp((x - a) / (b - a), 0.0, 1.0);
}

vec3 Remap(float r) {
    // 使用传入的flameColor作为基础颜色，创建渐变效果
    vec3 color0 = flameColor * 0.3; // 暗色
    vec3 color1 = flameColor * 0.6; // 中等
    vec3 color2 = flameColor * 1.2; // 亮色（可能超过1.0，产生发光效果）
    vec3 color3 = flameColor * 0.8; // 稍暗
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

vec3 Draw(vec2 coord) {
    // 使用flameSpeed控制时间速度
    float time = 8.0 * iTime * flameSpeed;
    float r = length(coord);
    float angle = 0.5 * atan(coord.y, coord.x) + 0.25 * PI; // 0---0.5PI
    float trace = r * (1.0 - 0.995 * sin(angle)) * 230.0;
    vec2 c1 = coord * 10.0 + vec2(0.0, -time);
    trace += 0.1 * smoothstep(0.05, 0.2, coord.y) * fbm(c1);
    vec2 c2 = coord * 5.0 + vec2(0.0, 0.5 * -time);
    float f5 = 1.0 + 0.7 * fbm(c2);
    return Remap(trace) * f5 * smoothstep(-0.05, 0.3, coord.y);
}

void main() {
    // 将 vUv 转换为 fragCoord 坐标
    vec2 fragCoord = vUv * iResolution.xy;
    
    // 计算 UV 坐标
    vec2 uv = fragCoord / iResolution.xy;
    vec2 coord = uv - vec2(0.5, 0.1);
    coord.x *= iResolution.x / iResolution.y;
    
    vec3 color = Draw(coord);
    
    // 根据颜色的亮度计算透明度
    // 使用亮度的平方来让暗色更透明，亮色更不透明
    float brightness = dot(color, vec3(0.299, 0.587, 0.114)); // 计算亮度
    float alpha = smoothstep(0.0, 0.3, brightness); // 低于0.3亮度的部分逐渐透明
    
    // 也可以使用更平滑的透明度曲线
    // float alpha = pow(brightness, 0.5); // 使用平方根让过渡更平滑
    
    gl_FragColor = vec4(color, alpha);
}

