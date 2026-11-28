import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const baseUrl = process.env.FANGFAH_SHOTS_URL ?? "http://127.0.0.1:5173";
const outputDirectory = resolve("docs-shots");
await mkdir(outputDirectory, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
    : {}),
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.goto(`${baseUrl}/?demo=1`, { waitUntil: "domcontentloaded" });
  await page.locator(".maplibregl-canvas").waitFor({ state: "visible", timeout: 30000 });
  await page.waitForTimeout(6500);
  await page.screenshot({ path: resolve(outputDirectory, "00-demo-overview.png") });

  const beats = [
    [3, "03-live-listing.png"],
    [4, "04-pickup-group.png"],
    [5, "05-buyer-request.png"],
    [6, "06-farmer-acceptance.png"],
  ];
  for (const [step, filename] of beats) {
    await page.keyboard.press("Space");
    await page.waitForFunction((expected) =>
      document.querySelector(".demo-badge")?.textContent?.includes(`STEP ${expected}`), step,
    { timeout: 10000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: resolve(outputDirectory, filename) });
  }
  await page.keyboard.press("?");
  await page.locator(".help-dialog").waitFor({ state: "visible" });
  await page.screenshot({ path: resolve(outputDirectory, "07-keyboard-help.png") });
  await page.keyboard.press("?");

  const viewShots = [
    ["Map", "08-map-view.png", false],
    ["3D", "09-3d-energy-view.png", true],
    ["Satellite", "10-satellite-return.png", true],
  ];
  for (const [view, filename, sentinelVisible] of viewShots) {
    await page.keyboard.press("v");
    await page.waitForFunction((expectedView) =>
      document.querySelector(`.view-option[title="${expectedView} view"]`)?.getAttribute("aria-pressed") === "true",
    view);
    await page.waitForTimeout(3500);
    await page.locator(".imagery-badge").waitFor({ state: sentinelVisible ? "visible" : "hidden" });
    await page.screenshot({ path: resolve(outputDirectory, filename) });
  }
} finally {
  await browser.close();
}
