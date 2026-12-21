// Matriz determinística de capturas + verificações automáticas do hero.
// A sequência é PAUSADA e posicionada com o leitor (window.__viralizaPlayer), por isso cada
// captura corresponde exactamente ao ponto pedido (sem a animação a continuar em paralelo).
//
// Uso: node tests/e2e/matrix.mjs [--url=http://localhost:3000] [--out=dir] [--quality=low]
//        [--vp=390x844,1440x900] [--points=0,0.2,...] [--browsers=chromium,firefox,webkit]
//        [--no-shots]
// Sai com código 1 se alguma verificação falhar. Escreve <out>/report.json e <out>/report.md.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const pw = require("playwright");

const arg = (k, d) => {
  const a = process.argv.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : d;
};
const URL = arg("url", "http://localhost:3000");
const OUT = arg("out", "screenshots/matrix");
const QUALITY = arg("quality", "low");
const SHOTS = !process.argv.includes("--no-shots");
const BROWSERS = arg("browsers", "chromium").split(",");

const DEFAULT_VPS = [
  [320, 568], [360, 640], [390, 844], [430, 932], [667, 375], [844, 390], [932, 430],
  [768, 1024], [1024, 768], [1024, 600], [1366, 600], [1366, 768], [1440, 900],
  [1920, 1080], [2560, 1080], [2560, 1440], [3840, 2160],
];
const VPS = arg("vp", "")
  ? arg("vp", "").split(",").map((s) => s.split("x").map(Number))
  : DEFAULT_VPS;
// pontos pedidos (0–100% do progresso de cena) + um ponto estável por título
const REQUIRED = [0, 0.2, 0.4, 0.6, 0.8, 1];
const TEXT_STABLE = [0.36, 0.526, 0.665]; // câmara · luz · estúdio (os textos estão inteiros)
const POINTS = arg("points", "") ? arg("points", "").split(",").map(Number) : [...REQUIRED, ...TEXT_STABLE].sort((a, b) => a - b);

fs.mkdirSync(OUT, { recursive: true });
const launchArgs = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

/** Medições feitas dentro da página, num ponto parado da sequência. */
function measure() {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const R = (el) => el.getBoundingClientRect();
  const shown = (el) => {
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && parseFloat(cs.opacity) > 0.9 && R(el).width > 0;
  };
  const issues = [];
  const hscroll = document.documentElement.scrollWidth - vw;
  if (hscroll > 1) issues.push(`scroll horizontal (+${hscroll}px)`);

  const header = document.querySelector("header");
  const blocked = [["cabeçalho", header], ["saltar introdução", [...document.querySelectorAll("button")].find((b) => /Saltar introdu/.test(b.textContent || ""))], ["navegação lateral", document.querySelector('nav[aria-label="Progresso da introdução"]')]]
    .filter(([, el]) => el && shown(el) && getComputedStyle(el).display !== "none");
  const hit = (a, b, m = 0) => a.left < b.right - m && a.right > b.left + m && a.top < b.bottom - m && a.bottom > b.top + m;

  const phases = [...document.querySelectorAll("[data-phase]")].filter((el) => getComputedStyle(el).visibility !== "hidden" && parseFloat(getComputedStyle(el).opacity) > 0.9);
  const seen = [];
  for (const ph of phases) {
    const name = ph.getAttribute("data-phase");
    seen.push(name);
    const words = [...ph.querySelectorAll("[data-word]")];
    const settled = words.every((w) => Math.abs(new DOMMatrixReadOnly(getComputedStyle(w).transform).m42) < 1);
    if (!settled) continue; // a meio de uma transição: não se avalia
    for (const w of words) {
      const wr = R(w);
      const wrap = w.parentElement;
      const pr = R(wrap);
      if (wr.top < pr.top - 2 || wr.bottom > pr.bottom + 2) issues.push(`[${name}] palavra "${w.textContent.trim()}" cortada pela máscara`);
      if (wr.left < -1 || wr.right > vw + 1 || wr.top < -1 || wr.bottom > vh + 1) issues.push(`[${name}] palavra "${w.textContent.trim()}" fora do ecrã`);
      for (const [label, el] of blocked) if (hit(wr, R(el), 2)) issues.push(`[${name}] "${w.textContent.trim()}" sobreposta a ${label}`);
    }
    // blocos de texto auxiliares (eyebrow, descrição)
    for (const f of ph.querySelectorAll("[data-fade]")) {
      if (!shown(f)) continue;
      const r = R(f);
      if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) issues.push(`[${name}] "${(f.textContent || "").trim().slice(0, 24)}…" fora do ecrã`);
      for (const [label, el] of blocked) if (hit(r, R(el), 2)) issues.push(`[${name}] texto auxiliar sobreposto a ${label}`);
    }
  }
  // botões comerciais: visíveis, dentro do ecrã, não tapados e com área de toque ≥ 40 px
  const ctas = [...document.querySelectorAll("[data-reveal-cta]")].filter((el) => el.matches("a,button"));
  const ctaShown = ctas.some(shown);
  if (ctaShown) {
    for (const c of ctas) {
      const r = R(c);
      const label = (c.textContent || "").trim();
      if (r.left < 0 || r.right > vw || r.top < 0 || r.bottom > vh) issues.push(`CTA "${label}" cortado/fora do ecrã`);
      const e = document.elementFromPoint(Math.min(vw - 1, Math.max(0, r.left + r.width / 2)), Math.min(vh - 1, Math.max(0, r.top + r.height / 2)));
      if (!e || !(c === e || c.contains(e))) issues.push(`CTA "${label}" tapado por outro elemento`);
      if (r.height < 40) issues.push(`CTA "${label}" com área de toque baixa (${Math.round(r.height)}px)`);
    }
  }
  const skip = blocked.find(([l]) => l === "saltar introdução");
  return { hscroll, issues, phases: seen, ctaShown, skipVisible: !!skip, hero: { h: document.getElementById("inicio")?.offsetHeight, vh } };
}

const report = [];
let failures = 0;

for (const bname of BROWSERS) {
  let browser;
  try {
    browser = await pw[bname].launch(bname === "chromium" ? { args: launchArgs } : {});
  } catch (e) {
    report.push({ browser: bname, skipped: String(e.message).split("\n")[0] });
    console.log(`- ${bname}: indisponível (${String(e.message).split("\n")[0]})`);
    continue;
  }
  for (const [w, h] of VPS) {
    const name = `${bname}_${w}x${h}`;
    const entry = { browser: bname, viewport: `${w}x${h}`, points: [], errors: [] };
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 1024 || h < 500 });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => entry.errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && entry.errors.push("console: " + m.text()));
    try {
      await page.goto(`${URL}?quality=${QUALITY}&intro=1`, { waitUntil: "networkidle" });
      await page.waitForFunction(() => !document.querySelector("[data-hero-loader]"), null, { timeout: 150000 });
      await page.evaluate(() => window.__viralizaPlayer.setPaused(true));
      // espera que a GPU tenha as 3 fases preparadas (câmara, luz, estúdio): sem isto, saltar
      // directamente para o fim mostraria peças ainda por desenhar (artefacto do teste, não do site)
      await page.waitForFunction(() => window.__viralizaHero.prepared >= 2, null, { timeout: 240000 }).catch(() => entry.errors.push("aviso: fases 3D não ficaram todas preparadas"));
      for (const p of POINTS) {
        // posiciona e CONGELA: o leitor está em pausa, por isso nada avança durante a captura
        await page.evaluate((p) => window.__viralizaPlayer.seek(window.__viralizaMap.sceneToScroll(p)), p);
        await page.waitForFunction((p) => Math.abs(window.__viralizaHero.progress - p) < 0.002, p, { timeout: 30000 });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        await page.waitForTimeout(450); // dá tempo à cena (render a pedido) para desenhar o frame
        const m = await page.evaluate(measure);
        const frozen = await page.evaluate(() => window.__viralizaHero.progress);
        const file = `${name}_p${String(Math.round(p * 1000)).padStart(4, "0")}.png`;
        if (SHOTS) await page.screenshot({ path: `${OUT}/${file}` });
        entry.points.push({ p, progress: +frozen.toFixed(4), file, ...m });
      }
    } catch (e) {
      entry.errors.push("falha: " + String(e.message).split("\n")[0]);
    }
    const issues = entry.points.flatMap((x) => x.issues.map((i) => `p=${x.p}: ${i}`));
    entry.fail = issues.length + entry.errors.length;
    failures += entry.fail ? 1 : 0;
    report.push(entry);
    console.log(`${entry.fail ? "✘" : "✔"} ${name}`, entry.fail ? [...issues, ...entry.errors].slice(0, 6).join(" | ") : "");
    await ctx.close();
  }
  await browser.close();
}

fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
const md = ["| Browser | Viewport | Resultado | Problemas |", "|---|---|---|---|"];
for (const e of report) {
  if (e.skipped) { md.push(`| ${e.browser} | — | não executado | ${e.skipped} |`); continue; }
  const iss = [...new Set([...e.points.flatMap((x) => x.issues.map((i) => `p=${x.p}: ${i}`)), ...e.errors])];
  md.push(`| ${e.browser} | ${e.viewport} | ${e.fail ? "✘" : "✔"} | ${iss.slice(0, 5).join("<br>") || "—"} |`);
}
fs.writeFileSync(`${OUT}/report.md`, md.join("\n") + "\n");
console.log(`\n${report.filter((e) => !e.skipped).length - failures} OK · ${failures} com problemas → ${OUT}/report.md`);
process.exit(failures ? 1 : 0);
