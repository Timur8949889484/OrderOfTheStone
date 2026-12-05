export interface WorldItem {
  id: number;
  blockType: number;
  count?: number;
  pickupDelay?: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotationY: number;
  isGrounded: boolean;
  spawnTime: number;
}
