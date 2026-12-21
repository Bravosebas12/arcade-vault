const { chromium } = require("../node_modules/playwright-core");
const fs = require("fs");
const path = require("path");
const REPO = "C:/Users/Prueb/orca/workspaces/arcade-vault/hearturchin";
const BASE = "http://localhost:3011";
const URL = BASE + "/juegos/asteroids/jugar";
const OUT = REPO + "/.playwright-screenshots/player/mobile-gamepad";
const exe = process.env.LOCALAPPDATA + "/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const results = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NOANIM = "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}";

async function prep(page) {
  await page.addStyleTag({ content: NOANIM });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo(0, 0));
}
async function shot(page, vp, name) {
  const dir = path.join(OUT, vp);
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, "asteroids-" + name + ".png") });
}
async function canvasShot(page, vp, name) {
  const dir = path.join(OUT, vp);
  fs.mkdirSync(dir, { recursive: true });
  await page.locator("canvas").screenshot({ path: path.join(dir, "asteroids-" + name + ".png") });
}
const measure = (page) =>
  page.evaluate(() => {
    const r = (el) => (el ? (({ x, y, width, height, bottom, right }) => ({ x, y, width, height, bottom, right }))(el.getBoundingClientRect()) : null);
    const crt = document.querySelector(".crt");
    const pad = document.querySelector(".av-gamepad");
    const canvas = document.querySelector("canvas");
    const btns = [...document.querySelectorAll(".hud-actions .btn")].map((b) => ({ text: b.textContent.trim(), ...r(b), fontSize: getComputedStyle(b).fontSize }));
    return {
      nav: !!document.querySelector(".av-nav"),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      canvas: r(canvas),
      canvasTouchAction: canvas && getComputedStyle(canvas).touchAction,
      canvasUserSelect: canvas && getComputedStyle(canvas).userSelect,
      crt: r(crt),
      gamepad: r(pad),
      gapCrtPad: crt && pad ? pad.getBoundingClientRect().top - crt.getBoundingClientRect().bottom : null,
      hudButtons: btns,
      brand: document.querySelector(".gp-brand")?.textContent,
      legend: document.querySelector(".gp-legend")?.textContent ?? null,
      disabled: [...document.querySelectorAll('.av-gamepad [aria-disabled="true"]')].map((b) => b.getAttribute("aria-label")),
      labels: [...document.querySelectorAll(".av-gamepad button")].map((b) => b.getAttribute("aria-label")),
      rotateNotice: document.querySelector(".av-rotate-notice")?.textContent ?? null,
      paused: !!document.querySelector(".crt .paused, [data-paused='true']"),
      orientation: screen.orientation?.type,
    };
  });
const center = async (page, sel) => {
  const b = await page.locator(sel).boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const onClass = (page, sel) => page.locator(sel).evaluate((el) => el.classList.contains("on"));

async function mobile(browser, vp, w, h, full) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, screen: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "networkidle" });
  await sleep(600);
  await prep(page);
  const m = await measure(page);
  results[vp] = { initial: m };
  await shot(page, vp, "playing");
  if (!full) return ctx.close();

  await sleep(3300); // the ship blinks (invincible) for its first 3 s
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const L = await center(page, ".dp-left");
  const R = await center(page, ".dp-right");
  const B = await center(page, ".ab.b");
  const A = await center(page, ".ab.a");
  const START = await center(page, ".hud-actions .btn >> nth=0");

  await canvasShot(page, vp, "rotate-before");
  await touch("touchStart", [{ x: L.x, y: L.y, id: 1 }]);
  await sleep(450);
  results[vp].leftHeldOn = await onClass(page, ".dp-left");
  await canvasShot(page, vp, "rotate-left-held-450ms");
  await touch("touchEnd", []);
  await sleep(50);
  results[vp].leftReleasedOn = await onClass(page, ".dp-left");
  await canvasShot(page, vp, "rotate-after-release");
  await sleep(400);
  await canvasShot(page, vp, "rotate-after-release-400ms");

  // ← + B together (two fingers)
  await touch("touchStart", [{ x: L.x, y: L.y, id: 1 }]);
  await touch("touchMove", [{ x: L.x, y: L.y, id: 1 }, { x: B.x, y: B.y, id: 2 }]);
  await touch("touchStart", [{ x: L.x, y: L.y, id: 1 }, { x: B.x, y: B.y, id: 2 }]);
  await sleep(500);
  results[vp].twoFingers = { left: await onClass(page, ".dp-left"), b: await onClass(page, ".ab.b") };
  await shot(page, vp, "rotate-and-thrust");
  await canvasShot(page, vp, "rotate-and-thrust-canvas");
  await touch("touchEnd", []);
  await sleep(100);

  // A tap fires one bullet; held A fires one
  await touch("touchStart", [{ x: A.x, y: A.y, id: 3 }]);
  await sleep(40);
  await canvasShot(page, vp, "fire-tap");
  await touch("touchEnd", []);
  // slide off ← and lift
  await touch("touchStart", [{ x: L.x, y: L.y, id: 4 }]);
  await sleep(100);
  await touch("touchMove", [{ x: L.x, y: L.y - 200, id: 4 }]);
  await sleep(100);
  results[vp].slideOffStillOn = await onClass(page, ".dp-left");
  await touch("touchEnd", []);
  await sleep(50);
  results[vp].slideOffAfterLift = await onClass(page, ".dp-left");

  // blur with ← held: rotation stops (compare two canvas captures after blur)
  await touch("touchStart", [{ x: L.x, y: L.y, id: 5 }]);
  await sleep(150);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await sleep(50);
  await canvasShot(page, vp, "blur-a");
  await sleep(400);
  await canvasShot(page, vp, "blur-b");
  await touch("touchEnd", []);

  // taps + double taps: no zoom/scroll/selection
  for (let i = 0; i < 10; i++) {
    await touch("touchStart", [{ x: A.x, y: A.y, id: 10 + i }]);
    await touch("touchEnd", []);
  }
  const cv = await center(page, "canvas");
  for (let i = 0; i < 4; i++) {
    await touch("touchStart", [{ x: cv.x, y: cv.y, id: 30 + i }]);
    await touch("touchEnd", []);
  }
  for (const p of [A, cv]) {
    for (let k = 0; k < 2; k++) {
      await touch("touchStart", [{ x: p.x, y: p.y, id: 50 + k }]);
      await touch("touchEnd", []);
      await sleep(60);
    }
  }
  await sleep(300);
  results[vp].noGestures = await page.evaluate(() => ({ scrollY: window.scrollY, scale: window.visualViewport.scale, selection: String(window.getSelection()) }));

  // disabled ↓ and SELECT
  results[vp].downDisabled = await page.locator(".dp-down").getAttribute("aria-disabled");
  results[vp].selectDisabled = await page.locator(".gp-pill:not(.primary)").getAttribute("aria-disabled");

  // pause: FIN/SALIR do not move
  const pos = () => page.evaluate(() => [...document.querySelectorAll(".hud-actions .btn")].map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), x: r.x, y: r.y }; }));
  const before = await pos();
  await page.locator(".hud-actions .btn").first().tap();
  await sleep(200);
  const after = await pos();
  results[vp].pausePositions = { before, after };
  await shot(page, vp, "paused");
  await canvasShot(page, vp, "paused-pad-before");
  await touch("touchStart", [{ x: L.x, y: L.y, id: 70 }]);
  await sleep(400);
  await touch("touchEnd", []);
  await canvasShot(page, vp, "paused-pad-after");
  // START resumes
  results[vp].pauseLabel = await page.locator(".hud-actions .btn").first().textContent();
  await ctx.close();
}

async function landscape(browser) {
  const vp = "mobile-844";
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, screen: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "networkidle" });
  await sleep(600);
  await prep(page);
  results[vp] = await measure(page);
  results[vp].pausedLabel = await page.locator(".hud-actions .btn").first().textContent();
  await shot(page, vp, "rotate-notice");
  await page.setViewportSize({ width: 390, height: 844 });
  await sleep(500);
  results[vp].backPortrait = { ...(await measure(page)), pausedLabel: await page.locator(".hud-actions .btn").first().textContent() };
  await shot(page, vp, "back-portrait");
  await ctx.close();
}

async function desktop(browser) {
  const vp = "desktop-1440";
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "networkidle" });
  await sleep(600);
  await prep(page);
  results[vp] = await measure(page);
  results[vp].padRow = await page.evaluate(() => {
    const t = (s) => document.querySelector(s).getBoundingClientRect().top;
    return { dpad: t(".gp-dpad"), mid: t(".gp-mid-frame"), actions: t(".gp-actions") };
  });
  await shot(page, vp, "playing");
  await sleep(3300);
  await canvasShot(page, vp, "keyboard-before");
  await page.keyboard.down("ArrowLeft");
  await sleep(450);
  await page.keyboard.up("ArrowLeft");
  await canvasShot(page, vp, "keyboard-left-450ms");
  results[vp].scrollAfterArrows = await page.evaluate(() => window.scrollY);
  await page.locator(".dp-left").scrollIntoViewIfNeeded();
  results[vp].scrollForPad = await page.evaluate(() => window.scrollY);
  const L = await center(page, ".dp-left");
  await page.mouse.move(L.x, L.y);
  await page.mouse.down();
  await sleep(450);
  results[vp].mouseHeldOn = await onClass(page, ".dp-left");
  await canvasShot(page, vp, "mouse-left-held");
  await page.mouse.up();
  // exits
  await page.getByRole("button", { name: /ARCADE VAULT/ }).first().click();
  await page.waitForURL(BASE + "/", { timeout: 10000 }).catch(() => {});
  results[vp].homeUrl = page.url();
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /SALIR/ }).click();
  await page.waitForURL(/\/juegos\/asteroids$/, { timeout: 10000 }).catch(() => {});
  results[vp].exitUrl = page.url();
  await ctx.close();
}

async function regressions(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  const page = await ctx.newPage();
  for (const id of ["neon-ascent", "circuit-cross"]) {
    await page.goto(BASE + "/juegos/" + id + "/jugar", { waitUntil: "networkidle" });
    await sleep(500);
    await prep(page);
    results["regression-" + id] = await measure(page);
    await page.screenshot({ path: path.join(OUT, "mobile-390", "regression-" + id + ".png") });
  }
  for (const p of ["/biblioteca", "/juegos/falling-blocks/jugar"]) {
    await page.goto(BASE + p, { waitUntil: "networkidle" });
    results["nav" + p] = await page.evaluate(() => !!document.querySelector(".av-nav"));
  }
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: exe });
  try {
    await mobile(browser, "mobile-390", 390, 844, true);
    await mobile(browser, "mobile-390x664", 390, 664, false);
    await mobile(browser, "mobile-360", 360, 640, false);
    await landscape(browser);
    await desktop(browser);
    await regressions(browser);
  } finally {
    await browser.close();
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, "asteroids-results.json"), JSON.stringify(results, null, 2));
    console.log(JSON.stringify(results, null, 1));
  }
})();
