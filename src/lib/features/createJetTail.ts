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
  mix,
  pow,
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
  coolingStrength: number;
  coreBlendEnd: number;
  coreBlendStart: number;
  coreCoolColor: string;
  coreHotColor: string;
  coreIntensity: number;
  coreWidth: number;
  distortionStrength: number;
  flowStrength: number;
  glowBreath: number;
  handoffEnd: number;
  handoffStart: number;
  height: number;
  inletEnergy: number;
  outerBlendEnd: number;
  outerBlendStart: number;
  outerCoolColor: string;
  outerHotColor: string;
  outerIntensity: number;
  outerWidth: number;
  outletFadeStart: number;
  plumeLength: number;
  sourcePosition: number;
  speed: number;
  taperEnd: number;
  taperStart: number;
  tailSoftness: number;
  temperatureFadeEnd: number;
  temperatureFadeStart: number;
  thrust: number;
  turbulence: number;
  width: number;
};

export type JetTailHandle = {
  destroy: () => void;
  mesh: THREE.Mesh<THREE.PlaneGeometry, MeshBasicNodeMaterial>;
  update: (options: Partial<JetTailOptions>) => void;
};

export const DEFAULT_JET_TAIL_OPTIONS: JetTailOptions = {
  coolingStrength: 0.66,
  coreBlendEnd: 0.32,
  coreBlendStart: -0.1,
  coreCoolColor: "#d14d1f",
  coreHotColor: "#f6903f",
  coreIntensity: 0.47,
  coreWidth: 0.095,
  distortionStrength: 0.034,
  flowStrength: 0.85,
  glowBreath: 0.8,
  handoffEnd: 0.34,
  handoffStart: -0.08,
  height: 10,
  inletEnergy: 0.42,
  outerBlendEnd: 0.22,
  outerBlendStart: -0.26,
  outerCoolColor: "#953516",
  outerHotColor: "#d3612d",
  outerIntensity: 0.46,
  outerWidth: 0.21,
  outletFadeStart: 0.78,
  plumeLength: 2.98,
  sourcePosition: -1.84,
  speed: 1.0,
  taperEnd: 0.95,
  taperStart: 0.2,
  tailSoftness: 1.0,
  temperatureFadeEnd: 0.9,
  temperatureFadeStart: 0.04,
  thrust: 0.9,
  turbulence: 1.0,
  width: 20,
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

  Loop(4, () => {
    v.addAssign(a.mul(noise(p)));
    p.assign(
      vec2(
        p.x.mul(1.62).add(p.y.mul(1.08)),
        p.y.mul(1.62).sub(p.x.mul(1.08)),
      ).add(7.3),
    );
    a.mulAssign(0.5);
  });

  return v;
});

export function createJetTail(
  scene: THREE.Scene,
  initialOptions: Partial<JetTailOptions> = {},
): JetTailHandle {
  const currentOptions: JetTailOptions = {
    ...DEFAULT_JET_TAIL_OPTIONS,
    ...initialOptions,
  };

  const uCoolingStrength = uniform(currentOptions.coolingStrength);
  const uCoreBlendEnd = uniform(currentOptions.coreBlendEnd);
  const uCoreBlendStart = uniform(currentOptions.coreBlendStart);
  const uCoreCoolColor = uniform(new THREE.Color(currentOptions.coreCoolColor));
  const uCoreHotColor = uniform(new THREE.Color(currentOptions.coreHotColor));
  const uCoreIntensity = uniform(currentOptions.coreIntensity);
  const uCoreWidth = uniform(currentOptions.coreWidth);
  const uDistortionStrength = uniform(currentOptions.distortionStrength);
  const uFlowStrength = uniform(currentOptions.flowStrength);
  const uGlowBreath = uniform(currentOptions.glowBreath);
  const uHandoffEnd = uniform(currentOptions.handoffEnd);
  const uHandoffStart = uniform(currentOptions.handoffStart);
  const uInletEnergy = uniform(currentOptions.inletEnergy);
  const uOuterBlendEnd = uniform(currentOptions.outerBlendEnd);
  const uOuterBlendStart = uniform(currentOptions.outerBlendStart);
  const uOuterCoolColor = uniform(new THREE.Color(currentOptions.outerCoolColor));
  const uOuterHotColor = uniform(new THREE.Color(currentOptions.outerHotColor));
  const uOuterIntensity = uniform(currentOptions.outerIntensity);
  const uOuterWidth = uniform(currentOptions.outerWidth);
  const uOutletFadeStart = uniform(currentOptions.outletFadeStart);
  const uPlumeLength = uniform(currentOptions.plumeLength);
  const uSourcePosition = uniform(currentOptions.sourcePosition);
  const uSpeed = uniform(currentOptions.speed);
  const uTaperEnd = uniform(currentOptions.taperEnd);
  const uTaperStart = uniform(currentOptions.taperStart);
  const uTailSoftness = uniform(currentOptions.tailSoftness);
  const uTemperatureFadeEnd = uniform(currentOptions.temperatureFadeEnd);
  const uTemperatureFadeStart = uniform(currentOptions.temperatureFadeStart);
  const uThrust = uniform(currentOptions.thrust);
  const uTurbulence = uniform(currentOptions.turbulence);

  const energyTrail = Fn(([p]: [any]) => {
    // Start the visible plume at the nozzle, then contract it downstream.
    const x = p.x.sub(uSourcePosition);
    const localTime = time.mul(uSpeed);
    const progress = x.div(uPlumeLength);
    const inletOuterGate = smoothstep(uOuterBlendStart, uOuterBlendEnd, x);
    const inletInnerGate = smoothstep(uCoreBlendStart, uCoreBlendEnd, x);
    const outletFade = float(1.0).sub(smoothstep(uOutletFadeStart, 1.0, progress));
    const nozzleExit = smoothstep(0.38, 0.52, progress);
    const farFade = float(1.0).sub(smoothstep(0.92, 1.0, progress));
    const flowNoise = fbm(
      vec2(x.mul(4.8).sub(localTime.mul(0.62)), p.y.mul(19.0)),
    );
    const fineNoise = fbm(
      vec2(x.mul(11.5).sub(localTime.mul(0.9)), p.y.mul(34.0)),
    );
    const advectedNoise = fbm(
      vec2(x.mul(2.45).sub(localTime.mul(1.28)), p.y.mul(14.0).add(localTime.mul(0.08))),
    );
    const displacement = flowNoise
      .sub(0.5)
      .mul(uDistortionStrength)
      .mul(uFlowStrength)
      .mul(0.2)
      .mul(smoothstep(0.12, 0.86, progress));
    const distanceY = abs(p.y.add(displacement));
    const softness = float(0.9).add(uTailSoftness.mul(0.12));
    const taper = float(1.0).sub(smoothstep(uTaperStart, uTaperEnd, progress));
    const boundaryMotion = float(0.95).add(
      flowNoise
        .sub(0.5)
        .mul(0.045)
        .mul(uTurbulence)
        .mul(smoothstep(0.06, 0.85, progress)),
    );
    const coreMotion = float(0.98).add(
      fineNoise
        .sub(0.5)
        .mul(0.03)
        .mul(uTurbulence)
        .mul(smoothstep(0.08, 0.88, progress)),
    );
    const exitConfinement = float(1.0).sub(nozzleExit.mul(0.2));
    const outerJetWidth = float(0.3).add(taper.mul(0.7)).mul(exitConfinement);
    const innerJetWidth = float(0.18).add(taper.mul(0.82)).mul(
      float(1.0).sub(nozzleExit.mul(0.12)),
    );
    const outerWidth = uOuterWidth
      .mul(outerJetWidth)
      .add(0.028)
      .mul(softness)
      .mul(boundaryMotion);
    const innerWidth = uCoreWidth
      .mul(innerJetWidth)
      .add(0.011)
      .mul(softness)
      .mul(coreMotion);
    const outer = exp(
      pow(distanceY.div(outerWidth), 1.55).negate(),
    )
      .mul(inletOuterGate)
      .mul(outletFade)
      .toVar();
    const inner = exp(
      pow(distanceY.div(innerWidth), 1.62).negate(),
    )
      .mul(inletInnerGate)
      .mul(outletFade)
      .toVar();
    const axialSurge = float(1.0).add(
      uFlowStrength
        .mul(0.09)
        .mul(sin(x.mul(8.2).sub(localTime.mul(2.8))))
        .mul(smoothstep(0.05, 0.72, progress)),
    );
    const softPackets = smoothstep(0.22, 0.77, advectedNoise);
    const flowTexture = float(0.48)
      .add(softPackets.mul(0.66))
      .add(flowNoise.mul(0.12))
      .mul(axialSurge);
    const coreTexture = float(0.56).add(
      softPackets.mul(0.37).add(fineNoise.mul(0.17)),
    );
    const cooling = float(1.0).sub(
      smoothstep(0.0, 1.0, progress).mul(uCoolingStrength),
    );
    const handoffEnergy = uInletEnergy.add(
      smoothstep(uHandoffStart, uHandoffEnd, x).mul(float(1.0).sub(uInletEnergy)),
    );
    const exitJet = exp(
      pow(distanceY.div(innerWidth.mul(0.58).add(0.012)), 1.82).negate(),
    )
      .mul(nozzleExit)
      .mul(farFade)
      .mul(float(0.8).add(softPackets.mul(0.28)))
      .mul(handoffEnergy)
      .mul(float(0.86).add(uThrust.mul(0.12)));
    const breath = float(1.0).add(
      uGlowBreath.mul(0.035).mul(sin(localTime.mul(0.84))),
    );
    outer.mulAssign(flowTexture.mul(cooling).mul(breath).mul(handoffEnergy));
    inner.mulAssign(
      coreTexture
        .mul(cooling)
        .mul(handoffEnergy)
        .mul(float(1.0).sub(smoothstep(0.18, 0.96, progress).mul(0.32)))
        .mul(float(0.88).add(uThrust.mul(0.18))),
    );

    const col = vec3(0.0).toVar();
    const temperatureDrop = smoothstep(uTemperatureFadeStart, uTemperatureFadeEnd, progress);
    const outerColor = mix(
      uOuterHotColor,
      uOuterCoolColor,
      temperatureDrop,
    );
    const innerColor = mix(
      uCoreHotColor,
      uCoreCoolColor,
      temperatureDrop,
    );
    col.addAssign(outerColor.mul(outer).mul(uOuterIntensity));
    col.addAssign(innerColor.mul(inner).mul(uCoreIntensity));
    col.addAssign(innerColor.mul(exitJet).mul(uCoreIntensity).mul(0.38));
    return col;
  });

  const colorNode = Fn(() => {
    const uvCoord = uv();
    const rawP = uvCoord.sub(0.5).mul(2.0);
    // Keep the plume shape stable when the surrounding viewport aspect changes.
    const p = vec2(rawP.x.mul(2.145), rawP.y);

    const col = energyTrail(p).toVar();
    col.assign(float(1.0).sub(exp((col as any).negate().mul(1.08))));
    col.assign((col as any).pow(float(0.98)));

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

    if (options.coolingStrength !== undefined) {
      currentOptions.coolingStrength = options.coolingStrength;
      uCoolingStrength.value = options.coolingStrength;
    }
    if (options.coreBlendEnd !== undefined) {
      currentOptions.coreBlendEnd = options.coreBlendEnd;
      uCoreBlendEnd.value = options.coreBlendEnd;
    }
    if (options.coreBlendStart !== undefined) {
      currentOptions.coreBlendStart = options.coreBlendStart;
      uCoreBlendStart.value = options.coreBlendStart;
    }
    if (options.coreCoolColor !== undefined) {
      currentOptions.coreCoolColor = options.coreCoolColor;
      uCoreCoolColor.value.set(options.coreCoolColor);
    }
    if (options.coreHotColor !== undefined) {
      currentOptions.coreHotColor = options.coreHotColor;
      uCoreHotColor.value.set(options.coreHotColor);
    }
    if (options.coreIntensity !== undefined) {
      currentOptions.coreIntensity = options.coreIntensity;
      uCoreIntensity.value = options.coreIntensity;
    }
    if (options.coreWidth !== undefined) {
      currentOptions.coreWidth = options.coreWidth;
      uCoreWidth.value = options.coreWidth;
    }
    if (options.distortionStrength !== undefined) {
      currentOptions.distortionStrength = options.distortionStrength;
      uDistortionStrength.value = options.distortionStrength;
    }
    if (options.handoffEnd !== undefined) {
      currentOptions.handoffEnd = options.handoffEnd;
      uHandoffEnd.value = options.handoffEnd;
    }
    if (options.handoffStart !== undefined) {
      currentOptions.handoffStart = options.handoffStart;
      uHandoffStart.value = options.handoffStart;
    }
    if (options.inletEnergy !== undefined) {
      currentOptions.inletEnergy = options.inletEnergy;
      uInletEnergy.value = options.inletEnergy;
    }
    if (options.outerBlendEnd !== undefined) {
      currentOptions.outerBlendEnd = options.outerBlendEnd;
      uOuterBlendEnd.value = options.outerBlendEnd;
    }
    if (options.outerBlendStart !== undefined) {
      currentOptions.outerBlendStart = options.outerBlendStart;
      uOuterBlendStart.value = options.outerBlendStart;
    }
    if (options.outerCoolColor !== undefined) {
      currentOptions.outerCoolColor = options.outerCoolColor;
      uOuterCoolColor.value.set(options.outerCoolColor);
    }
    if (options.outerHotColor !== undefined) {
      currentOptions.outerHotColor = options.outerHotColor;
      uOuterHotColor.value.set(options.outerHotColor);
    }
    if (options.outerIntensity !== undefined) {
      currentOptions.outerIntensity = options.outerIntensity;
      uOuterIntensity.value = options.outerIntensity;
    }
    if (options.outerWidth !== undefined) {
      currentOptions.outerWidth = options.outerWidth;
      uOuterWidth.value = options.outerWidth;
    }
    if (options.outletFadeStart !== undefined) {
      currentOptions.outletFadeStart = options.outletFadeStart;
      uOutletFadeStart.value = options.outletFadeStart;
    }
    if (options.plumeLength !== undefined) {
      currentOptions.plumeLength = options.plumeLength;
      uPlumeLength.value = options.plumeLength;
    }
    if (options.sourcePosition !== undefined) {
      currentOptions.sourcePosition = options.sourcePosition;
      uSourcePosition.value = options.sourcePosition;
    }
    if (options.speed !== undefined) {
      currentOptions.speed = options.speed;
      uSpeed.value = options.speed;
    }
    if (options.taperEnd !== undefined) {
      currentOptions.taperEnd = options.taperEnd;
      uTaperEnd.value = options.taperEnd;
    }
    if (options.taperStart !== undefined) {
      currentOptions.taperStart = options.taperStart;
      uTaperStart.value = options.taperStart;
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
    if (options.temperatureFadeEnd !== undefined) {
      currentOptions.temperatureFadeEnd = options.temperatureFadeEnd;
      uTemperatureFadeEnd.value = options.temperatureFadeEnd;
    }
    if (options.temperatureFadeStart !== undefined) {
      currentOptions.temperatureFadeStart = options.temperatureFadeStart;
      uTemperatureFadeStart.value = options.temperatureFadeStart;
    }
    if (options.turbulence !== undefined) {
      currentOptions.turbulence = options.turbulence;
      uTurbulence.value = options.turbulence;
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
