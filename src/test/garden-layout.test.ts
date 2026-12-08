import { describe, expect, it } from "vitest";
import { FRAME_Z, FRAME_ASPECT, GARDEN_FOV, getGardenLayout } from "@/lib/garden-layout";
import { evaluateCoupleState, WALK_END } from "@/lib/story-timeline";

describe("Garden framing", () => {
  it("places the fixed frame in front of the couple's approach", () => {
    expect(FRAME_Z).toBe(0.6);
    const start = evaluateCoupleState(0);
    const stop = evaluateCoupleState(WALK_END);
    expect(FRAME_Z - start.walkZ).toBeCloseTo(3);
    expect(FRAME_Z - stop.walkZ).toBeCloseTo(0.6);
    expect(FRAME_Z).toBeGreaterThan(stop.walkZ);
  });

  it("keeps the frame and gathered animals within phones, tablets, laptops and TV screens", () => {
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [768, 1024],
      [1024, 768],
      [1366, 768],
      [1920, 1080],
      [3840, 2160],
      [2560, 1080],
      [280, 1000],
    ] as const) {
      const layout = getGardenLayout(w, h);
      const cameraZ = layout.baseZ + 1.35;
      const tanHalf = Math.tan((GARDEN_FOV * Math.PI) / 360);
      const frameWidth = 2 * (cameraZ - FRAME_Z) * tanHalf * layout.aspect;
      expect(layout.archWidthScale * FRAME_ASPECT).toBeLessThanOrEqual(frameWidth * 0.91);
      expect(layout.archHeight).toBeGreaterThan(3.54);
      const animalWidth = 2 * (cameraZ - 1.5) * tanHalf * layout.aspect;
      expect(4.6 * layout.animalSpread).toBeLessThanOrEqual(animalWidth / 2 + 0.000001);
      expect(Number.isFinite(layout.baseZ)).toBe(true);
    }
  });

  it("changes framing smoothly across the former portrait breakpoint", () => {
    const left = getGardenLayout(849, 1000);
    const right = getGardenLayout(851, 1000);
    expect(Math.abs(left.baseZ - right.baseZ)).toBeLessThan(0.05);
  });
});
