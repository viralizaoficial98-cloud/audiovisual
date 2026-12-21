// Carrossel de serviços nas 17 resoluções da matriz. Uso: node tests/e2e/carousel-matrix.mjs [url] [pasta-de-capturas]
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://localhost:3000";
const OUT = process.argv[3];
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const SIZES = [[320, 568], [360, 640], [390, 844], [430, 932], [667, 375], [844, 390], [932, 430], [768, 1024], [1024, 768], [1024, 600], [1366, 600], [1366, 768], [1440, 900], [1920, 1080], [2560, 1080], [2560, 1440], [3840, 2160]];
// regra CSS: <640 → 1 · ≥640 → 2 · ≥1024 → 3 · ≥1280 → 4
const expected = (w) => (w >= 1280 ? 4 : w >= 1024 ? 3 : w >= 640 ? 2 : 1);
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
let bad = 0;
for (const [w, h] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(w < 800 || h < 500 ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  await page.goto(URL + "/?quality=low", { waitUntil: "networkidle" });
  await page.waitForFunction(() => !document.querySelector("[data-hero-loader]"), null, { timeout: 120000 });
  await page.evaluate(() => document.getElementById("servicos").scrollIntoView());
  await page.getByTestId("svc-pause").click();
  await page.waitForTimeout(3000);
  await page.evaluate(() => (document.querySelector('[data-testid="svc-track"]').style.transform = "translate3d(0,0,0)"));
  const r = await page.evaluate(() => {
    const v = document.querySelector(".svc-view").getBoundingClientRect();
    const li = [...document.querySelectorAll('[data-testid="svc-track"] > li')].map((e) => e.getBoundingClientRect());
    const p = document.querySelector('[data-testid="svc-prev"]').getBoundingClientRect(), n = document.querySelector('[data-testid="svc-next"]').getBoundingClientRect();
    return { vis: li.filter((r) => r.left >= v.left - 1 && r.right <= v.right + 1).length, rows: new Set(li.map((r) => Math.round(r.top))).size, hs: new Set(li.map((r) => Math.round(r.height))).size, hscroll: document.documentElement.scrollWidth > innerWidth + 1, ctl: p.top === n.top && n.left - p.right < 24 && n.width >= 44, below: n.bottom <= v.top };
  });
  const ok = r.vis === expected(w) && r.rows === 1 && r.hs === 1 && !r.hscroll && r.ctl && r.below;
  if (!ok) bad++;
  console.log(`${ok ? "✔" : "✘"} ${w}×${h}: ${r.vis} visíveis (esperado ${expected(w)}), linhas=${r.rows}, alturas iguais=${r.hs === 1}, sem scroll horizontal=${!r.hscroll}, setas ok=${r.ctl && r.below}`);
  if (OUT && [[390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]].some(([a, b]) => a === w && b === h)) await page.screenshot({ path: `${OUT}/carrossel-${w}x${h}.png` });
  await ctx.close();
}
await browser.close();
console.log(`\n${SIZES.length - bad}/${SIZES.length} resoluções OK`);
process.exit(bad ? 1 : 0);
