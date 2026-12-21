import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("C:/Users/Prueb/AppData/Local/Temp/claude/s/934764514090/scratchpad/package.json");
const { chromium } = require("playwright-core");
const EXE = process.env.LOCALAPPDATA + "/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const OUT = process.argv[2]; const PORT = process.argv[3] ?? 3100;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROBE = `(ms) => new Promise((resolve) => { const d = []; let last = null; const t0 = performance.now();
  function f(ts) { if (last !== null) d.push(ts - last); last = ts; if (ts - t0 < ms) requestAnimationFrame(f); else { const s = [...d].sort((a, b) => a - b);
  resolve({ frames: d.length, p95: +s[Math.floor(s.length * 0.95)].toFixed(1), max: +s[s.length - 1].toFixed(1), over33: d.filter((x) => x > 33.4).length }); } }
  requestAnimationFrame(f); })`;
const browser = await chromium.launch({ executablePath: EXE, headless: true });
const out = [];
for (const game of ["circuit-cross", "neon-ascent"]) for (const cpu of [4, 4, 4]) for (const mode of ["coords", "coords-warm"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await page.goto(`http://localhost:${PORT}/juegos/${game}/jugar?skin=neon`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await sleep(1600);
  const [a, b] = game === "circuit-cross" ? ["Izquierda", "Derecha"] : ["Saltar a la izquierda", "Saltar a la derecha"];
  const boxA = await page.getByRole("button", { name: a, exact: true }).boundingBox();
  const boxB = await page.getByRole("button", { name: b, exact: true }).boundingBox();
  if (mode === "coords-warm") { await page.touchscreen.tap(boxA.x + boxA.width / 2, boxA.y + boxA.height / 2); await sleep(600); }
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  const p = page.evaluate(`(${PROBE})(4000)`);
  const t0 = Date.now(); let i = 0;
  while (Date.now() - t0 < 3800) {
    const box = i % 2 ? boxB : boxA;
    if (mode === "locator") await page.getByRole("button", { name: i % 2 ? b : a, exact: true }).tap();
    else if (mode.startsWith("coords") && mode !== "coords-empty") await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    else if (mode === "coords-empty") await page.touchscreen.tap(195, 830);
    i++; await sleep(250);
  }
  const r = await p;
  out.push({ game, cpu, mode, taps: i, ...r });
  console.log(JSON.stringify(out.at(-1)));
  await ctx.close();
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
await browser.close();
