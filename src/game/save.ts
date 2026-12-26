import { LEVEL_COUNT, SAVE_KEY } from "./constants";
import type { AgeBracket, SaveData } from "./types";

export function defaultSave(): SaveData {
  return {
    version: 1,
    coins: 0,
    slingshotLevel: 0,
    incomeLevel: 0,
    currentLevel: 0,
    planeParts: 0,
    unlockedLevel: 0,
    bestDistance: 0,
    bestByLevel: Array.from({ length: LEVEL_COUNT }, () => 0),
    muted: false,
    ageBracket: null,
    adsRemoved: false,
    rocketCharges: 0,
    skipIts: 0,
    rocketArmed: false,
    levelsCleared: [],
  };
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function sanitizeSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== "object") return base;
  const data = raw as Record<string, unknown>;
  const age = data.ageBracket;
  // Saves written by the old Under 13 / 13+ gate are carried over to the 16+ checkbox.
  const ageBracket: AgeBracket | null =
    age === "under16" || age === "under13"
      ? "under16"
      : age === "16plus" || age === "13plus"
        ? "16plus"
        : null;
  const bestRaw = data.bestByLevel;
  const bestByLevel = Array.isArray(bestRaw)
    ? Array.from({ length: LEVEL_COUNT }, (_, i) => Math.max(0, asNumber(bestRaw[i], 0)))
    : base.bestByLevel;
  const levelsCleared = Array.isArray(data.levelsCleared)
    ? data.levelsCleared.filter((n): n is number => typeof n === "number" && n >= 0 && n < LEVEL_COUNT)
    : [];

  return {
    version: 1,
    coins: Math.max(0, Math.floor(asNumber(data.coins, 0))),
    slingshotLevel: Math.max(0, Math.floor(asNumber(data.slingshotLevel, 0))),
    incomeLevel: Math.max(0, Math.floor(asNumber(data.incomeLevel, 0))),
    currentLevel: Math.max(0, Math.min(LEVEL_COUNT - 1, Math.floor(asNumber(data.currentLevel, 0)))),
    planeParts: Math.max(0, Math.min(4, Math.floor(asNumber(data.planeParts, 0)))),
    unlockedLevel: Math.max(0, Math.min(LEVEL_COUNT - 1, Math.floor(asNumber(data.unlockedLevel, 0)))),
    bestDistance: Math.max(0, asNumber(data.bestDistance, 0)),
    bestByLevel,
    muted: asBool(data.muted, false),
    ageBracket,
    adsRemoved: asBool(data.adsRemoved, false),
    rocketCharges: Math.max(0, Math.floor(asNumber(data.rocketCharges, 0))),
    skipIts: Math.max(0, Math.floor(asNumber(data.skipIts, 0))),
    rocketArmed: asBool(data.rocketArmed, false),
    levelsCleared,
  };
}

export function loadSave(storage: Pick<Storage, "getItem"> | null = globalThis.localStorage): SaveData {
  if (!storage) return defaultSave();
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return sanitizeSave(JSON.parse(raw) as unknown);
  } catch {
    return defaultSave();
  }
}

export function writeSave(
  save: SaveData,
  storage: Pick<Storage, "setItem"> | null = globalThis.localStorage,
): void {
  if (!storage) return;
  storage.setItem(SAVE_KEY, JSON.stringify(sanitizeSave(save)));
}

export function resetSave(storage: Pick<Storage, "removeItem" | "setItem"> | null = globalThis.localStorage): SaveData {
  const fresh = defaultSave();
  if (storage) storage.removeItem(SAVE_KEY);
  writeSave(fresh, storage);
  return fresh;
}

export function adModeForAge(age: AgeBracket | null): "non-personalized-test" | "standard-test" {
  return age === "under16" ? "non-personalized-test" : "standard-test";
}
