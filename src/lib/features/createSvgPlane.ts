import type * as THREE from "three";
import type { BaseSceneContext } from "../base3dscene/types";

export type SvgPlaneOptions = {
  planeHeight?: number;
  side?: THREE.Side;
  svgUrl: string;
  transparent?: boolean;
};

export type SvgPlaneHandle = {
  destroy: () => void;
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
};

export function createSvgPlane(
  ctx: BaseSceneContext,
  options: SvgPlaneOptions,
): SvgPlaneHandle {
  const {
    planeHeight = 4,
    side = ctx.THREE.DoubleSide,
    svgUrl,
    transparent = false,
  } = options;

  const geometry = new ctx.THREE.PlaneGeometry(planeHeight, planeHeight);
  const material = new ctx.THREE.MeshBasicMaterial({
    side,
    transparent,
  });
  const mesh = new ctx.THREE.Mesh(geometry, material);
  // Avoid rendering the untextured material while the SVG texture is loading.
  mesh.visible = false;

  ctx.scene.add(mesh);

  let texture: THREE.Texture | undefined;

  const loader = new ctx.THREE.TextureLoader();
  loader.load(
    svgUrl,
    (loadedTexture: THREE.Texture) => {
      texture = loadedTexture;
      texture.colorSpace = ctx.THREE.SRGBColorSpace;

      const image = texture.image as { height: number; width: number };
      const aspectRatio = image.height > 0 ? image.width / image.height : 1;

      mesh.geometry.dispose();
      mesh.geometry = new ctx.THREE.PlaneGeometry(
        planeHeight * aspectRatio,
        planeHeight,
      );
      material.map = texture;
      material.transparent = true;
      material.needsUpdate = true;
      mesh.visible = true;
    },
    undefined,
    (error: unknown) => {
      console.error("Error loading SVG as texture:", error);
    },
  );

  return {
    mesh,
    destroy: () => {
      ctx.scene.remove(mesh);
      texture?.dispose();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
