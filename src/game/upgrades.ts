import { LEVEL_COUNT, MAX_INCOME, MAX_SLINGSHOT, PARTS_PER_LEVEL } from "./constants";
import { clampParts, nextPart } from "./planes";
import type { SaveData, UpgradeTrack } from "./types";

export function slingshotCost(level: number): number {
  const n = Math.max(0, Math.floor(level));
  return Math.floor(40 * Math.pow(1.38, n));
}

export function incomeCost(level: number): number {
  const n = Math.max(0, Math.floor(level));
  return Math.floor(35 * Math.pow(1.42, n));
}

export function planeCost(level: number, parts: number): number {
  const table = [28, 52, 90, 150];
  const idx = clampParts(parts);
  if (idx >= PARTS_PER_LEVEL) return 0;
  const levelMul = 1 + Math.max(0, level) * 0.55;
  return Math.floor(table[idx] * levelMul);
}

export function upgradeCost(save: SaveData, track: UpgradeTrack): number {
  if (track === "slingshot") {
    return save.slingshotLevel >= MAX_SLINGSHOT ? 0 : slingshotCost(save.slingshotLevel);
  }
  if (track === "income") {
    return save.incomeLevel >= MAX_INCOME ? 0 : incomeCost(save.incomeLevel);
  }
  return planeCost(save.currentLevel, save.planeParts);
}

export function canBuy(save: SaveData, track: UpgradeTrack): boolean {
  const cost = upgradeCost(save, track);
  if (cost <= 0) return false;
  if (save.coins < cost) return false;
  if (track === "plane" && nextPart(save.planeParts) === null) return false;
  if (track === "slingshot" && save.slingshotLevel >= MAX_SLINGSHOT) return false;
  if (track === "income" && save.incomeLevel >= MAX_INCOME) return false;
  return true;
}

export function applyUpgrade(save: SaveData, track: UpgradeTrack): SaveData {
  if (!canBuy(save, track)) return save;
  const cost = upgradeCost(save, track);
  const next = { ...save, coins: save.coins - cost, bestByLevel: [...save.bestByLevel], levelsCleared: [...save.levelsCleared] };
  if (track === "slingshot") next.slingshotLevel += 1;
  if (track === "income") next.incomeLevel += 1;
  if (track === "plane") next.planeParts = clampParts(save.planeParts + 1);
  return next;
}

export function launchSpeed(slingshotLevel: number, pull: number): number {
  const level = Math.max(0, Math.min(MAX_SLINGSHOT, slingshotLevel));
  const tension = Math.max(0, Math.min(1, pull));
  return (20 + level * 1.7) * (0.34 + 0.66 * tension);
}

export function incomeMultiplier(incomeLevel: number): number {
  const level = Math.max(0, Math.min(MAX_INCOME, incomeLevel));
  return 1 + level * 0.18;
}

export function coinsForRun(
  distance: number,
  rings: number,
  targets: number,
  incomeLevel: number,
  finished: boolean,
): number {
  const mul = incomeMultiplier(incomeLevel);
  const distCoins = Math.max(0, distance) * 0.14 * mul;
  const ringCoins = rings * 6 * mul;
  const targetCoins = targets * 10 * mul;
  const finishBonus = finished ? 40 * mul : 0;
  return Math.max(1, Math.floor(distCoins + ringCoins + targetCoins + finishBonus));
}

export function unlockNextLevel(save: SaveData): SaveData {
  const nextLevel = Math.min(LEVEL_COUNT - 1, save.currentLevel + 1);
  const cleared = save.levelsCleared.includes(save.currentLevel)
    ? [...save.levelsCleared]
    : [...save.levelsCleared, save.currentLevel];
  if (save.currentLevel >= LEVEL_COUNT - 1) {
    return { ...save, levelsCleared: cleared, unlockedLevel: LEVEL_COUNT - 1 };
  }
  return {
    ...save,
    levelsCleared: cleared,
    unlockedLevel: Math.max(save.unlockedLevel, nextLevel),
    currentLevel: nextLevel,
    planeParts: 0,
    bestByLevel: [...save.bestByLevel],
  };
}
