import { expect, test } from 'vite-plus/test';
import { PerspectiveCamera, Vector3 } from 'three';
import { applyCameraFit, cameraFit } from './camera.js';

const panel = { width: 720, height: 510, depth: 44 };

test('each view keeps the entire relief inside the frame on both phone and desktop', () => {
  const viewportHeight = 800;
  for (const viewportWidth of [360, 1280]) {
    for (const mode of ['front', 'back', 'side', 'perspective']) {
      const camera = new PerspectiveCamera(42, viewportWidth / viewportHeight);
      const fit = cameraFit({ ...panel, viewportWidth, viewportHeight, fov: camera.fov, mode });
      applyCameraFit(camera, fit);
      camera.lookAt(fit.center);
      camera.updateMatrixWorld();

      for (const x of [-panel.width / 2, panel.width / 2]) {
        for (const y of [-panel.height / 2, panel.height / 2]) {
          for (const z of [0, panel.depth]) {
            const point = new Vector3(x, y, z).project(camera);
            expect(
              Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)),
              mode,
            ).toBeLessThan(1);
          }
        }
      }
      if (mode === 'back') expect(camera.position.z).toBeLessThan(0);
      if (mode === 'front') expect(camera.position.z).toBeGreaterThan(panel.depth);
    }
  }
});
