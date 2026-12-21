// SPEC 16 parity captures with a fake clock (fixed seed, deterministic frames).
// Usage: node spec16-parity.mjs <outDir> [port]   → <outDir>/<skin>/<viewport>/<state>.png
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire("C:/Users/Prueb/AppData/Local/Temp/claude/s/934764514090/scratchpad/package.json");
const { chromium } = require("playwright-core");

const OUT = process.argv[2];
const BASE = `http://localhost:${process.argv[3] ?? 3100}`;
const EXE = process.env.LOCALAPPDATA + "/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const VPS = {
  "mobile-390": { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  "desktop-1440": { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: EXE, headless: true });
try {
  for (const skin of ["classic", "neon", "retro"]) {
    for (const [vpName, vp] of Object.entries(VPS)) {
      const dir = path.join(OUT, skin, vpName);
      fs.mkdirSync(dir, { recursive: true });
      const ctx = await browser.newContext({ ...vp, reducedMotion: "no-preference" });
      const page = await ctx.newPage();
      await page.clock.install({ time: new Date("2026-12-21T12:00:00Z") });
      await page.clock.pauseAt(new Date("2026-12-21T12:00:01Z"));
      await page.goto(`${BASE}/juegos/circuit-cross/jugar?skin=${skin}`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await sleep(1500); // hydration and first paint, without advancing the fake clock
      const canvas = page.locator("canvas").first();
      const shot = async (name) => {
        await sleep(150);
        await canvas.screenshot({ path: path.join(dir, `${name}.png`), animations: "allow" });
      };
      const run = async (ms) => { await page.clock.runFor(ms); };
      await run(400);
      await shot("intro");
      await run(5600);
      await shot("playing");
      for (let i = 0; i < 3; i++) { await page.keyboard.press("ArrowUp"); await run(260); }
      await run(400);
      await shot("hops");
      for (let i = 0; i < 10; i++) { await page.keyboard.press("ArrowUp"); await run(200); }
      await run(300);
      await shot("rush");
      await run(700);
      await shot("late");
      // Skin cycle three times (COLORES / SELECT) must come back to the same picture.
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
