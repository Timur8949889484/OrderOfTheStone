import * as THREE from "three";

export const bowState = {
  isPulling: false,
  pullProgress: 0,
  pullStage: 0 as 0 | 1 | 2 | 3,
};

export function setCameraFov(camera: THREE.Camera, targetFov: number) {
  if (!(camera instanceof THREE.PerspectiveCamera)) return;
  if (Math.abs(camera.fov - targetFov) < 0.02) return;
  const focal =
    (0.5 * camera.getFilmHeight()) /
    Math.tan(THREE.MathUtils.degToRad(targetFov * 0.5));
  camera.setFocalLength(focal);
}

export function resetBowState(camera?: THREE.Camera) {
  bowState.isPulling = false;
  bowState.pullProgress = 0;
  bowState.pullStage = 0;
  if (camera) {
    setCameraFov(camera, 60);
  }
}
