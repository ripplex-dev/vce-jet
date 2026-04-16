import * as THREE from "three";

/**
 * ********************* 加载文件
 * url：地址，可以是字符串路径或 URL 对象
 */
const loadFileTemplate = (url: string | URL): Promise<string> => {
  const loader = new THREE.FileLoader();
  const path = url instanceof URL ? url.href : url;

  return new Promise<string>((resolve, reject) => {
    try {
      loader.load(
        path,
        (obj: string | ArrayBuffer) => {
          resolve(typeof obj === "string" ? obj : new TextDecoder().decode(obj));
        },
        undefined,
        (e: unknown) => {
          reject(e);
        }
      );
    } catch (e: unknown) {
      reject(e);
    }
  });
};

export default {
  loadFileTemplate,
};
