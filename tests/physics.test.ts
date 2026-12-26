import { describe, expect, it } from "vitest";
import { planeStats } from "../src/game/planes";
import {
  airspeed,
  glideDistance,
  isStalling,
  launchFromSlingshot,
  stepFlight,
} from "../src/game/physics";

describe("flight physics", () => {
  it("pulls an unpowered fuselage downward under gravity", () => {
    const stats = planeStats("paper", 0);
    const start = launchFromSlingshot(0, 0.8);
    let state = { ...start, vy: 0, y: 20 };
    for (let i = 0; i < 20; i += 1) {
      state = stepFlight(state, { pitch: 0, yaw: 0, rocket: false }, stats, 1 / 30);
    }
    expect(state.y).toBeLessThan(20);
    expect(state.vy).toBeLessThan(0);
  });

  it("lets a fully built plane glide farther than a bare fuselage", () => {
    const bare = glideDistance(planeStats("paper", 0), 0, 1, 8);
    const full = glideDistance(planeStats("paper", 4), 0, 1, 8);
    expect(full).toBeGreaterThan(bare + 8);
  });

  it("builds speed when the nose is dipped", () => {
    const stats = planeStats("paper", 4);
    let diving = launchFromSlingshot(2, 1);
    let level = { ...diving };
    for (let i = 0; i < 25; i += 1) {
      diving = stepFlight(diving, { pitch: -1, yaw: 0, rocket: false }, stats, 1 / 30);
      level = stepFlight(level, { pitch: 0, yaw: 0, rocket: false }, stats, 1 / 30);
    }
    expect(diving.speed).toBeGreaterThan(level.speed);
  });

  it("trades speed for lift when pulling up", () => {
    const stats = planeStats("biplane", 4);
    let climbing = launchFromSlingshot(3, 1);
    let straight = { ...climbing };
    for (let i = 0; i < 18; i += 1) {
      climbing = stepFlight(climbing, { pitch: 1, yaw: 0, rocket: false }, stats, 1 / 30);
      straight = stepFlight(straight, { pitch: 0, yaw: 0, rocket: false }, stats, 1 / 30);
    }
    expect(climbing.y).toBeGreaterThan(straight.y - 0.2);
    expect(climbing.speed).toBeLessThanOrEqual(straight.speed + 1.5);
  });

  it("stalls when pitched up hard at low speed", () => {
    const stats = planeStats("paper", 2);
    const slow = {
      ...launchFromSlingshot(0, 0.2),
      vx: 3,
      vy: 0.2,
      vz: 0,
      speed: 3,
      pitch: 0.7,
    };
    expect(isStalling(slow, stats)).toBe(true);
    const next = stepFlight(slow, { pitch: 1, yaw: 0, rocket: false }, stats, 1 / 20);
    expect(next.stalled).toBe(true);
    expect(airspeed(next)).toBeGreaterThan(0);
  });

  it("launches faster with a stronger slingshot", () => {
    const weak = launchFromSlingshot(0, 1);
    const strong = launchFromSlingshot(8, 1);
    expect(strong.speed).toBeGreaterThan(weak.speed);
    expect(strong.vx).toBeGreaterThan(weak.vx);
  });
});
