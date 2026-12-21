import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("C:/Users/Prueb/AppData/Local/Temp/claude/s/934764514090/scratchpad/package.json");
const { chromium } = require("playwright-core");
const EXE = process.env.LOCALAPPDATA + "/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const browser = await chromium.launch({ executablePath: EXE, headless: true });
const page = await browser.newPage();
for (const sk of ["classic", "neon"]) for (const vp of ["mobile-390", "desktop-1440"]) for (const st of ["hops", "intro", "late"]) {
  const a = fs.readFileSync(`parity-before/${sk}/${vp}/${st}.png`).toString("base64");
  const b = fs.readFileSync(`parity-after/${sk}/${vp}/${st}.png`).toString("base64");
  const r = await page.evaluate(async ([a, b]) => {
    const load = (s) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = "data:image/png;base64," + s; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    const c = document.createElement("canvas"); c.width = ia.width; c.height = ia.height; const x = c.getContext("2d");
    x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data; x.drawImage(ib, 0, 0); const db = x.getImageData(0, 0, c.width, c.height).data;
    const t = [2, 4, 8, 16, 24]; const n = t.map(() => 0);
    for (let i = 0; i < da.length; i += 4) { const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2])); t.forEach((v, k) => { if (d > v) n[k]++; }); }
    return Object.fromEntries(t.map((v, k) => [">" + v, +((n[k] * 100) / (c.width * c.height)).toFixed(3)]));
  }, [a, b]);
  console.log(sk, vp, st, JSON.stringify(r));
}
await browser.close();
