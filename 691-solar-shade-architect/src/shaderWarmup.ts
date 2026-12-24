import * as THREE from 'three';

export interface WarmupOptions {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
}

export async function warmupShaders({
  renderer,
  scene,
  camera,
}: WarmupOptions): Promise<void> {
  const saved: Array<{ obj: THREE.Object3D; visible: boolean; frustumCulled: boolean }> = [];
  const liveLights = new Set<THREE.Light>();
  scene.traverseVisible((obj) => {
    if (obj instanceof THREE.Light) liveLights.add(obj);
  });

  try {
    scene.traverse((obj) => {
      if (obj instanceof THREE.Light) {
        if (obj.visible && !liveLights.has(obj)) {
          saved.push({ obj, visible: obj.visible, frustumCulled: obj.frustumCulled });
          obj.visible = false;
        }
        return;
      }
      if (obj instanceof THREE.Camera) return;
      if (!obj.visible || obj.frustumCulled) {
        saved.push({ obj, visible: obj.visible, frustumCulled: obj.frustumCulled });
        obj.visible = true;
        obj.frustumCulled = false;
      }
    });

    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  } finally {
    for (const entry of saved) {
      entry.obj.visible = entry.visible;
      entry.obj.frustumCulled = entry.frustumCulled;
    }
  }
}
