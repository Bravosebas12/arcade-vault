// Pixel diff of two parity trees. Usage: node spec16-diff.mjs <beforeDir> <afterDir> <diffDir> <out.json>
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire("C:/Users/Prueb/AppData/Local/Temp/claude/s/934764514090/scratchpad/package.json");
const { chromium } = require("playwright-core");
const [A, B, D, OUT] = process.argv.slice(2);
const EXE = process.env.LOCALAPPDATA + "/ms-playwright/chromium-1243/chrome-win64/chrome.exe";

const files = [];
for (const skin of fs.readdirSync(A)) for (const vp of fs.readdirSync(path.join(A, skin))) for (const f of fs.readdirSync(path.join(A, skin, vp))) files.push(path.join(skin, vp, f));

const browser = await chromium.launch({ executablePath: EXE, headless: true });
const page = await browser.newPage();
const out = [];
for (const rel of files) {
  const a = fs.readFileSync(path.join(A, rel)).toString("base64");
  const bPath = path.join(B, rel);
  if (!fs.existsSync(bPath)) { out.push({ file: rel, missing: true }); continue; }
  const b = fs.readFileSync(bPath).toString("base64");
  const r = await page.evaluate(async ([a, b]) => {
    const load = (s) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = "data:image/png;base64," + s; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    const w = ia.width, h = ia.height;
    if (w !== ib.width || h !== ib.height) return { sizeMismatch: [w, h, ib.width, ib.height] };
    const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
    x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, w, h).data;
    x.clearRect(0, 0, w, h); x.drawImage(ib, 0, 0); const db = x.getImageData(0, 0, w, h);
    const out = x.createImageData(w, h);
    let any = 0, strong = 0, maxd = 0; const sc = h / 560; const reg = { hud: 0, board: 0, battery: 0 };
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.max(Math.abs(da[i] - db.data[i]), Math.abs(da[i + 1] - db.data[i + 1]), Math.abs(da[i + 2] - db.data[i + 2]));
      if (d > maxd) maxd = d;
      if (d > 0) any++;
      if (d > 24) { strong++; const y = Math.floor(i / 4 / w) / sc; reg[y < 35 ? "hud" : y >= 525 ? "battery" : "board"]++; }
      const g = (da[i] + da[i + 1] + da[i + 2]) / 12;
      out.data[i] = d > 24 ? 255 : d > 0 ? 255 : g; out.data[i + 1] = d > 24 ? 0 : d > 0 ? 200 : g; out.data[i + 2] = d > 24 ? 80 : d > 0 ? 0 : g; out.data[i + 3] = 255;
    }
    x.putImageData(out, 0, 0);
    const pct = (n) => +((n * 100) / (w * h)).toFixed(3); return { regions: { hud: pct(reg.hud), board: pct(reg.board), battery: pct(reg.battery) }, w, h, anyPct: +((any * 100) / (w * h)).toFixed(3), strongPct: +((strong * 100) / (w * h)).toFixed(3), maxDelta: maxd, png: c.toDataURL("image/png").split(",")[1] };
  }, [a, b]);
  if (r.png) { fs.mkdirSync(path.dirname(path.join(D, rel)), { recursive: true }); fs.writeFileSync(path.join(D, rel), Buffer.from(r.png, "base64")); delete r.png; }
  out.push({ file: rel, ...r });
  console.log(rel, JSON.stringify(r));
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
await browser.close();
