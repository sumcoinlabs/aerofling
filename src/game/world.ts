import { LEVELS } from "./constants";
import type { BiomeId, LevelDef } from "./types";

export interface RingDef {
  x: number;
  y: number;
  z: number;
  radius: number;
  kind: "coin" | "speed";
}

export interface ObstacleDef {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  kind: "tower" | "arch" | "rock";
}

export interface TargetDef {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface CourseDef {
  level: LevelDef;
  rings: RingDef[];
  obstacles: ObstacleDef[];
  targets: TargetDef[];
}

export function levelById(id: number): LevelDef {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, id))] ?? LEVELS[0];
}

export function terrainHeight(biome: BiomeId, x: number, z: number): number {
  if (biome === "meadow") {
    return 0.55 * Math.sin(x * 0.018) + 0.28 * Math.sin(z * 0.07) + 0.12 * Math.sin(x * 0.05 + z * 0.03);
  }
  if (biome === "canyon") {
    const ridge = Math.abs(z) * 0.045;
    return 0.35 * Math.sin(x * 0.014) + ridge + 0.4 * Math.sin(x * 0.03 + 1.2);
  }
  return 0.12 * Math.sin(x * 0.01) + 0.08 * Math.cos(z * 0.04);
}

export function rampHeight(x: number): number {
  if (x < -10) return 5.2;
  if (x > 8) return 1.35;
  const t = (x + 10) / 18;
  return 5.2 - t * 3.85;
}

export function buildCourse(levelId: number): CourseDef {
  const level = levelById(levelId);
  const rings: RingDef[] = [];
  const obstacles: ObstacleDef[] = [];
  const targets: TargetDef[] = [];
  const spacing = level.biome === "city" ? 48 : 42;

  for (let x = 36; x < level.finishX - 20; x += spacing) {
    const lane = Math.sin(x * 0.07 + levelId) * 3.2;
    const alt = 7.5 + Math.sin(x * 0.045) * 2.4 + levelId * 0.6;
    rings.push({
      x,
      y: alt,
      z: lane,
      radius: 3.1,
      kind: rings.length % 3 === 0 ? "speed" : "coin",
    });
  }

  for (let x = 70; x < level.finishX - 40; x += 78) {
    if (level.biome === "meadow") {
      obstacles.push({ x, y: 0, z: 9.5, w: 2.2, h: 8 + (x % 5), d: 2.2, kind: "tower" });
      obstacles.push({ x: x + 18, y: 0, z: -10, w: 2.4, h: 7, d: 2.4, kind: "tower" });
    } else if (level.biome === "canyon") {
      obstacles.push({ x, y: 0, z: 8.2, w: 3.4, h: 12, d: 4.2, kind: "rock" });
      obstacles.push({ x: x + 22, y: 0, z: -8.4, w: 3.8, h: 14, d: 4.6, kind: "rock" });
      obstacles.push({ x: x + 40, y: 9.5, z: 0, w: 10, h: 1.1, d: 1.1, kind: "arch" });
    } else {
      obstacles.push({ x, y: 0, z: 11, w: 4.2, h: 16 + (x % 7), d: 4.2, kind: "tower" });
      obstacles.push({ x: x + 16, y: 0, z: -11.5, w: 4.6, h: 18, d: 4.6, kind: "tower" });
      obstacles.push({ x: x + 34, y: 11, z: 0, w: 12, h: 1.2, d: 1.2, kind: "arch" });
    }
  }

  for (let x = 54; x < level.finishX - 16; x += 64) {
    targets.push({
      x,
      y: 6.2 + (x % 3),
      z: Math.cos(x * 0.05) * 4.5,
      radius: 1.35,
    });
  }

  return { level, rings, obstacles, targets };
}

export function hitRing(px: number, py: number, pz: number, ring: RingDef): boolean {
  const dx = px - ring.x;
  const dy = py - ring.y;
  const dz = pz - ring.z;
  const radial = Math.hypot(dy, dz);
  return Math.abs(dx) < 1.6 && radial < ring.radius;
}

export function hitObstacle(px: number, py: number, pz: number, obstacle: ObstacleDef): boolean {
  if (obstacle.kind === "arch") {
    const inX = Math.abs(px - obstacle.x) < 1.1;
    const under = py < obstacle.y + obstacle.h && py > obstacle.y - 0.4;
    const side = Math.abs(pz - obstacle.z) > obstacle.w * 0.42;
    return inX && under && side;
  }
  const ground = 0;
  return (
    Math.abs(px - obstacle.x) < obstacle.w * 0.55 &&
    Math.abs(pz - obstacle.z) < obstacle.d * 0.55 &&
    py < ground + obstacle.h &&
    py > ground - 0.2
  );
}

export function hitTarget(px: number, py: number, pz: number, target: TargetDef): boolean {
  return Math.hypot(px - target.x, py - target.y, pz - target.z) < target.radius + 0.8;
}
