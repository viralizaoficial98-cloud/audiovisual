// Lighthouse repetido nas MESMAS condições (predefinições oficiais: móvel = 4× CPU + 4G simulado;
// desktop = preset desktop) e mediana dos resultados. Sem manipular throttling.
// Uso: node scripts/lighthouse-median.mjs [url] [runs=3] [out=lh-results]
// Requer: servidor da build de produção a correr e Chrome/Chromium (CHROME_PATH).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const url = process.argv[2] || "http://localhost:3000";
const runs = +(process.argv[3] || 3);
const out = process.argv[4] || "lh-results";
const chrome = process.env.CHROME_PATH || "/opt/pw-browsers/chromium";
fs.mkdirSync(out, { recursive: true });
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const summary = {};
for (const form of ["mobile", "desktop"]) {
  const rows = [];
  for (let i = 1; i <= runs; i++) {
    const file = `${out}/${form}-${i}.json`;
    const args = [url, "--only-categories=performance,accessibility,best-practices,seo", `--chrome-path=${chrome}`, "--chrome-flags=--headless --no-sandbox", "--output=json", `--output-path=${file}`, "--quiet"];
    if (form === "desktop") args.push("--preset=desktop");
    execFileSync("npx", ["--yes", "lighthouse", ...args], { stdio: "ignore", timeout: 280000 });
    const d = JSON.parse(fs.readFileSync(file, "utf8"));
    const a = d.audits;
    rows.push({
      perf: Math.round(d.categories.performance.score * 100),
      a11y: Math.round(d.categories.accessibility.score * 100),
      bp: Math.round(d.categories["best-practices"].score * 100),
      seo: Math.round(d.categories.seo.score * 100),
      fcp: a["first-contentful-paint"].numericValue,
      lcp: a["largest-contentful-paint"].numericValue,
      tbt: a["total-blocking-time"].numericValue,
      cls: a["cumulative-layout-shift"].numericValue,
      si: a["speed-index"].numericValue,
    });
    console.log(form, i, JSON.stringify(rows[i - 1]));
  }
  summary[form] = { runs: rows, median: Object.fromEntries(Object.keys(rows[0]).map((k) => [k, med(rows.map((r) => r[k]))])) };
}
fs.writeFileSync(`${out}/summary.json`, JSON.stringify(summary, null, 1));
for (const f of Object.keys(summary)) {
  const m = summary[f].median;
  console.log(`MEDIANA ${f}: perf ${m.perf} · a11y ${m.a11y} · bp ${m.bp} · seo ${m.seo} · FCP ${(m.fcp / 1000).toFixed(2)}s · LCP ${(m.lcp / 1000).toFixed(2)}s · TBT ${Math.round(m.tbt)}ms · CLS ${m.cls.toFixed(3)}`);
}
