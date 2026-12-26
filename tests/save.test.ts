import { describe, expect, it } from "vitest";
import { SAVE_KEY } from "../src/game/constants";
import { adModeForAge, defaultSave, loadSave, resetSave, sanitizeSave, writeSave } from "../src/game/save";
import { coinsForRun } from "../src/game/upgrades";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
    removeItem: (key: string) => {
      delete data[key];
    },
    data,
  };
}

describe("save and coins", () => {
  it("round-trips progress through storage", () => {
    const storage = memoryStorage();
    const save = {
      ...defaultSave(),
      coins: 240,
      slingshotLevel: 3,
      planeParts: 2,
      bestDistance: 188,
      ageBracket: "under13" as const,
      muted: true,
    };
    writeSave(save, storage);
    const loaded = loadSave(storage);
    expect(loaded.coins).toBe(240);
    expect(loaded.slingshotLevel).toBe(3);
    expect(loaded.planeParts).toBe(2);
    expect(loaded.bestDistance).toBe(188);
    expect(loaded.ageBracket).toBe("under13");
    expect(loaded.muted).toBe(true);
  });

  it("falls back to defaults for corrupt data", () => {
    const storage = memoryStorage({ [SAVE_KEY]: "{not json" });
    expect(loadSave(storage)).toEqual(defaultSave());
    expect(sanitizeSave({ coins: -12, planeParts: 99 }).coins).toBe(0);
    expect(sanitizeSave({ planeParts: 99 }).planeParts).toBe(4);
  });

  it("resets persisted progress", () => {
    const storage = memoryStorage();
    writeSave({ ...defaultSave(), coins: 90 }, storage);
    const fresh = resetSave(storage);
    expect(fresh.coins).toBe(0);
    expect(loadSave(storage).coins).toBe(0);
  });

  it("uses non-personalized test ads for under-13 players", () => {
    expect(adModeForAge("under13")).toBe("non-personalized-test");
    expect(adModeForAge("13plus")).toBe("standard-test");
  });

  it("always awards at least one coin for a completed run", () => {
    expect(coinsForRun(0, 0, 0, 0, false)).toBeGreaterThanOrEqual(1);
    expect(coinsForRun(150, 3, 2, 2, true)).toBeGreaterThan(coinsForRun(20, 0, 0, 0, false));
  });
});
