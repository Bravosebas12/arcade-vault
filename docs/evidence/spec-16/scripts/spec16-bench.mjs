// SPEC 16 bench: frames (skins × viewports × CPU), pad spikes (circuit-cross + neon-ascent),
// canvas calls per frame, load (slow 4G + CPU ×4). Usage: node spec16-bench.mjs <out.json> [port]
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("C:/Users/Prueb/AppData/Local/Temp/claude/s/934764514090/scratchpad/package.json");
const { chromium } = require("playwright-core");

const OUT = process.argv[2];
const BASE = `http://localhost:${process.argv[3] ?? 3100}`;
const EXE = process.env.LOCALAPPDATA + "/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const MOBILE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 };
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const SKINS = ["classic", "neon", "retro"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Canvas call counters + rAF frame counter (installed before the app).
const COUNTERS = () => {
  const P = CanvasRenderingContext2D.prototype;
  const c = (window.__cc = { draws: 0, glowDraws: 0, gradients: 0, dash: 0, measure: 0, font: 0, frames: 0 });
  for (const name of ["fillRect", "strokeRect", "fill", "stroke", "fillText", "drawImage"]) {
    const orig = P[name];
    P[name] = function (...a) { c.draws++; if (this.shadowBlur > 0) c.glowDraws++; return orig.apply(this, a); };
  }
  for (const [name, key] of [["createLinearGradient", "gradients"], ["createRadialGradient", "gradients"], ["setLineDash", "dash"], ["measureText", "measure"]]) {
    const orig = P[name];
    P[name] = function (...a) { c[key]++; return orig.apply(this, a); };
  }
  const fontDesc = Object.getOwnPropertyDescriptor(P, "font");
  Object.defineProperty(P, "font", { get: fontDesc.get, set(v) { c.font++; fontDesc.set.call(this, v); }, configurable: true });
  const raf = window.requestAnimationFrame.bind(window);
  const tick = () => { c.frames++; raf(tick); };
  raf(tick);
};

const FRAME_PROBE = `(ms) => new Promise((resolve) => {
  const d = []; let last = null; let longs = 0;
  const po = new PerformanceObserver((l) => { longs += l.getEntries().length; });
  try { po.observe({ type: "longtask" }); } catch {}
  const t0 = performance.now();
  function f(ts) { if (last !== null) d.push(ts - last); last = ts; if (ts - t0 < ms) requestAnimationFrame(f); else { po.disconnect();
    const s = [...d].sort((a, b) => a - b); const mean = d.reduce((a, b) => a + b, 0) / d.length;
    resolve({ frames: d.length, fps: +(1000 / mean).toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), max: +s[s.length - 1].toFixed(1), over33: d.filter((x) => x > 33.4).length, longTasks: longs }); } }
  requestAnimationFrame(f);
})`;

async function taskTime(cdp) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  return metrics.find((m) => m.name === "TaskDuration").value;
}

async function open(browser, vp, route, skin, cpu) {
  const ctx = await browser.newContext({ ...vp, reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  await page.addInitScript(COUNTERS);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  await page.goto(`${BASE}/juegos/${route}/jugar?skin=${skin}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.locator("canvas").first().waitFor();
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  return { ctx, page, cdp };
}

/** Probes `ms` of frames while `input(i)` runs every `every` ms. */
async function probe(page, cdp, ms, input, every = 230) {
  const t0task = await taskTime(cdp);
  const c0 = await page.evaluate(() => ({ ...window.__cc }));
  const p = page.evaluate(`(${FRAME_PROBE})(${ms})`);
  const start = Date.now();
  let i = 0;
  while (input && Date.now() - start < ms - 200) { await input(i++); await sleep(every); }
  const r = await p;
  const c1 = await page.evaluate(() => ({ ...window.__cc }));
  const f = c1.frames - c0.frames || 1;
  const per = (k) => +((c1[k] - c0[k]) / f).toFixed(1);
  r.taskMsPerFrame = +((((await taskTime(cdp)) - t0task) * 1000) / r.frames).toFixed(2);
  r.calls = { draws: per("draws"), glowDraws: per("glowDraws"), gradients: per("gradients"), setLineDash: per("dash"), measureText: per("measure"), fontSets: per("font") };
  r.inputs = i;
  return r;
}

const padInput = (page, a, b) => (i) => page.getByRole("button", { name: i % 2 ? b : a, exact: true }).tap();
const keyInput = (page) => (i) => page.keyboard.press(["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowRight", "ArrowLeft", "ArrowDown"][i % 6]);

async function frames(browser) {
  const out = [];
  for (const [vpName, vp] of [["mobile-390", MOBILE], ["desktop-1440", DESKTOP]]) {
    for (const skin of SKINS) {
      for (const cpu of [1, 4]) {
        const { ctx, page, cdp } = await open(browser, vp, "circuit-cross", skin, cpu);
        const intro = await probe(page, cdp, 1200, null);
        const idle = await probe(page, cdp, 3000, null);
        const playing = await probe(page, cdp, 4000, vp.hasTouch ? padInput(page, "Izquierda", "Derecha") : keyInput(page));
        const row = { game: "circuit-cross", vp: vpName, skin, cpu, intro, idle, playing };
        console.log(JSON.stringify({ vp: vpName, skin, cpu, idle: [idle.fps, idle.p95, idle.taskMsPerFrame, idle.calls.draws, idle.calls.glowDraws], playing: [playing.fps, playing.p95, playing.max, playing.over33, playing.taskMsPerFrame] }));
        out.push(row);
        await ctx.close();
      }
    }
  }
  // Shared pad check: NEON ASCENT (neon) on mobile with CPU ×4.
  for (const skin of ["neon"]) {
    const { ctx, page, cdp } = await open(browser, MOBILE, "neon-ascent", skin, 4);
    await sleep(800);
    const playing = await probe(page, cdp, 4000, padInput(page, "Saltar a la izquierda", "Saltar a la derecha"), 280);
    console.log(JSON.stringify({ game: "neon-ascent", skin, cpu: 4, playing: [playing.fps, playing.p95, playing.max, playing.over33, playing.taskMsPerFrame] }));
    out.push({ game: "neon-ascent", vp: "mobile-390", skin, cpu: 4, playing });
    await ctx.close();
  }
  return out;
}

async function load(browser, route, run) {
  const ctx = await browser.newContext(MOBILE);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const sizes = { js: 0, total: 0 };
  const types = new Map();
  cdp.on("Network.responseReceived", (e) => types.set(e.requestId, e.type));
  cdp.on("Network.loadingFinished", (e) => { sizes.total += e.encodedDataLength; if (types.get(e.requestId) === "Script") sizes.js += e.encodedDataLength; });
  await page.addInitScript(() => {
    window.__perf = { lcp: 0, cls: 0, fcp: 0, longs: [] };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === "first-contentful-paint") window.__perf.fcp = e.startTime; }).observe({ type: "paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.longs.push([e.startTime, e.duration]); }).observe({ type: "longtask", buffered: true });
  });
  await page.goto(`${BASE}/juegos/${route}/jugar`, { waitUntil: "load", timeout: 60000 });
  await sleep(4000);
  const p = await page.evaluate(() => {
    const fcp = window.__perf.fcp;
    const tbt = window.__perf.longs.filter(([s]) => s >= fcp).reduce((a, [, d]) => a + Math.max(0, d - 50), 0);
    return { fcp: Math.round(fcp), lcp: Math.round(window.__perf.lcp), cls: +window.__perf.cls.toFixed(3), tbt: Math.round(tbt) };
  });
  await ctx.close();
  return { route, run, ...p, jsKB: Math.round(sizes.js / 1024), totalKB: Math.round(sizes.total / 1024) };
}

const browser = await chromium.launch({ executablePath: EXE, headless: true });
const hz = await (async () => {
  const pg = await browser.newPage();
  const v = await pg.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => (++n < 120 ? requestAnimationFrame(f) : r(Math.round((n * 1000) / (performance.now() - t0)))); requestAnimationFrame(f); }));
  await pg.close();
  return v;
})();
console.log("refresh Hz", hz);
const result = { date: new Date().toISOString(), base: BASE, chromium: browser.version(), refreshHz: hz, frames: [], load: [] };
try {
  result.frames = await frames(browser);
  for (const route of ["circuit-cross", "circuit-cross", "circuit-cross", "neon-ascent"]) {
    const r = await load(browser, route, result.load.length);
    console.log(JSON.stringify(r));
    result.load.push(r);
  }
} finally {
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  await browser.close();
}
