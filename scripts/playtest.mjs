import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const url = process.env.PLAYTEST_URL ?? "http://127.0.0.1:5173/";
const outDir = "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

function attachConsole(page, bucket) {
  page.on("console", (msg) => {
    if (msg.type() === "error") bucket.push(msg.text());
  });
  page.on("pageerror", (err) => bucket.push(String(err)));
}

async function waitPhase(page, phase, timeout = 15000) {
  await page.waitForFunction(
    (expected) => window.__AEROFLING__?.getState().phase === expected,
    phase,
    { timeout },
  );
}

async function runFlow(browser, viewport, label) {
  const errors = [];
  const page = await browser.newPage({ viewport, hasTouch: viewport.width < 500 });
  attachConsole(page, errors);
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-testid=age-continue]");
  if (!(await page.isChecked("[data-testid=age-16plus]"))) throw new Error("age checkbox should be checked by default");
  await page.screenshot({ path: `${outDir}/${label}_age_gate.png` });
  await page.click("[data-testid=age-continue]");
  await waitPhase(page, "pad");
  await page.screenshot({ path: `${outDir}/${label}_launchpad.png` });

  const canvas = page.locator("#game");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("canvas missing");
  const cx = box.x + box.width * 0.5;
  const cy = box.y + box.height * 0.55;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 20, cy + 140, { steps: 12 });
  await page.mouse.up();
  await waitPhase(page, "flight", 5000);
  await page.screenshot({ path: `${outDir}/${label}_flight.png` });

  await waitPhase(page, "results", 20000);
  await page.screenshot({ path: `${outDir}/${label}_results.png` });
  await page.click("[data-testid=continue-pad]");
  await waitPhase(page, "pad");

  await page.evaluate(() => window.__AEROFLING__?.grantCoins(400));
  await page.click("[data-testid=upgrade-plane]");
  const parts = await page.evaluate(() => window.__AEROFLING__?.getState().save.planeParts);
  if (parts !== 1) throw new Error(`expected left wing, got parts=${parts}`);
  await page.screenshot({ path: `${outDir}/${label}_upgrade.png` });

  await page.evaluate(() => window.__AEROFLING__?.launch(0.9));
  await waitPhase(page, "flight");
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(400);
  await page.keyboard.up("ArrowUp");
  await waitPhase(page, "results", 20000);
  await page.click("[data-testid=continue-pad]");
  await waitPhase(page, "pad");

  const title = await page.title();
  if (title !== "AeroFling") throw new Error(`unexpected title ${title}`);
  if (errors.length) throw new Error(`${label} console errors: ${errors.join(" | ")}`);
  await page.close();
  return { label, parts };
}

const browser = await chromium.launch({ headless: true });
try {
  const desktop = await runFlow(browser, { width: 1280, height: 720 }, "desktop");
  const mobile = await runFlow(browser, { width: 390, height: 844 }, "mobile");
  console.log(JSON.stringify({ ok: true, desktop, mobile }, null, 2));
} finally {
  await browser.close();
}
