import type { LevelDef, PlanePart } from "./types";

export const SAVE_KEY = "aerofling-save-v1";
export const GAME_TITLE = "AeroFling";

export const PART_ORDER: PlanePart[] = ["leftWing", "rightWing", "tail", "engine"];

export const PART_LABELS: Record<PlanePart, string> = {
  leftWing: "Left Wing",
  rightWing: "Right Wing",
  tail: "Tail",
  engine: "Propeller",
};

export const MAX_SLINGSHOT = 25;
export const MAX_INCOME = 25;
export const PARTS_PER_LEVEL = 4;
export const LEVEL_COUNT = 3;

export const GRAVITY = 22;
export const GROUND_CLEARANCE = 0.85;
export const STALL_AOA = 0.32;
export const ROCKET_THRUST = 34;
export const ROCKET_DURATION = 2.4;

export const LEVELS: LevelDef[] = [
  {
    id: 0,
    name: "Sunny Meadow",
    family: "paper",
    biome: "meadow",
    finishX: 360,
    skyTop: 0x4eb4ff,
    skyHorizon: 0xd8f1ff,
    fog: 0xc5e8ff,
    ground: 0x6fbf4a,
    accent: 0xffd166,
  },
  {
    id: 1,
    name: "Redstone Canyon",
    family: "biplane",
    biome: "canyon",
    finishX: 560,
    skyTop: 0x3d7ec9,
    skyHorizon: 0xffc48a,
    fog: 0xe8b07a,
    ground: 0xc46a3a,
    accent: 0xff8a4c,
  },
  {
    id: 2,
    name: "Harbor Skyline",
    family: "jet",
    biome: "city",
    finishX: 760,
    skyTop: 0x1b3f78,
    skyHorizon: 0xf2b07a,
    fog: 0x8aa4c8,
    ground: 0x5d6b78,
    accent: 0x7cf0ff,
  },
];

export const SHOP_ITEMS = [
  { id: "removeAds", name: "Remove Ads", price: "$2.99", coins: 0, skipIts: 0, slingshot: 0 },
  { id: "starter", name: "Starter Pack", price: "$3.99", coins: 600, skipIts: 3, slingshot: 2 },
  { id: "coinsSmall", name: "Pouch of Coins", price: "$0.99", coins: 250, skipIts: 0, slingshot: 0 },
  { id: "coinsLarge", name: "Chest of Coins", price: "$4.99", coins: 1600, skipIts: 0, slingshot: 0 },
] as const;
