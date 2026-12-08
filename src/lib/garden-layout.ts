// Scene composition is driven by aspect ratio, never by device names.
export const FRAME_Z = -1.5;
export const GARDEN_FOV = 35;
export const FRAME_ASPECT = 1040 / 672;

export function getGardenLayout(width: number, height: number) {
  const aspect = Math.max(1, width) / Math.max(1, height);
  const tanHalf = Math.tan((GARDEN_FOV * Math.PI) / 360);
  const baseZ = Math.max(9.8, 2.5 / (tanHalf * aspect));
  const cameraZ = baseZ + 1.35;
  const visibleFrameWidth = 2 * (cameraZ - FRAME_Z) * tanHalf * aspect;
  return {
    aspect,
    baseZ,
    archHeight: 5.15,
    archWidthScale: Math.min(5.15, (visibleFrameWidth * 0.9) / FRAME_ASPECT),
    animalSpread: Math.min(1, ((cameraZ - 1.5) * tanHalf * aspect) / 4.6),
    pixelRatio: width * height > 3000000 ? 1 : 1.5,
  };
}
