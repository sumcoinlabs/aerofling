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
      ageBracket: "under16" as const,
      muted: true,
    };
    writeSave(save, storage);
    const loaded = loadSave(storage);
    expect(loaded.coins).toBe(240);
    expect(loaded.slingshotLevel).toBe(3);
    expect(loaded.planeParts).toBe(2);
    expect(loaded.bestDistance).toBe(188);
    expect(loaded.ageBracket).toBe("under16");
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

  it("uses non-personalized test ads when the 16+ box was unchecked", () => {
    expect(adModeForAge("under16")).toBe("non-personalized-test");
    expect(adModeForAge("16plus")).toBe("standard-test");
    expect(adModeForAge(null)).toBe("standard-test");
  });

  it("carries old Under 13 / 13+ answers over to the 16+ checkbox", () => {
    expect(sanitizeSave({ ageBracket: "under13" }).ageBracket).toBe("under16");
    expect(sanitizeSave({ ageBracket: "13plus" }).ageBracket).toBe("16plus");
    expect(sanitizeSave({ ageBracket: "16plus" }).ageBracket).toBe("16plus");
    expect(sanitizeSave({ ageBracket: "under16" }).ageBracket).toBe("under16");
    expect(sanitizeSave({ ageBracket: "grownup" }).ageBracket).toBeNull();
  });

  it("always awards at least one coin for a completed run", () => {
    expect(coinsForRun(0, 0, 0, 0, false)).toBeGreaterThanOrEqual(1);
    expect(coinsForRun(150, 3, 2, 2, true)).toBeGreaterThan(coinsForRun(20, 0, 0, 0, false));
  });
});
