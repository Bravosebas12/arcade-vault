// SPEC 16 functional checks on the production build (fake clock where frames must be deterministic).
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("C:/Users/Prueb/AppData/Local/Temp/claude/s/934764514090/scratchpad/package.json");
const { chromium } = require("playwright-core");
const EXE = process.env.LOCALAPPDATA + "/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const PORT = process.argv[2] ?? 3100;
const SHOTS = process.argv[3];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MOBILE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 };
const browser = await chromium.launch({ executablePath: EXE, headless: true });
const results = {};

async function fakeClockPage(skin = "neon", vp = MOBILE) {
  const ctx = await browser.newContext(vp);
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const A = window.AudioContext;
    window.__audio = [];
    window.AudioContext = class extends A { constructor(...a) { super(...a); window.__audio.push(this); } };
  });
  await page.clock.install({ time: new Date("2026-12-21T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-21T12:00:01Z"));
  await page.goto(`http://localhost:${PORT}/juegos/circuit-cross/jugar?skin=${skin}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await sleep(1500);
  await page.clock.runFor(1800); // past the intro
  return { ctx, page };
}
const canvasPng = (page) => page.locator("canvas").first().screenshot();
const samePng = async (page, a, b) => page.evaluate(async ([a, b]) => {
  const load = (s) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = "data:image/png;base64," + s; });
  const [ia, ib] = await Promise.all([load(a), load(b)]);
  const c = document.createElement("canvas"); c.width = ia.width; c.height = ia.height; const x = c.getContext("2d");
  x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data; x.clearRect(0, 0, c.width, c.height); x.drawImage(ib, 0, 0); const db = x.getImageData(0, 0, c.width, c.height).data;
  let diff = 0; for (let i = 0; i < da.length; i++) if (da[i] !== db[i]) diff++; return diff;
}, [a.toString("base64"), b.toString("base64")]);

try {
  // 1. Each pad press moves exactly once: 3 × pad ▲ (one per frame window) = 3 × ArrowUp.
  const viaPad = await fakeClockPage();
  for (let i = 0; i < 3; i++) { await viaPad.page.getByRole("button", { name: "Arriba", exact: true }).tap(); await viaPad.page.clock.runFor(200); }
  await viaPad.page.clock.runFor(300);
  const padShot = await canvasPng(viaPad.page);
  const viaKeys = await fakeClockPage();
  for (let i = 0; i < 3; i++) { await viaKeys.page.keyboard.press("ArrowUp"); await viaKeys.page.clock.runFor(200); }
  await viaKeys.page.clock.runFor(300);
  const keyShot = await canvasPng(viaKeys.page);
  const score = (p) => p.locator(".av-player").first().evaluate(() => document.querySelector("canvas") && null);
  results.padEqualsKeys = { differingBytes: await samePng(viaPad.page, padShot, keyShot) };
  if (SHOTS) { fs.writeFileSync(`${SHOTS}/pad-3-up.png`, padShot); fs.writeFileSync(`${SHOTS}/keys-3-up.png`, keyShot); }
  // Moved at all? Compare with a frame without presses.
  const still = await fakeClockPage();
  await still.page.clock.runFor(900);
  results.padMoved = { differingBytesVsNoInput: await samePng(viaPad.page, padShot, await canvasPng(still.page)) };
  await still.ctx.close();
  await viaKeys.ctx.close();

  await viaPad.ctx.close();
  // 2. START pauses, the audio is suspended; START again resumes and the audio runs (wide screen: START/SELECT visible).
  const wide = await fakeClockPage("neon", { viewport: { width: 1280, height: 900 }, hasTouch: true });
  const { page } = wide;
  await page.getByRole("button", { name: "Arriba", exact: true }).tap(); // unlocks the audio, like a player
  await page.clock.runFor(300);
  const audioState = () => page.evaluate(() => window.__audio.map((a) => a.state));
  results.audioBefore = await audioState();
  await page.getByRole("button", { name: "Pausa", exact: true }).first().tap();
  await page.clock.runFor(100); await sleep(300);
  results.pausedOverlay = await page.getByText("EN PAUSA").isVisible();
  results.audioPaused = await audioState();
  await page.getByRole("button", { name: "Pausa", exact: true }).first().tap();
  await page.clock.runFor(100); await sleep(300);
  results.audioResumed = await audioState();
  results.pausedOverlayAfterResume = await page.getByText("EN PAUSA").isVisible();
  await page.keyboard.press("KeyP"); // pause again: the board stays still while the skin changes
  await sleep(300);

  // 3. SELECT changes the skin; three changes come back to the same picture (cache emptied and rebuilt).
  const before = await canvasPng(page);
  const label = () => page.locator('button[aria-label^="COLORES:"]').getAttribute("aria-label");
  results.skinLabels = [await label()];
  for (let i = 0; i < 3; i++) { await page.getByRole("button", { name: "Cambiar colores", exact: true }).tap(); await sleep(250); results.skinLabels.push(await label()); }
  const after = await canvasPng(page);
  results.skinCycleSamePicture = { differingBytes: await samePng(page, before, after) };
  if (SHOTS) { fs.writeFileSync(`${SHOTS}/skin-cycle-before.png`, before); fs.writeFileSync(`${SHOTS}/skin-cycle-after.png`, after); }
  await wide.ctx.close();
} finally {
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
}
