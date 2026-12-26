import { describe, expect, it } from "vitest";
import { defaultSave } from "../src/game/save";
import {
  applyUpgrade,
  coinsForRun,
  incomeCost,
  incomeMultiplier,
  launchSpeed,
  planeCost,
  slingshotCost,
  unlockNextLevel,
  upgradeCost,
} from "../src/game/upgrades";

describe("upgrade math", () => {
  it("raises slingshot and income costs with level", () => {
    expect(slingshotCost(1)).toBeGreaterThan(slingshotCost(0));
    expect(incomeCost(2)).toBeGreaterThan(incomeCost(1));
    expect(planeCost(0, 1)).toBeGreaterThan(planeCost(0, 0));
    expect(planeCost(1, 0)).toBeGreaterThan(planeCost(0, 0));
  });

  it("spends coins and advances the chosen track", () => {
    const save = { ...defaultSave(), coins: 500 };
    const afterSling = applyUpgrade(save, "slingshot");
    expect(afterSling.slingshotLevel).toBe(1);
    expect(afterSling.coins).toBe(500 - slingshotCost(0));

    const afterPlane = applyUpgrade(afterSling, "plane");
    expect(afterPlane.planeParts).toBe(1);
    expect(afterPlane.coins).toBe(afterSling.coins - planeCost(0, 0));
  });

  it("refuses a purchase the player cannot afford", () => {
    const save = { ...defaultSave(), coins: 1 };
    expect(applyUpgrade(save, "income")).toEqual(save);
    expect(upgradeCost(save, "plane")).toBe(planeCost(0, 0));
  });

  it("scales launch speed and income payouts", () => {
    expect(launchSpeed(4, 1)).toBeGreaterThan(launchSpeed(0, 1));
    expect(launchSpeed(0, 1)).toBeGreaterThan(launchSpeed(0, 0.2));
    expect(incomeMultiplier(5)).toBeGreaterThan(incomeMultiplier(0));
    const cheap = coinsForRun(200, 2, 1, 0, false);
    const rich = coinsForRun(200, 2, 1, 6, false);
    const finished = coinsForRun(200, 2, 1, 0, true);
    expect(rich).toBeGreaterThan(cheap);
    expect(finished).toBeGreaterThan(cheap);
  });

  it("resets the plane to a fuselage when unlocking the next level", () => {
    const save = { ...defaultSave(), currentLevel: 0, planeParts: 4, unlockedLevel: 0 };
    const next = unlockNextLevel(save);
    expect(next.currentLevel).toBe(1);
    expect(next.planeParts).toBe(0);
    expect(next.unlockedLevel).toBe(1);
    expect(next.slingshotLevel).toBe(save.slingshotLevel);
  });
});
