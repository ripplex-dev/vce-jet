import * as THREE from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import {
  Fn,
  Loop,
  abs,
  dot,
  exp,
  float,
  floor,
  fract,
  mat2,
  mix,
  pow,
  screenSize,
  sin,
  smoothstep,
  time,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";

export type JetTailOptions = {
  flowStrength: number;
  glowBreath: number;
  height: number;
  speed: number;
  tailSoftness: number;
  thrust: number;
  width: number;
};

export type JetTailHandle = {
  destroy: () => void;
  mesh: THREE.Mesh<THREE.PlaneGeometry, MeshBasicNodeMaterial>;
  update: (options: Partial<JetTailOptions>) => void;
};

export const DEFAULT_JET_TAIL_OPTIONS: JetTailOptions = {
  speed: 1.0,
  thrust: 0.9,
  flowStrength: 0.85,
  glowBreath: 0.8,
  tailSoftness: 1.0,
  width: 20,
  height: 10,
};

// jet tail外表的shader实现参考了这个shader：https://www.shadertoy.com/view/4sX3zB
// 1. hash函数：生成伪随机数，用于创建噪声纹理。
// 这个hash函数的核心是将输入的二维坐标p通过一系列数学运算转换成一个新的值，这个值看起来是随机的，但对于相同的输入总是相同的。
// 这种函数在计算机图形学中常用于生成噪声纹理，因为它可以快速地为每个像素生成一个独特但可重复的随机值。
const hash = Fn(([p]: [any]) => {
  // q的计算涉及到将输入坐标p与一个特定的向量相乘（vec2(127.1, 311.7)），然后取小数部分（fract）。
  // 这个步骤是为了打乱输入坐标，使得生成的随机数具有较好的分布特性。接着，q与它自己加上一个常数（19.19）进行点积运算，这进一步增加了随机性。
  // 最后，返回q.x和q.y的乘积的小数部分，得到最终的随机值。
  const q = (fract(p.mul(vec2(127.1, 311.7))) as any).toVar(); // 127.1和311.7是任意选取的质数，确保了生成的随机数具有较好的分布特性。
  q.addAssign(dot(q, q.add(19.19)));
  return fract(q.x.mul(q.y));
});

// 2. noise函数：基于hash函数生成平滑的噪声纹理，用于模拟火焰的自然流动。
const noise = Fn(([p]: [any]) => {
  const i = (floor(p) as any).toVar(); // floor函数将输入坐标p向下取整，得到一个整数坐标i，这个坐标代表了当前像素所在的网格单元。
  const f = (fract(p) as any).toVar(); // fract函数取输入坐标p的小数部分，得到一个在0到1之间的值f，这个值表示了当前像素在网格单元内的位置。
  const u = (f.mul(f).mul(float(3.0).sub(f.mul(2.0))) as any).toVar(); // 这个步骤是为了对小数部分f进行平滑处理，使得生成的噪声纹理更加自然。通过这个公式，u在0和1之间平滑过渡，避免了硬边界。
  // 这个步骤是对hash函数生成的随机值进行插值。首先，在x方向上对i和i+1进行插值，得到两个值，然后在y方向上对这两个值进行插值，最终得到当前像素的噪声值。
  // 这里的i.add(vec2(0.0, 1.0))和i.add(vec2(1.0, 1.0))分别代表了当前像素所在网格单元的上方两个顶点。通过对这四个顶点的hash值进行插值，生成了一个平滑的噪声纹理。
  return mix(
    mix(hash(i), hash(i.add(vec2(1.0, 0.0))), u.x),
    mix(hash(i.add(vec2(0.0, 1.0))), hash(i.add(vec2(1.0, 1.0))), u.x),
    u.y,
  );
});
// 3. fbm函数：分形布朗运动（Fractal Brownian Motion）的实现，通过多层噪声叠加生成更复杂的纹理。
const fbm = Fn(([pIn]: [any]) => {
  const p = pIn.toVar();
  const v = float(0.0).toVar();
  const a = float(0.5).toVar();
  const r = mat2(float(1.62), float(1.08), float(-1.08), float(1.62)) as any;

  Loop(4, () => {
    v.addAssign(a.mul(noise(p)));
    p.assign(r.mul(p).add(7.3));
    a.mulAssign(0.5);
  });

  return v;
});

// 4. ellipseGlow函数：生成椭圆形的发光效果，用于模拟火焰的核心和外部光晕。
const ellipseGlow = Fn(
  ([pt, center, radius, powerValue]: [any, any, any, any]) => {
    const q = pt.sub(center).div(radius);
    return exp(pow(dot(q, q), powerValue).negate());
  },
);

// 5. softCapsuleMask函数：生成软边界的胶囊形遮罩，用于控制火焰的形状和边缘过渡。
const softCapsuleMask = Fn(
  ([pt, center, radius, softness]: [any, any, any, any]) => {
    const q = abs(pt.sub(center).div(radius)) as any;
    const d = pow(q.x, 2.8).add(pow(q.y, 2.8));
    return float(1.0).sub(
      smoothstep(float(1.0).sub(softness), float(1.0).add(softness), d),
    );
  },
);

// 6. lineNeedle函数：生成线性渐变的针状效果，用于模拟火焰的细长部分。
const lineNeedle = Fn(
  ([pt, startPoint, lengthValue, widthValue]: [any, any, any, any]) => {
    const x = pt.x.sub(startPoint.x);
    const y = pt.y.sub(startPoint.y);
    const gate = smoothstep(0.0, 0.025, x).mul(
      float(1.0).sub(smoothstep(lengthValue.mul(0.74), lengthValue, x)),
    );
    const w = widthValue.add(float(0.02).mul(smoothstep(0.02, lengthValue, x)));

    return exp(pow(abs(y).div(w), 1.25).negate())
      .mul(exp(pow(x.div(lengthValue), 2.4).negate()))
      .mul(gate);
  },
);

export function createJetTail(
  scene: THREE.Scene,
  initialOptions: Partial<JetTailOptions> = {},
): JetTailHandle {
  const currentOptions: JetTailOptions = {
    ...DEFAULT_JET_TAIL_OPTIONS,
    ...initialOptions,
  };

  const uSpeed = uniform(currentOptions.speed);
  const uThrust = uniform(currentOptions.thrust);
  const uFlowStrength = uniform(currentOptions.flowStrength);
  const uGlowBreath = uniform(currentOptions.glowBreath);
  const uTailSoftness = uniform(currentOptions.tailSoftness);

  const energyTrail = Fn(([p]: [any]) => {
    const tip = vec2(-0.74, 0.0);
    const xFromTip = p.x.sub(tip.x);
    const startBlend = smoothstep(-0.085, 0.09, xFromTip);
    const localTime = time.mul(uSpeed);

    const outerMask = softCapsuleMask(
      p,
      vec2(-0.255, 0.0),
      vec2(0.68, 0.18),
      float(0.62).mul(uTailSoftness),
    );
    const bodyMask = softCapsuleMask(
      p,
      vec2(-0.405, 0.0),
      vec2(0.44, 0.08),
      float(0.42).mul(uTailSoftness),
    );
    const coreMask = softCapsuleMask(
      p,
      vec2(-0.535, 0.0),
      vec2(0.245, 0.032),
      float(0.3).mul(uTailSoftness),
    );

    const outer = ellipseGlow(p, vec2(-0.245, 0.0), vec2(0.66, 0.172), 1.08)
      .mul(outerMask)
      .toVar();
    const body = ellipseGlow(p, vec2(-0.415, 0.0), vec2(0.405, 0.083), 1.08)
      .mul(bodyMask)
      .toVar();
    const core = ellipseGlow(p, vec2(-0.555, 0.0), vec2(0.235, 0.034), 1.04)
      .mul(coreMask)
      .toVar();

    const rightSoftGate = float(1.0).sub(smoothstep(0.94, 1.24, xFromTip));
    outer.mulAssign(startBlend.mul(rightSoftGate));
    body.mulAssign(startBlend.mul(rightSoftGate));
    core.mulAssign(startBlend.mul(rightSoftGate));

    const delay = xFromTip.mul(3.6);
    const sourcePulse = float(0.5).add(float(0.5).mul(sin(localTime.mul(4.6))));
    const advectedPulse = float(0.5).add(
      float(0.5).mul(sin(localTime.mul(4.6).sub(delay))),
    );
    const microPulse = float(0.5).add(
      float(0.5).mul(
        sin(localTime.mul(8.7).sub(delay.mul(1.7)).add(p.y.mul(10.0))),
      ),
    );

    const advectedNoise = fbm(
      vec2(xFromTip.mul(6.5).sub(localTime.mul(1.25)), p.y.mul(24.0)),
    );
    const fineNoise = fbm(
      vec2(xFromTip.mul(16.0).sub(localTime.mul(2.35)), p.y.mul(38.0)),
    );

    const edgeShimmer = advectedNoise.sub(0.5).mul(0.055).mul(uFlowStrength);
    outer.mulAssign(float(1.0).add(edgeShimmer));

    const thrustEnvelope = exp(pow(xFromTip.div(0.86), 1.35).negate()).mul(
      startBlend,
    );
    const thrustEnergy = advectedPulse
      .mul(0.7)
      .add(sourcePulse.mul(0.3))
      .mul(thrustEnvelope);
    const continuousFlow = float(0.86).add(
      uFlowStrength.mul(
        advectedNoise
          .mul(0.12)
          .add(fineNoise.mul(0.07))
          .add(microPulse.mul(0.08)),
      ),
    );
    const breathMod = float(1.0).add(
      uGlowBreath.mul(0.05).mul(sin(localTime.mul(1.25))),
    );

    outer.mulAssign(
      breathMod.mul(float(0.96).add(uThrust.mul(0.1).mul(thrustEnergy))),
    );
    body.mulAssign(
      continuousFlow.mul(float(0.96).add(uThrust.mul(0.18).mul(thrustEnergy))),
    );
    core.mulAssign(
      float(0.94)
        .add(uFlowStrength.mul(0.08).mul(fineNoise))
        .add(uThrust.mul(0.28).mul(thrustEnergy)),
    );

    const needlePulse = float(0.92)
      .add(uThrust.mul(0.18).mul(sourcePulse))
      .add(float(0.05).mul(sin(localTime.mul(11.0))));
    const needle = lineNeedle(p, tip, float(0.36), float(0.0065)).mul(
      needlePulse,
    );

    const sourceBridge = ellipseGlow(
      p,
      vec2(-0.69, 0.0),
      vec2(0.14, 0.05),
      1.06,
    ).mul(float(0.42).add(uThrust.mul(0.1).mul(sourcePulse))).toVar();

    const hotPoint = ellipseGlow(
      p,
      vec2(-0.65, 0.0),
      vec2(0.07, 0.026),
      1.1,
    ).toVar();
    hotPoint.mulAssign(float(0.9).add(uThrust.mul(0.22).mul(sourcePulse)));

    const col = vec3(0.0).toVar();
    col.addAssign(vec3(0.36, 0.095, 0.17).mul(outer).mul(0.54));
    col.addAssign(vec3(0.95, 0.07, 0.05).mul(outer).mul(0.68));
    col.addAssign(vec3(1.0, 0.165, 0.055).mul(body).mul(0.78));
    col.addAssign(vec3(1.0, 0.43, 0.105).mul(body).mul(0.95));
    col.addAssign(vec3(1.0, 0.82, 0.2).mul(core).mul(1.18));
    col.addAssign(vec3(1.0, 0.5, 0.12).mul(sourceBridge).mul(0.72));
    col.addAssign(vec3(1.0, 0.93, 0.3).mul(needle).mul(1.55));
    col.addAssign(vec3(1.0, 0.64, 0.145).mul(hotPoint).mul(0.82));
    col.mulAssign(
      float(0.94).add(uThrust.mul(0.08).mul(advectedPulse).mul(thrustEnvelope)),
    );
    return col;
  });

  const colorNode = Fn(() => {
    const uvCoord = uv();
    const rawP = uvCoord.sub(0.5).mul(2.0);
    const p = vec2(rawP.x.mul(screenSize.x.div(screenSize.y)), rawP.y);

    const col = energyTrail(p).toVar();
    col.assign(float(1.0).sub(exp((col as any).negate().mul(1.16))));
    col.assign((col as any).pow(float(0.92)));

    return vec4(col, 1.0);
  })();

  const material = new MeshBasicNodeMaterial();
  material.outputNode = colorNode;
  material.blending = THREE.AdditiveBlending;
  material.transparent = true;
  material.depthWrite = false;
  material.depthTest = false;

  const rebuildGeometry = () => {
    mesh.geometry.dispose();
    mesh.geometry = new THREE.PlaneGeometry(currentOptions.width, currentOptions.height);
  };

  const geometry = new THREE.PlaneGeometry(currentOptions.width, currentOptions.height);
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  const update = (options: Partial<JetTailOptions>) => {
    let shouldRebuildGeometry = false;

    if (options.speed !== undefined) {
      currentOptions.speed = options.speed;
      uSpeed.value = options.speed;
    }
    if (options.thrust !== undefined) {
      currentOptions.thrust = options.thrust;
      uThrust.value = options.thrust;
    }
    if (options.flowStrength !== undefined) {
      currentOptions.flowStrength = options.flowStrength;
      uFlowStrength.value = options.flowStrength;
    }
    if (options.glowBreath !== undefined) {
      currentOptions.glowBreath = options.glowBreath;
      uGlowBreath.value = options.glowBreath;
    }
    if (options.tailSoftness !== undefined) {
      currentOptions.tailSoftness = options.tailSoftness;
      uTailSoftness.value = options.tailSoftness;
    }
    if (options.width !== undefined && options.width !== currentOptions.width) {
      currentOptions.width = options.width;
      shouldRebuildGeometry = true;
    }
    if (options.height !== undefined && options.height !== currentOptions.height) {
      currentOptions.height = options.height;
      shouldRebuildGeometry = true;
    }

    if (shouldRebuildGeometry) {
      rebuildGeometry();
    }
  };

  update(currentOptions);

  return {
    mesh,
    update,
    destroy: () => {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
