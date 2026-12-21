// SPEC 16 step 2: which components re-render on a virtual gamepad press (dev build, React DevTools hook).
// Usage: node spec16-profiler.mjs <out.json> [port]
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("C:/Users/Prueb/AppData/Local/Temp/claude/s/934764514090/scratchpad/package.json");
const { chromium } = require("playwright-core");
const OUT = process.argv[2];
const BASE = `http://localhost:${process.argv[3] ?? 3101}`;
const EXE = process.env.LOCALAPPDATA + "/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const WATCH = ["ArcadePlayer", "Hud", "CrtScreen", "Gamepad", "CircuitCrossCanvas", "NeonAscentCanvas", "CircuitCrossPlayer", "NeonAscentPlayer"];

const HOOK = (watch) => {
  const counts = (window.__renders = { commits: 0 });
  const nameOf = (f) => (typeof f.type === "function" ? f.type.displayName || f.type.name : f.type && typeof f.type === "object" && f.type.type ? f.type.type.name : null);
  // Same rule as React DevTools: a subtree whose child fiber is reused (next.child === prev.child)
  // did not render; a function fiber rendered when it is new or has the PerformedWork flag (1).
  const visit = (next) => {
    const prev = next.alternate;
    const name = nameOf(next);
    if (name && watch.includes(name) && (!prev || (next.flags & 1) === 1)) counts[name] = (counts[name] || 0) + 1;
    if (prev && next.child === prev.child) return;
    for (let c = next.child; c; c = c.sibling) visit(c);
  };
  let id = 0;
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    renderers: new Map(), supportsFiber: true, isDisabled: false,
    inject(r) { this.renderers.set(++id, r); return id; },
    onCommitFiberRoot(_id, root) { counts.commits++; visit(root.current); },
    onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onScheduleFiberRoot() {}, checkDCE() {}, sub() { return () => {}; }, on() {}, off() {}, emit() {},
  };
};

const browser = await chromium.launch({ executablePath: EXE, headless: true });
const out = {};
try {
  for (const [game, a, b] of [["circuit-cross", "Izquierda", "Derecha"], ["neon-ascent", "Saltar a la izquierda", "Saltar a la derecha"]]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
    const page = await ctx.newPage();
    await page.addInitScript(HOOK, WATCH);
    await page.goto(`${BASE}/juegos/${game}/jugar?skin=neon`, { waitUntil: "networkidle", timeout: 120000 });
    await page.waitForTimeout(2500);
    await page.evaluate(() => { for (const k of Object.keys(window.__renders)) window.__renders[k] = 0; });
    const PRESSES = 6;
    for (let i = 0; i < PRESSES; i++) {
      await page.getByRole("button", { name: i % 2 ? b : a, exact: true }).tap();
      await page.waitForTimeout(300);
    }
    const r = await page.evaluate(() => ({ ...window.__renders }));
    // Each press also changes stats sometimes (score / level): count those commits separately by idling.
    await page.evaluate(() => { for (const k of Object.keys(window.__renders)) window.__renders[k] = 0; });
    await page.waitForTimeout(1800);
    const idle = await page.evaluate(() => ({ ...window.__renders }));
    out[game] = { presses: PRESSES, duringPresses: r, idle1800ms: idle };
    console.log(game, JSON.stringify(out[game]));
    await ctx.close();
  }
} finally {
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  await browser.close();
}
