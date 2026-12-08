// Scene composition is driven by aspect ratio, never by device names.
export const GARDEN_FOV = 35;

export function getGardenLayout(width: number, height: number) {
  const aspect = Math.max(1, width) / Math.max(1, height);
  const tanHalf = Math.tan((GARDEN_FOV * Math.PI) / 360);
  const baseZ = Math.max(9.8, 2.5 / (tanHalf * aspect));
  const cameraZ = baseZ + 1.35;
  return {
    aspect,
    baseZ,
    animalSpread: Math.min(1, ((cameraZ - 1.5) * tanHalf * aspect) / 4.6),
    pixelRatio: width * height > 3000000 ? 1 : 1.5,
  };
}
