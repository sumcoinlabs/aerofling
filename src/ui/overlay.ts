import { GAME_TITLE, LEVELS, SHOP_ITEMS } from "../game/constants";
import { adModeForAge } from "../game/save";
import { nextPartLabel } from "../game/planes";
import { upgradeCost } from "../game/upgrades";
import type { AgeBracket, GamePhase, RunResult, SaveData } from "../game/types";

export interface OverlayHandlers {
  onAge: (age: AgeBracket) => void;
  onBuy: (track: "slingshot" | "plane" | "income") => void;
  onRocketAd: () => void;
  onDoubleAd: () => void;
  onShopBuy: (id: string) => void;
  onMute: () => void;
  onReset: () => void;
  onContinue: () => void;
  onSelectLevel: (level: number) => void;
  onRocketHold: (held: boolean) => void;
}

export class Overlay {
  readonly root: HTMLElement;
  private handlers: OverlayHandlers;

  constructor(root: HTMLElement, handlers: OverlayHandlers) {
    this.root = root;
    this.handlers = handlers;
    this.root.innerHTML = this.template();
    this.bind();
  }

  render(opts: {
    phase: GamePhase;
    save: SaveData;
    distance: number;
    altitude: number;
    speed: number;
    coinsRun: number;
    hint: string;
    result: RunResult | null;
    pulling: boolean;
  }): void {
    const { phase, save } = opts;
    this.setText("coin-total", String(save.coins));
    this.setText("hud-distance", `${Math.max(0, opts.distance).toFixed(0)} m`);
    this.setText("hud-alt", `${Math.max(0, opts.altitude).toFixed(0)} m`);
    this.setText("hud-speed", `${Math.max(0, opts.speed * 3.6).toFixed(0)}`);
    this.setText("hud-best", `${save.bestDistance.toFixed(0)} m`);
    this.setText("hud-level", LEVELS[save.currentLevel]?.name ?? "Sunny Meadow");
    this.setText("hint", opts.pulling ? "Release to launch!" : opts.hint);
    this.el("hint").hidden = phase !== "flight" && phase !== "aim";
    void opts.coinsRun;
    this.setText("ad-mode", adModeForAge(save.ageBracket));

    const hud = this.el("hud");
    hud.hidden = phase === "age" || phase === "results";
    this.el("pad-ui").hidden = phase !== "pad";
    this.el("flight-ui").hidden = phase !== "flight";
    this.el("age-modal").hidden = phase !== "age";
    this.el("results-modal").hidden = phase !== "results";
    this.el("title-chip").hidden = phase === "flight";

    const planeLabel = nextPartLabel(save.planeParts, LEVELS[save.currentLevel].family);
    this.setText("btn-sling-cost", upgradeCost(save, "slingshot") ? `${upgradeCost(save, "slingshot")}` : "MAX");
    this.setText("btn-plane-label", planeLabel ? `Plane: ${planeLabel}` : "Plane Complete");
    this.setText("btn-plane-cost", upgradeCost(save, "plane") ? `${upgradeCost(save, "plane")}` : "—");
    this.setText("btn-income-cost", upgradeCost(save, "income") ? `${upgradeCost(save, "income")}` : "MAX");
    this.setText("btn-sling-lv", `Lv ${save.slingshotLevel}`);
    this.setText("btn-income-lv", `Lv ${save.incomeLevel}`);
    this.el("btn-rocket").textContent = save.rocketArmed
      ? "Rocket Armed"
      : save.skipIts > 0
        ? `Skip'it Rocket (${save.skipIts})`
        : "Watch Ad: Rocket";

    const muteBtn = this.el("btn-mute");
    muteBtn.textContent = save.muted ? "Unmute" : "Mute";

    if (opts.result) {
      this.setText("res-distance", `${opts.result.distance.toFixed(0)} m`);
      this.setText("res-rings", String(opts.result.ringsCollected));
      this.setText("res-targets", String(opts.result.targetsSmashed));
      this.setText("res-coins", String(opts.result.coinsEarned));
      this.setText("res-status", opts.result.finishedLevel ? "Finish line cleared!" : opts.result.crashed ? "Landed / crashed" : "Flight over");
      this.el("btn-double").hidden = opts.result.doubled;
    }

    const speedNeedle = this.el("speed-needle");
    const pct = Math.max(0, Math.min(1, opts.speed / 55));
    speedNeedle.style.transform = `rotate(${-120 + pct * 240}deg)`;

    const rocketBtn = this.el("btn-fire-rocket") as HTMLButtonElement;
    rocketBtn.disabled = !save.rocketArmed && save.rocketCharges <= 0;
  }

  showShop(open: boolean): void {
    this.el("shop-drawer").hidden = !open;
  }

  showSettings(open: boolean): void {
    this.el("settings-modal").hidden = !open;
  }

  showAd(message: string): void {
    this.setText("ad-copy", message);
    this.el("ad-modal").hidden = false;
  }

  hideAd(): void {
    this.el("ad-modal").hidden = true;
  }

  private template(): string {
    const shopButtons = SHOP_ITEMS.map(
      (item) =>
        `<button class="shop-item" data-shop="${item.id}" data-testid="shop-${item.id}"><strong>${item.name}</strong><span>${item.price} · TEST</span></button>`,
    ).join("");
    const levelButtons = LEVELS.map(
      (level) =>
        `<button class="level-chip" data-level="${level.id}" data-testid="level-${level.id}">${level.name}</button>`,
    ).join("");

    return `
      <div id="title-chip" class="title-chip">${GAME_TITLE}</div>
      <div id="hud" class="hud" hidden>
        <div class="hud-card"><span>Distance</span><strong id="hud-distance">0 m</strong></div>
        <div class="hud-card"><span>Altitude</span><strong id="hud-alt">0 m</strong></div>
        <div class="hud-card speedo">
          <span>Speed</span>
          <div class="gauge"><i id="speed-needle"></i></div>
          <strong id="hud-speed">0</strong>
        </div>
        <div class="hud-card"><span>Best</span><strong id="hud-best">0 m</strong></div>
        <div class="hud-card"><span>Coins</span><strong id="coin-total">0</strong></div>
      </div>
      <div id="hint" class="hint"></div>
      <div id="pad-ui" class="pad-ui">
        <div class="level-row" id="hud-level-wrap"><span id="hud-level">Sunny Meadow</span></div>
        <div class="level-select">${levelButtons}</div>
        <div class="upgrade-row">
          <button id="btn-sling" class="upgrade sling" data-testid="upgrade-slingshot">
            <em>Slingshot</em><b id="btn-sling-lv">Lv 0</b><span id="btn-sling-cost">40</span>
          </button>
          <button id="btn-plane" class="upgrade plane" data-testid="upgrade-plane">
            <em id="btn-plane-label">Plane: Left Wing</em><b>Evolve</b><span id="btn-plane-cost">28</span>
          </button>
          <button id="btn-income" class="upgrade income" data-testid="upgrade-income">
            <em>Income</em><b id="btn-income-lv">Lv 0</b><span id="btn-income-cost">35</span>
          </button>
        </div>
        <div class="pad-actions">
          <button id="btn-rocket" class="ghost" data-testid="rocket-ad">Watch Ad: Rocket</button>
          <button id="btn-shop" class="ghost" data-testid="open-shop">Shop</button>
          <button id="btn-settings" class="ghost" data-testid="open-settings">Settings</button>
          <button id="btn-mute" class="ghost" data-testid="mute-toggle">Mute</button>
        </div>
      </div>
      <div id="flight-ui" class="flight-ui" hidden>
        <button id="btn-fire-rocket" class="rocket-btn" data-testid="fire-rocket">Rocket</button>
      </div>
      <div id="age-modal" class="modal">
        <div class="panel">
          <h1>${GAME_TITLE}</h1>
          <p>Please confirm your age so test ads can use the right mode. This is stored only on this device.</p>
          <label class="age-check" for="age-16plus">
            <input type="checkbox" id="age-16plus" data-testid="age-16plus" checked />
            <span>I am 16 or older</span>
          </label>
          <button id="age-continue" data-testid="age-continue">Continue</button>
        </div>
      </div>
      <div id="results-modal" class="modal" hidden>
        <div class="panel">
          <h2>Flight Results</h2>
          <p id="res-status">Flight over</p>
          <ul class="results">
            <li>Distance <strong id="res-distance">0 m</strong></li>
            <li>Rings <strong id="res-rings">0</strong></li>
            <li>Balloons <strong id="res-targets">0</strong></li>
            <li>Coins <strong id="res-coins">0</strong></li>
          </ul>
          <button id="btn-double" class="ad" data-testid="double-coins">Watch Ad for 2x Coins (TEST)</button>
          <button id="btn-continue" data-testid="continue-pad">Back to Launch</button>
        </div>
      </div>
      <div id="shop-drawer" class="drawer" hidden>
        <div class="panel">
          <h2>Shop · Simulated IAPs</h2>
          <p>These buttons grant test rewards only. No real charges.</p>
          ${shopButtons}
          <button id="btn-close-shop" class="ghost">Close</button>
        </div>
      </div>
      <div id="settings-modal" class="modal" hidden>
        <div class="panel">
          <h2>Settings</h2>
          <p>Ad mode: <strong id="ad-mode">standard-test</strong></p>
          <button id="btn-reset" class="danger" data-testid="reset-progress">Reset Progress</button>
          <button id="btn-close-settings" class="ghost">Close</button>
        </div>
      </div>
      <div id="ad-modal" class="modal" hidden>
        <div class="panel">
          <h2>Test Rewarded Ad</h2>
          <p id="ad-copy">Playing a simulated ad…</p>
        </div>
      </div>
    `;
  }

  private bind(): void {
    this.el("age-continue").addEventListener("click", () => {
      const checked = (this.el("age-16plus") as HTMLInputElement).checked;
      this.handlers.onAge(checked ? "16plus" : "under16");
    });
    this.el("btn-sling").addEventListener("click", () => this.handlers.onBuy("slingshot"));
    this.el("btn-plane").addEventListener("click", () => this.handlers.onBuy("plane"));
    this.el("btn-income").addEventListener("click", () => this.handlers.onBuy("income"));
    this.el("btn-rocket").addEventListener("click", () => this.handlers.onRocketAd());
    this.el("btn-double").addEventListener("click", () => this.handlers.onDoubleAd());
    this.el("btn-continue").addEventListener("click", () => this.handlers.onContinue());
    this.el("btn-shop").addEventListener("click", () => this.showShop(true));
    this.el("btn-close-shop").addEventListener("click", () => this.showShop(false));
    this.el("btn-settings").addEventListener("click", () => this.showSettings(true));
    this.el("btn-close-settings").addEventListener("click", () => this.showSettings(false));
    this.el("btn-mute").addEventListener("click", () => this.handlers.onMute());
    this.el("btn-reset").addEventListener("click", () => this.handlers.onReset());
    this.root.querySelectorAll("[data-shop]").forEach((btn) => {
      btn.addEventListener("click", () => this.handlers.onShopBuy((btn as HTMLElement).dataset.shop ?? ""));
    });
    this.root.querySelectorAll("[data-level]").forEach((btn) => {
      btn.addEventListener("click", () => this.handlers.onSelectLevel(Number((btn as HTMLElement).dataset.level)));
    });
    const rocket = this.el("btn-fire-rocket");
    const hold = (held: boolean) => this.handlers.onRocketHold(held);
    rocket.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      hold(true);
    });
    rocket.addEventListener("pointerup", () => hold(false));
    rocket.addEventListener("pointerleave", () => hold(false));
  }

  private el(id: string): HTMLElement {
    const node = this.root.querySelector(`#${id}`);
    if (!node) throw new Error(`Missing #${id}`);
    return node as HTMLElement;
  }

  private setText(id: string, value: string): void {
    this.el(id).textContent = value;
  }
}
