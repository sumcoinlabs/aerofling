import { GRAVITY, STALL_AOA } from "./constants";
import { launchSpeed } from "./upgrades";
import type { FlightInput, FlightState, PlaneStats } from "./types";

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function createFlightState(partial: Partial<FlightState> = {}): FlightState {
  return {
    x: 0,
    y: 4,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    pitch: 0.12,
    yaw: 0,
    roll: 0,
    speed: 0,
    stalled: false,
    grounded: false,
    ...partial,
  };
}

export function headingVector(pitch: number, yaw: number): { x: number; y: number; z: number } {
  const cp = Math.cos(pitch);
  return {
    x: cp * Math.cos(yaw),
    y: Math.sin(pitch),
    z: cp * Math.sin(yaw),
  };
}

export function airspeed(state: FlightState): number {
  return Math.hypot(state.vx, state.vy, state.vz);
}

export function flightPathAngle(state: FlightState): number {
  const horiz = Math.hypot(state.vx, state.vz);
  return Math.atan2(state.vy, Math.max(0.001, horiz));
}

export function isStalling(state: FlightState, stats: PlaneStats): boolean {
  const aoa = state.pitch - flightPathAngle(state);
  return airspeed(state) < stats.stallSpeed && aoa > STALL_AOA;
}

export function launchFromSlingshot(
  slingshotLevel: number,
  pull: number,
  rampAngle = 0.42,
): FlightState {
  const speed = launchSpeed(slingshotLevel, pull);
  return createFlightState({
    x: 2,
    y: 5.2,
    z: 0,
    vx: Math.cos(rampAngle) * speed,
    vy: Math.sin(rampAngle) * speed + 1.1,
    vz: 0,
    pitch: rampAngle,
    yaw: 0,
    roll: 0,
    speed,
    stalled: false,
    grounded: false,
  });
}

export function stepFlight(
  state: FlightState,
  input: FlightInput,
  stats: PlaneStats,
  dt: number,
  rocketThrust = 0,
): FlightState {
  const next = { ...state };
  const pitchCmd = clamp(input.pitch, -1, 1);
  const yawCmd = clamp(input.yaw, -1, 1);

  next.pitch = clamp(next.pitch + pitchCmd * stats.pitchRate * dt, -0.95, 0.82);
  next.yaw += yawCmd * stats.yawRate * dt;
  const targetRoll = -yawCmd * 0.72 + stats.rollBias;
  next.roll += (targetRoll - next.roll) * Math.min(1, (4 + 5 * stats.stability) * dt);

  const path = flightPathAngle(next);
  if (stats.hasTail && Math.abs(pitchCmd) < 0.08) {
    next.pitch += (path - next.pitch) * 1.1 * dt;
  }

  const speed = airspeed(next);
  const heading = headingVector(next.pitch, next.yaw);
  const thrust = stats.thrust + Math.max(0, rocketThrust);
  next.vx += heading.x * thrust * dt;
  next.vy += heading.y * thrust * dt;
  next.vz += heading.z * thrust * dt;

  next.vy -= GRAVITY * dt;

  const aoa = next.pitch - path;
  const stalled = speed < stats.stallSpeed && aoa > STALL_AOA;
  next.stalled = stalled;
  const aoaFactor = stalled ? 0.1 : clamp(0.32 + aoa * 1.55, 0.04, 1.4);
  const rawLift = stats.lift * speed * speed * aoaFactor * 0.07;
  const lift = Math.min(rawLift, GRAVITY * (0.42 + stats.lift * 0.52));
  next.vy += lift * dt;

  if (pitchCmd > 0.05 && speed > 1) {
    const trade = pitchCmd * 5.5 * dt;
    next.vx *= 1 - trade * 0.035;
    next.vz *= 1 - trade * 0.035;
    next.vy += pitchCmd * speed * 0.08 * dt;
  }

  if (next.pitch < -0.04) {
    const dive = -next.pitch * 11 * dt;
    next.vx += heading.x * dive;
    next.vy += heading.y * dive * 0.25;
    next.vz += heading.z * dive;
  }

  const spd = airspeed(next);
  if (spd > 0.001) {
    const drag = stats.drag * spd * spd * 0.011;
    next.vx -= (next.vx / spd) * drag * dt;
    next.vy -= (next.vy / spd) * drag * dt;
    next.vz -= (next.vz / spd) * drag * dt;
  }

  const align = (1.1 + 1.4 * stats.stability) * dt;
  const alignedSpeed = airspeed(next);
  next.vx += (heading.x * alignedSpeed - next.vx) * align;
  next.vy += (heading.y * alignedSpeed - next.vy) * align;
  next.vz += (heading.z * alignedSpeed - next.vz) * align;

  if (stalled) {
    next.pitch -= 0.95 * dt;
    next.vy -= 6 * dt;
  }

  next.x += next.vx * dt;
  next.y += next.vy * dt;
  next.z += next.vz * dt;
  next.speed = airspeed(next);
  return next;
}

export function simulateTrajectory(
  start: FlightState,
  stats: PlaneStats,
  seconds: number,
  dt = 1 / 30,
): FlightState[] {
  const points: FlightState[] = [{ ...start }];
  let current = { ...start };
  const idle: FlightInput = { pitch: 0, yaw: 0, rocket: false };
  const steps = Math.max(1, Math.floor(seconds / dt));
  for (let i = 0; i < steps; i += 1) {
    current = stepFlight(current, idle, stats, dt, 0);
    points.push({ ...current });
    if (current.y < 1.2) break;
  }
  return points;
}

export function glideDistance(
  familyStats: PlaneStats,
  slingshotLevel: number,
  pull: number,
  maxSeconds = 12,
): number {
  const start = launchFromSlingshot(slingshotLevel, pull);
  const path = simulateTrajectory(start, familyStats, maxSeconds);
  return path[path.length - 1]?.x ?? start.x;
}
