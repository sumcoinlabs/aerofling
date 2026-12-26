import { GROUND_CLEARANCE, LEVELS, ROCKET_DURATION, ROCKET_THRUST, SHOP_ITEMS } from "./constants";
import { GameAudio } from "./audio";
import { InputController } from "./input";
import { familyForLevel, planeStats } from "./planes";
import { createFlightState, launchFromSlingshot, simulateTrajectory, stepFlight } from "./physics";
import { GameRenderer } from "./renderer";
import { adModeForAge, loadSave, resetSave, writeSave } from "./save";
import { applyUpgrade, coinsForRun, unlockNextLevel } from "./upgrades";
import { buildCourse, hitObstacle, hitRing, hitTarget, rampHeight, terrainHeight, type CourseDef } from "./world";
import { Overlay } from "../ui/overlay";
import type { AgeBracket, FlightState, GamePhase, RunResult, SaveData, UpgradeTrack } from "./types";

export class AeroFlingGame {
  private renderer: GameRenderer;
  private input: InputController;
  private audio = new GameAudio();
  private overlay: Overlay;
  private save: SaveData;
  private phase: GamePhase = "age";
  private course: CourseDef;
  private flight: FlightState = createFlightState();
  private pull = 0;
  private collectedRings = new Set<number>();
  private smashed = new Set<number>();
  private coinsRun = 0;
  private peakAlt = 0;
  private rocketTime = 0;
  private result: RunResult | null = null;
  private last = performance.now();
  private shopOpen = false;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.renderer = new GameRenderer(canvas);
    this.input = new InputController(canvas);
    this.save = loadSave();
    this.audio.setMuted(this.save.muted);
    this.course = buildCourse(this.save.currentLevel);
    this.phase = this.save.ageBracket ? "pad" : "age";
    this.overlay = new Overlay(uiRoot, {
      onAge: (age) => this.setAge(age),
      onBuy: (track) => this.buy(track),
      onRocketAd: () => this.watchRocketAd(),
      onDoubleAd: () => this.watchDoubleAd(),
      onShopBuy: (id) => this.buyShop(id),
      onMute: () => this.toggleMute(),
      onReset: () => this.reset(),
      onContinue: () => this.backToPad(),
      onSelectLevel: (level) => this.selectLevel(level),
      onRocketHold: (held) => this.input.setRocketHeld(held),
    });
    this.refreshWorld();
    this.exposeTestApi();
    requestAnimationFrame((t) => this.frame(t));
  }

  private refreshWorld(): void {
    const level = LEVELS[this.save.currentLevel];
    const family = familyForLevel(this.save.currentLevel);
    this.course = buildCourse(this.save.currentLevel);
    this.renderer.setLevel(level, this.course, family, this.save.planeParts, this.save.bestByLevel[this.save.currentLevel] ?? 0);
  }

  private frame(now: number): void {
    const dt = Math.min(0.033, (now - this.last) / 1000);
    this.last = now;
    if (this.phase === "pad" || this.phase === "aim") this.updatePad(dt);
    if (this.phase === "flight") this.updateFlight(dt);
    if (this.phase === "pad" || this.phase === "aim" || this.phase === "age" || this.phase === "results") {
      this.renderer.updatePad(this.pull, rampHeight(-1.2 - this.pull * 4.2) + 0.7);
      this.renderer.padCamera();
    }
    this.renderer.render(dt);
    this.paintUi();
    requestAnimationFrame((t) => this.frame(t));
  }

  private updatePad(_dt: number): void {
    if (this.shopOpen) return;
    if (this.input.pointer.down && this.input.isDragging) {
      this.phase = "aim";
      const delta = this.input.dragDelta();
      this.pull = Math.max(0, Math.min(1, (delta.y + Math.max(0, -delta.x) * 0.35) / 160));
      this.audio.unlock();
      this.audio.stretch(this.pull);
      const stats = planeStats(familyForLevel(this.save.currentLevel), this.save.planeParts);
      const preview = simulateTrajectory(launchFromSlingshot(this.save.slingshotLevel, Math.max(0.15, this.pull)), stats, 1.6);
      this.renderer.showTrajectory(preview);
    } else if (this.phase === "aim" && !this.input.pointer.down) {
      this.launch(Math.max(0.18, this.pull));
    }
  }

  private launch(power: number): void {
    this.audio.stopStretch();
    this.audio.launch();
    this.renderer.hideTrajectory();
    this.input.endDrag();
    this.flight = launchFromSlingshot(this.save.slingshotLevel, power);
    this.collectedRings = new Set();
    this.smashed = new Set();
    this.coinsRun = 0;
    this.peakAlt = this.flight.y;
    this.rocketTime = this.save.rocketArmed || this.save.rocketCharges > 0 ? ROCKET_DURATION : 0;
    if (this.save.rocketArmed) {
      this.save.rocketArmed = false;
    } else if (this.save.rocketCharges > 0) {
      this.save.rocketCharges -= 1;
    }
    this.persist();
    this.phase = "flight";
    this.pull = 0;
    this.renderer.snapChase(this.flight);
  }

  private updateFlight(dt: number): void {
    const stats = planeStats(familyForLevel(this.save.currentLevel), this.save.planeParts);
    const sample = this.input.sampleFlight();
    let rocket = 0;
    if (sample.rocket && this.rocketTime > 0) {
      rocket = ROCKET_THRUST;
      this.rocketTime -= dt;
      this.audio.whoosh();
    }
    this.flight = stepFlight(this.flight, sample, stats, dt, rocket);
    this.peakAlt = Math.max(this.peakAlt, this.flight.y);

    const level = LEVELS[this.save.currentLevel];
    this.course.rings.forEach((ring, i) => {
      if (this.collectedRings.has(i)) return;
      if (hitRing(this.flight.x, this.flight.y, this.flight.z, ring)) {
        this.collectedRings.add(i);
        this.coinsRun += ring.kind === "speed" ? 4 : 2;
        if (ring.kind === "speed") {
          this.flight.vx += 6;
        }
        this.audio.coin();
        this.renderer.burst(ring.x, ring.y, ring.z, 0xffd24a);
        this.renderer.markCollected(ring.x);
      }
    });
    this.course.targets.forEach((target, i) => {
      if (this.smashed.has(i)) return;
      if (hitTarget(this.flight.x, this.flight.y, this.flight.z, target)) {
        this.smashed.add(i);
        this.audio.pop();
        this.renderer.burst(target.x, target.y, target.z, 0xff5d8f);
        this.renderer.markCollected(target.x);
      }
    });

    let crashed = false;
    for (const obstacle of this.course.obstacles) {
      if (hitObstacle(this.flight.x, this.flight.y, this.flight.z, obstacle)) {
        crashed = true;
        break;
      }
    }

    const ground = Math.max(terrainHeight(level.biome, this.flight.x, this.flight.z), this.flight.x < 10 ? rampHeight(this.flight.x) : -999);
    const finished = this.flight.x >= level.finishX;
    if (finished) {
      this.endRun(false, true);
      return;
    }
    if (crashed || this.flight.y <= ground + GROUND_CLEARANCE) {
      this.flight.y = ground + GROUND_CLEARANCE * 0.5;
      this.endRun(true, false);
      return;
    }
    if (this.flight.x > level.finishX + 80 || Math.abs(this.flight.z) > 28) {
      this.endRun(true, false);
      return;
    }
    this.renderer.updateFlight(this.flight, dt, rocket > 0);
  }

  private endRun(crashed: boolean, finished: boolean): void {
    if (this.phase !== "flight") return;
    const distance = Math.max(0, this.flight.x);
    const earned = coinsForRun(distance, this.collectedRings.size, this.smashed.size, this.save.incomeLevel, finished) + this.coinsRun;
    this.result = {
      distance,
      altitudePeak: this.peakAlt,
      coinsEarned: earned,
      ringsCollected: this.collectedRings.size,
      targetsSmashed: this.smashed.size,
      finishedLevel: finished,
      crashed,
      doubled: false,
    };
    this.save.coins += earned;
    this.save.bestDistance = Math.max(this.save.bestDistance, distance);
    this.save.bestByLevel[this.save.currentLevel] = Math.max(this.save.bestByLevel[this.save.currentLevel] ?? 0, distance);
    if (finished) {
      this.audio.finish();
      this.save = unlockNextLevel(this.save);
    } else {
      this.audio.crash();
      this.renderer.burst(this.flight.x, this.flight.y, this.flight.z, 0xc2b280);
    }
    this.persist();
    this.refreshWorld();
    this.phase = "results";
    this.input.endDrag();
  }

  private backToPad(): void {
    this.phase = "pad";
    this.result = null;
    this.pull = 0;
    this.refreshWorld();
  }

  private buy(track: UpgradeTrack): void {
    const next = applyUpgrade(this.save, track);
    if (next === this.save) return;
    this.save = next;
    this.audio.upgrade();
    this.persist();
    this.refreshWorld();
  }

  private setAge(age: AgeBracket): void {
    this.save.ageBracket = age;
    this.persist();
    this.phase = "pad";
    this.audio.unlock();
  }

  private toggleMute(): void {
    this.save.muted = !this.save.muted;
    this.audio.setMuted(this.save.muted);
    this.persist();
  }

  private reset(): void {
    this.save = resetSave();
    this.audio.setMuted(false);
    this.phase = "age";
    this.overlay.showSettings(false);
    this.refreshWorld();
  }

  private selectLevel(level: number): void {
    if (level > this.save.unlockedLevel) return;
    this.save.currentLevel = level;
    if (!this.save.levelsCleared.includes(level) && level === this.save.unlockedLevel && this.save.planeParts > 4) {
      this.save.planeParts = 0;
    }
    this.persist();
    this.refreshWorld();
  }

  private watchRocketAd(): void {
    if (this.save.rocketArmed) return;
    if (this.save.skipIts > 0) {
      this.save.skipIts -= 1;
      this.save.rocketArmed = true;
      this.persist();
      return;
    }
    this.playTestAd("Rocket booster armed for the next launch.", () => {
      this.save.rocketArmed = true;
      this.persist();
    });
  }

  private watchDoubleAd(): void {
    if (!this.result || this.result.doubled) return;
    this.playTestAd("Doubling your test coin reward…", () => {
      if (!this.result || this.result.doubled) return;
      this.save.coins += this.result.coinsEarned;
      this.result = { ...this.result, coinsEarned: this.result.coinsEarned * 2, doubled: true };
      this.persist();
    });
  }

  private playTestAd(doneMessage: string, onDone: () => void): void {
    const mode = adModeForAge(this.save.ageBracket);
    if (this.save.adsRemoved) {
      onDone();
      return;
    }
    this.overlay.showAd(`Simulated ${mode} ad. ${doneMessage}`);
    window.setTimeout(() => {
      this.overlay.hideAd();
      onDone();
    }, 900);
  }

  private buyShop(id: string): void {
    const item = SHOP_ITEMS.find((entry) => entry.id === id);
    if (!item) return;
    this.playTestAd(`Simulated purchase: ${item.name} ${item.price}.`, () => {
      if (item.id === "removeAds") this.save.adsRemoved = true;
      this.save.coins += item.coins;
      this.save.skipIts += item.skipIts;
      this.save.slingshotLevel += item.slingshot;
      this.audio.upgrade();
      this.persist();
    });
  }

  private persist(): void {
    writeSave(this.save);
  }

  private paintUi(): void {
    const hint =
      this.phase === "pad"
        ? "Drag back on the ramp to stretch the slingshot, then release."
        : this.phase === "aim"
          ? "Release to launch!"
          : this.phase === "flight"
            ? "Drag or use WASD / arrows to pitch and bank. Hold Rocket or Space to boost."
            : "";
    this.overlay.render({
      phase: this.phase,
      save: this.save,
      distance: this.phase === "flight" ? this.flight.x : 0,
      altitude: this.phase === "flight" ? this.flight.y : 0,
      speed: this.phase === "flight" ? this.flight.speed : 0,
      coinsRun: this.coinsRun,
      hint,
      result: this.result,
      pulling: this.phase === "aim",
    });
  }

  private exposeTestApi(): void {
    window.__AEROFLING__ = {
      getState: () => ({
        phase: this.phase,
        save: this.save,
        flight: this.flight,
        result: this.result,
      }),
      skipAge: () => this.setAge("16plus"),
      grantCoins: (n: number) => {
        this.save.coins += n;
        this.persist();
      },
      launch: (power = 0.85) => {
        if (this.phase === "pad" || this.phase === "aim") this.launch(power);
      },
      buy: (track: UpgradeTrack) => this.buy(track),
      forceLand: () => {
        if (this.phase === "flight") this.endRun(true, false);
      },
    };
  }
}

declare global {
  interface Window {
    __AEROFLING__?: {
      getState: () => {
        phase: GamePhase;
        save: SaveData;
        flight: FlightState;
        result: RunResult | null;
      };
      skipAge: () => void;
      grantCoins: (n: number) => void;
      launch: (power?: number) => void;
      buy: (track: UpgradeTrack) => void;
      forceLand: () => void;
    };
  }
}

export function boot(): void {
  const canvas = document.querySelector<HTMLCanvasElement>("#game");
  const ui = document.querySelector<HTMLElement>("#ui");
  if (!canvas || !ui) throw new Error("AeroFling failed to find canvas or UI root");
  new AeroFlingGame(canvas, ui);
}
