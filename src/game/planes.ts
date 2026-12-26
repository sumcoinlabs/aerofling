import { PART_ORDER, PARTS_PER_LEVEL } from "./constants";
import type { FamilyId, PlanePart, PlaneStats } from "./types";

interface FamilyBase {
  id: FamilyId;
  name: string;
  fuselageLift: number;
  wingLift: number;
  tailLift: number;
  drag: number;
  thrust: number;
  stallSpeed: number;
}

export const FAMILIES: Record<FamilyId, FamilyBase> = {
  paper: {
    id: "paper",
    name: "Cardboard Glider",
    fuselageLift: 0.025,
    wingLift: 0.42,
    tailLift: 0.16,
    drag: 0.8,
    thrust: 4.6,
    stallSpeed: 10.8,
  },
  biplane: {
    id: "biplane",
    name: "Vintage Biplane",
    fuselageLift: 0.03,
    wingLift: 0.44,
    tailLift: 0.17,
    drag: 0.74,
    thrust: 5.1,
    stallSpeed: 11.4,
  },
  jet: {
    id: "jet",
    name: "Harbor Jet",
    fuselageLift: 0.032,
    wingLift: 0.4,
    tailLift: 0.15,
    drag: 0.74,
    thrust: 5.0,
    stallSpeed: 12,
  },
};

export function clampParts(parts: number): number {
  if (!Number.isFinite(parts)) return 0;
  return Math.max(0, Math.min(PARTS_PER_LEVEL, Math.floor(parts)));
}

export function attachedParts(parts: number): PlanePart[] {
  return PART_ORDER.slice(0, clampParts(parts));
}

export function nextPart(parts: number): PlanePart | null {
  const n = clampParts(parts);
  return n >= PARTS_PER_LEVEL ? null : PART_ORDER[n];
}

export function nextPartLabel(parts: number, family: FamilyId): string | null {
  const part = nextPart(parts);
  if (!part) return null;
  if (part === "engine") return family === "jet" ? "Jet Engine" : "Propeller";
  if (part === "leftWing") return "Left Wing";
  if (part === "rightWing") return "Right Wing";
  return "Tail";
}

export function planeStats(family: FamilyId, parts: number): PlaneStats {
  const base = FAMILIES[family];
  const n = clampParts(parts);
  const hasLeftWing = n >= 1;
  const hasRightWing = n >= 2;
  const hasTail = n >= 3;
  const hasEngine = n >= 4;
  const wings = (hasLeftWing ? 1 : 0) + (hasRightWing ? 1 : 0);

  return {
    lift: base.fuselageLift + wings * base.wingLift + (hasTail ? base.tailLift : 0) + (hasEngine ? 0.03 : 0),
    drag: Math.max(0.45, base.drag - wings * 0.06 - (hasTail ? 0.04 : 0) - (hasEngine ? 0.03 : 0)),
    thrust: hasEngine ? base.thrust : 0,
    stability: hasTail ? 1 : hasRightWing ? 0.55 : hasLeftWing ? 0.4 : 0.22,
    stallSpeed: Math.max(7.5, base.stallSpeed - wings * 1.15 - (hasTail ? 0.4 : 0)),
    pitchRate: hasTail ? 1.85 : 0.72,
    yawRate: wings === 2 ? 1.45 : wings === 1 ? 0.55 : 0.22,
    rollBias: hasLeftWing && !hasRightWing ? -0.42 : 0,
    hasLeftWing,
    hasRightWing,
    hasTail,
    hasEngine,
  };
}

export function familyForLevel(level: number): FamilyId {
  if (level <= 0) return "paper";
  if (level === 1) return "biplane";
  return "jet";
}
