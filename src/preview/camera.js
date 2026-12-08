import { Vector3 } from 'three';

export function cameraFit({ width, height, depth, viewportWidth, viewportHeight, fov, mode }) {
  const aspect = viewportWidth / Math.max(1, viewportHeight),
    center = new Vector3(0, 0, depth / 2);
  const direction = new Vector3(
    ...(mode === 'front'
      ? [0, 0, 1]
      : mode === 'back'
        ? [0, 0, -1]
        : mode === 'side'
          ? [1, 0, 0]
          : [0.65, -0.7, 1]),
  ).normalize();
  const right = new Vector3().crossVectors(new Vector3(0, 1, 0), direction).normalize(),
    up = new Vector3().crossVectors(direction, right).normalize();
  const tanV = Math.tan((fov * Math.PI) / 360),
    tanH = tanV * aspect;
  let distance = 5;
  for (const x of [-width / 2, width / 2])
    for (const y of [-height / 2, height / 2])
      for (const z of [-depth / 2, depth / 2]) {
        const corner = new Vector3(x, y, z),
          toward = corner.dot(direction);
        distance = Math.max(
          distance,
          toward + Math.abs(corner.dot(right)) / tanH,
          toward + Math.abs(corner.dot(up)) / tanV,
        );
      }
  distance = distance * 1.14 + 1;

  return { center, direction, distance, far: distance + Math.hypot(width, height, depth) * 100 };
}

// The Three.js camera is mutable by design.
export function applyCameraFit(camera, { center, direction, distance, far }) {
  camera.up.set(0, 1, 0);
  camera.position.copy(center).addScaledVector(direction, distance);
  camera.near = 0.1;
  camera.far = far;
  camera.updateProjectionMatrix();
}
