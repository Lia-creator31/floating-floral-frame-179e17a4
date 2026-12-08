export type StorySceneDef = {
  id: number;
  key: "walk" | "face" | "animals" | "butterflies" | "finale";
  label: string;
  caption: string;
  start: number;
  end: number;
};

export const STORY_DURATION = 15;
export const WALK_STEPS = 6;
export const WALK_END = 2.4;
export const FACE_READY = WALK_END + 0.88;
export const BUTTERFLIES_START = 7.2;
export const FINALE_START = 10.8;

export const STORY_SCENES: readonly StorySceneDef[] = [
  {
    id: 0,
    key: "walk",
    label: "1. Berjalan 6 Langkah",
    caption: "Pengantin berjalan 6 langkah menghadap ke depan menyusuri jalan taman mawar",
    start: 0,
    end: WALK_END,
  },
  {
    id: 1,
    key: "face",
    label: "2. Berhadapan",
    caption: "Keduanya berhenti setelah 6 langkah lalu saling berhadapan di tengah taman",
    start: WALK_END,
    end: FACE_READY,
  },
  {
    id: 2,
    key: "animals",
    label: "3. Hewan Berdatangan",
    caption: "Kijang, kelinci, dan tupai berdatangan mengelilingi pengantin yang saling berhadapan",
    start: FACE_READY,
    end: BUTTERFLIES_START,
  },
  {
    id: 3,
    key: "butterflies",
    label: "4. Kupu-Kupu Menari",
    caption: "Kupu-kupu biru dan merah-emas bermunculan lalu menari di udara",
    start: BUTTERFLIES_START,
    end: FINALE_START,
  },
  {
    id: 4,
    key: "finale",
    label: "5. Penutup",
    caption: "Kupu-kupu utama terbang mendekati kamera sebagai penutup kisah",
    start: FINALE_START,
    end: STORY_DURATION,
  },
] as const;

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const easeInOut = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

export const smoothRange = (t: number, start: number, end: number) =>
  easeInOut((t - start) / Math.max(0.001, end - start));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function wrapStoryTime(t: number): number {
  if (!Number.isFinite(t)) return 0;
  const m = t % STORY_DURATION;
  return m < 0 ? m + STORY_DURATION : m;
}

export function getSceneIndexAt(t: number): number {
  const time = clamp01(t / STORY_DURATION) * STORY_DURATION;
  for (let i = STORY_SCENES.length - 1; i >= 0; i--) {
    const scene = STORY_SCENES[i];
    if (scene && time >= scene.start) return i;
  }
  return 0;
}

export type CoupleTimelineState = {
  walkOpacity: number;
  walkX: number;
  walkZ: number;
  walkYOffset: number;
  walkScaleX: number;
  walkScaleY: number;
  walkSway: number;
  stepCount: number;
  facingOpacity: number;
  facingScaleX: number;
  facingScaleY: number;
};

export const WALK_FOOT_LIFT = 0.09;
export const WALK_BODY_RISE = 0.006;
export const WALK_WEIGHT_SHIFT = 0.0015;
export const WALK_LEG_SWING = 0;
export const WALK_KNEE_BEND = 0.055;
export const WALK_DISTANCE = 0.54;
const STRIDE_LENGTH = WALK_DISTANCE / WALK_STEPS;

export function evaluateFootState(stepCount: number, opposite = false) {
  const offset = opposite ? 1 : 0;
  const cycle = (stepCount + offset) / 2;
  const phase = cycle - Math.floor(cycle);
  const swing = clamp01((phase - 0.5) * 2);
  const contactZ = (Math.floor(cycle) * 2 - offset) * STRIDE_LENGTH;
  const halt = 1 - smoothRange(stepCount, WALK_STEPS - 0.5, WALK_STEPS);
  // Zero velocity at lift-off and landing: no sharp ankle pop or foot slap.
  const clearance = Math.pow(Math.sin(swing * Math.PI), 2);
  return {
    // During stance this world-space contact does not slide with the pelvis.
    z: (contactZ + STRIDE_LENGTH * 2 * easeInOut(swing) - stepCount * STRIDE_LENGTH) * halt,
    lift: clearance * WALK_FOOT_LIFT * halt,
    kneeBend: clearance * WALK_KNEE_BEND * halt,
    toeRoll: Math.sin(swing * Math.PI * 2) * clearance * 0.018 * halt,
    planted: phase <= 0.5 || stepCount >= WALK_STEPS,
  };
}

// Front-facing artwork layout (UV space of couple-front-walking.webp):
// each person's two legs stand side by side, split at a vertical seam.
export const WALK_LAYOUT = {
  groom: { seam: 0.248, minU: 0.08, maxU: 0.4, knee: 0.28, hip: 0.46 },
  bride: { seam: 0.65, minU: 0.5, maxU: 0.8, knee: 0.07, hip: 0.27 },
} as const;

export function evaluateWalkingVertex(u: number, v: number, t: number) {
  const state = evaluateCoupleState(t);
  const layout = u > 0.44 ? WALK_LAYOUT.bride : WALK_LAYOUT.groom;
  // Viewer-left leg vs viewer-right leg, blended only across a narrow seam.
  const side = smoothRange(u, layout.seam - 0.01, layout.seam + 0.01);
  const left = evaluateFootState(state.stepCount);
  const right = evaluateFootState(state.stepCount, true);
  const foot = {
    lift: lerp(left.lift, right.lift, side),
    z: lerp(left.z, right.z, side),
    kneeBend: lerp(left.kneeBend, right.kneeBend, side),
    toeRoll: lerp(left.toeRoll, right.toeRoll, side),
  };
  const inLegs =
    smoothRange(u, layout.minU - 0.03, layout.minU) *
    (1 - smoothRange(u, layout.maxU, layout.maxU + 0.03));
  // Lower leg (and the hem above the bride's feet) rises fully; the thigh fades to the hip.
  const legWeight = (1 - smoothRange(v, layout.knee, layout.hip)) * inLegs;
  const envelope =
    smoothRange(state.stepCount, 0, 0.5) *
    (1 - smoothRange(state.stepCount, WALK_STEPS - 0.5, WALK_STEPS));
  const bodyRise = WALK_BODY_RISE * Math.pow(Math.sin(state.stepCount * Math.PI), 2) * envelope;
  // Hips shift over the supporting foot (left foot supports on even steps).
  const weightShift = -WALK_WEIGHT_SHIFT * Math.sin(state.stepCount * Math.PI) * envelope;
  // Bend in the direction of travel, not sideways. The ankle stays at the
  // foot's world-space contact while the knee flexes between ankle and hip.
  const kneeWeight =
    smoothRange(v, 0.015, layout.knee) * (1 - smoothRange(v, layout.knee, layout.hip)) * inLegs;
  const ankleWeight = (1 - smoothRange(v, 0.015, layout.knee)) * inLegs;
  return {
    x: weightShift * (1 - legWeight),
    y: bodyRise * (1 - legWeight) + foot.lift * legWeight + foot.toeRoll * ankleWeight,
    z: foot.z * legWeight + foot.kneeBend * kneeWeight,
  };
}

export function evaluateCoupleState(t: number): CoupleTimelineState {
  // Scene 1 (0 - 2.4s): exactly 6 natural grounded footsteps facing forward along the stone path
  const rawStepProgress = clamp01(t / WALK_END);
  const stepCount = rawStepProgress * WALK_STEPS;
  // Monotonic forward travel with subtle push-off cadence on each of the 6 steps
  const walkProgress = rawStepProgress;
  const walkZ = lerp(-WALK_DISTANCE, 0, walkProgress);

  // Weight transfer is applied above the ankles in evaluateWalkingVertex,
  // so supporting feet stay planted instead of moving with a rigid card.
  const walkDip = 0;
  const walkX = 0;
  const walkSway = 0;

  // Perspective ground slope along the stone path so shoes stay planted at every step
  const pathSlopeY = 0;

  // Scene 2 (2.4 - 3.28s): stop cleanly after step 6, then gently pivot inward to face each other
  const turnP = smoothRange(t, WALK_END + 0.08, WALK_END + 0.88);
  const settleWave = Math.sin(smoothRange(t, WALK_END + 0.75, WALK_END + 1.45) * Math.PI) * 0.008;

  return {
    walkOpacity: 1 - turnP,
    walkX,
    walkZ,
    walkYOffset: pathSlopeY + walkDip,
    walkScaleX: 1 - turnP * 0.14,
    walkScaleY: 1,
    walkSway,
    stepCount,
    facingOpacity: turnP,
    facingScaleX: 0.9 + turnP * 0.1,
    facingScaleY: 1 - settleWave,
  };
}

export type CameraTimelineState = {
  zOffset: number;
  y: number;
  lookY: number;
  driftX: number;
};

export function evaluateCameraState(_t: number, _reducedMotion: boolean): CameraTimelineState {
  // Fixed opening composition: only the humans and animals move, never the scenery.
  return { zOffset: 1.35, y: 0.18, lookY: -0.56, driftX: 0 };
}

export type AnimalEntranceSpec = {
  kind: "rabbit" | "fawn" | "squirrel";
  startX: number;
  endX: number;
  startZ: number;
  endZ: number;
  groundOffset: number;
  height: number;
  mirror: boolean;
  enterAt: number;
  arriveAt: number;
  hops: number;
};

// Animals arrive one after another, never as a herd.
export const ANIMAL_GAP = 0.4;
export const ANIMAL_TRAVEL = 1.0;

export const ANIMAL_SPECS: readonly AnimalEntranceSpec[] = [
  // Fawns planted squarely on the sunlit background lawn with all four hooves visible
  {
    kind: "fawn",
    startX: -4.0,
    endX: -2.75,
    startZ: 0.95,
    endZ: 0.85,
    groundOffset: -0.3,
    height: 1.82,
    mirror: false,
    enterAt: FACE_READY + 0 * ANIMAL_GAP,
    arriveAt: FACE_READY + 0 * ANIMAL_GAP + ANIMAL_TRAVEL,
    hops: 0,
  },
  {
    kind: "rabbit",
    startX: 3.9,
    endX: 1.92,
    startZ: 1.3,
    endZ: 1.18,
    groundOffset: -0.26,
    height: 0.82,
    mirror: true,
    enterAt: FACE_READY + 1 * ANIMAL_GAP,
    arriveAt: FACE_READY + 1 * ANIMAL_GAP + ANIMAL_TRAVEL,
    hops: 5,
  },
  {
    kind: "rabbit",
    startX: -3.9,
    endX: -1.82,
    startZ: 1.3,
    endZ: 1.18,
    groundOffset: -0.26,
    height: 0.84,
    mirror: false,
    enterAt: FACE_READY + 2 * ANIMAL_GAP,
    arriveAt: FACE_READY + 2 * ANIMAL_GAP + ANIMAL_TRAVEL,
    hops: 5,
  },
  {
    kind: "fawn",
    startX: 4.0,
    endX: 2.85,
    startZ: 0.92,
    endZ: 0.82,
    groundOffset: -0.3,
    height: 1.74,
    mirror: true,
    enterAt: FACE_READY + 3 * ANIMAL_GAP,
    arriveAt: FACE_READY + 3 * ANIMAL_GAP + ANIMAL_TRAVEL,
    hops: 0,
  },
  {
    kind: "squirrel",
    startX: 3.9,
    endX: 3.85,
    startZ: 1.32,
    endZ: 1.22,
    groundOffset: -0.3,
    height: 0.84,
    mirror: true,
    enterAt: FACE_READY + 4 * ANIMAL_GAP,
    arriveAt: FACE_READY + 4 * ANIMAL_GAP + ANIMAL_TRAVEL,
    hops: 6,
  },
  {
    kind: "rabbit",
    startX: -3.9,
    endX: -3.78,
    startZ: 1.35,
    endZ: 1.25,
    groundOffset: -0.3,
    height: 0.8,
    mirror: false,
    enterAt: FACE_READY + 5 * ANIMAL_GAP,
    arriveAt: FACE_READY + 5 * ANIMAL_GAP + ANIMAL_TRAVEL,
    hops: 4,
  },
  {
    kind: "rabbit",
    startX: 3.9,
    endX: 0.96,
    startZ: 1.45,
    endZ: 1.3,
    groundOffset: -0.22,
    height: 0.72,
    mirror: true,
    enterAt: FACE_READY + 6 * ANIMAL_GAP,
    arriveAt: FACE_READY + 6 * ANIMAL_GAP + ANIMAL_TRAVEL,
    hops: 5,
  },
  {
    kind: "rabbit",
    startX: -3.9,
    endX: -0.88,
    startZ: 1.48,
    endZ: 1.32,
    groundOffset: -0.22,
    height: 0.72,
    mirror: false,
    enterAt: FACE_READY + 7 * ANIMAL_GAP,
    arriveAt: FACE_READY + 7 * ANIMAL_GAP + ANIMAL_TRAVEL,
    hops: 5,
  },
] as const;

// Normal wingspan, same class as the dancing butterflies, so the finale never
// reads as a giant insect suddenly filling the screen.
export const HERO_BUTTERFLY_SIZE = 0.62;
// Phase 1: the hero centres itself on the lens while still normal-sized.
export const APPROACH_END = FINALE_START + 1.4;
// Phase 2: from that centred spot it drifts in and grows, but stops short of
// filling the frame so the garden stays visible around its wings.
export const COVER_START = APPROACH_END;
// Share of the frame width the hero's wingspan takes on the held end frame.
// Kept below 1 so the finale never blanks the screen.
export const HERO_COVER_FRACTION = 0.62;

// Flat-wing scale that makes the hero's wingspan exactly HERO_COVER_FRACTION of
// the visible frame at the lens.
export function heroCoverEndScale(visibleWidth: number, visibleHeight: number): number {
  // Tall portrait frames are narrow, so aim at a blend of width and height;
  // wide frames keep the width-based target.
  const span = Math.max(visibleWidth, visibleHeight * 0.55) * HERO_COVER_FRACTION;
  return span / HERO_BUTTERFLY_SIZE;
}

export function evaluateHeroButterflyProgress(t: number): {
  visible: boolean;
  enterProgress: number;
  approachProgress: number;
  coverProgress: number;
  loopFade: number;
} {
  const enterProgress = smoothRange(t, BUTTERFLIES_START + 1.2, FINALE_START - 0.7);
  const loopFade = 1;
  return {
    visible: t >= BUTTERFLIES_START + 1.2,
    enterProgress,
    // Fly to the middle of the frame without changing size.
    approachProgress: smoothRange(t, FINALE_START, APPROACH_END),
    // Then grow gently, but only up to the capped wingspan on the held end frame.
    coverProgress: smoothRange(t, COVER_START, STORY_DURATION),
    loopFade,
  };
}
