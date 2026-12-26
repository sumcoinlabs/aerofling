export type AgeBracket = "under16" | "16plus";

export type PlanePart = "leftWing" | "rightWing" | "tail" | "engine";

export type FamilyId = "paper" | "biplane" | "jet";

export type BiomeId = "meadow" | "canyon" | "city";

export type GamePhase = "age" | "pad" | "aim" | "flight" | "results";

export type UpgradeTrack = "slingshot" | "plane" | "income";

export interface FlightInput {
  pitch: number;
  yaw: number;
  rocket: boolean;
}

export interface FlightState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  pitch: number;
  yaw: number;
  roll: number;
  speed: number;
  stalled: boolean;
  grounded: boolean;
}

export interface PlaneStats {
  lift: number;
  drag: number;
  thrust: number;
  stability: number;
  stallSpeed: number;
  pitchRate: number;
  yawRate: number;
  rollBias: number;
  hasLeftWing: boolean;
  hasRightWing: boolean;
  hasTail: boolean;
  hasEngine: boolean;
}

export interface SaveData {
  version: 1;
  coins: number;
  slingshotLevel: number;
  incomeLevel: number;
  currentLevel: number;
  planeParts: number;
  unlockedLevel: number;
  bestDistance: number;
  bestByLevel: number[];
  muted: boolean;
  ageBracket: AgeBracket | null;
  adsRemoved: boolean;
  rocketCharges: number;
  skipIts: number;
  rocketArmed: boolean;
  levelsCleared: number[];
}

export interface RunResult {
  distance: number;
  altitudePeak: number;
  coinsEarned: number;
  ringsCollected: number;
  targetsSmashed: number;
  finishedLevel: boolean;
  crashed: boolean;
  doubled: boolean;
}

export interface LevelDef {
  id: number;
  name: string;
  family: FamilyId;
  biome: BiomeId;
  finishX: number;
  skyTop: number;
  skyHorizon: number;
  fog: number;
  ground: number;
  accent: number;
}
