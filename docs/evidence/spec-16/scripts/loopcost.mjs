// Game loop cost per frame: time spent inside requestAnimationFrame callbacks (the game's loop).
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("C:/Users/Prueb/AppData/Local/Temp/claude/s/934764514090/scratchpad/package.json");
const { chromium } = require("playwright-core");
const EXE = process.env.LOCALAPPDATA + "/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const [OUT, ...PORTS] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: EXE, headless: true });
const out = [];
for (const port of PORTS) for (const skin of ["classic", "neon", "retro"]) for (const cpu of [1, 4]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    const s = (window.__loop = { ms: 0, calls: 0, max: 0 });
    window.requestAnimationFrame = (cb) => raf((ts) => { const t0 = performance.now(); cb(ts); const d = performance.now() - t0; s.ms += d; s.calls++; if (d > s.max) s.max = d; });
  });
  const cdp = await ctx.newCDPSession(page);
  await page.goto(`http://localhost:${port}/juegos/circuit-cross/jugar?skin=${skin}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await sleep(2000);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  await page.evaluate(() => { window.__loop.ms = 0; window.__loop.calls = 0; window.__loop.max = 0; });
  await sleep(4000);
  const r = await page.evaluate(() => ({ ...window.__loop }));
  const row = { port: +port, skin, cpu, frames: r.calls, msPerFrame: +(r.ms / r.calls).toFixed(3), maxMs: +r.max.toFixed(2) };
  out.push(row); console.log(JSON.stringify(row));
  await ctx.close();
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
await browser.close();
