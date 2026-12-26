import { describe, expect, it } from "vitest";
import { attachedParts, nextPart, nextPartLabel, planeStats } from "../src/game/planes";

describe("plane evolution", () => {
  it("starts as a bare fuselage with no attached parts", () => {
    expect(attachedParts(0)).toEqual([]);
    expect(nextPart(0)).toBe("leftWing");
    const stats = planeStats("paper", 0);
    expect(stats.hasLeftWing).toBe(false);
    expect(stats.hasEngine).toBe(false);
    expect(stats.thrust).toBe(0);
  });

  it("attaches parts in left wing, right wing, tail, engine order", () => {
    expect(attachedParts(1)).toEqual(["leftWing"]);
    expect(attachedParts(2)).toEqual(["leftWing", "rightWing"]);
    expect(attachedParts(3)).toEqual(["leftWing", "rightWing", "tail"]);
    expect(attachedParts(4)).toEqual(["leftWing", "rightWing", "tail", "engine"]);
    expect(nextPart(4)).toBeNull();
  });

  it("improves lift and unlocks thrust as parts are added", () => {
    const fuselage = planeStats("paper", 0);
    const oneWing = planeStats("paper", 1);
    const bothWings = planeStats("paper", 2);
    const tailed = planeStats("paper", 3);
    const complete = planeStats("paper", 4);
    expect(oneWing.lift).toBeGreaterThan(fuselage.lift);
    expect(bothWings.lift).toBeGreaterThan(oneWing.lift);
    expect(tailed.stability).toBeGreaterThan(bothWings.stability);
    expect(complete.thrust).toBeGreaterThan(0);
    expect(complete.lift).toBeGreaterThan(tailed.lift);
  });

  it("labels the jet engine on the final family", () => {
    expect(nextPartLabel(3, "jet")).toBe("Jet Engine");
    expect(nextPartLabel(3, "paper")).toBe("Propeller");
  });
});
