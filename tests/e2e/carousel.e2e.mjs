// Testes e2e do carrossel de serviços da página inicial. Uso: node tests/e2e/carousel.e2e.mjs [url]
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://localhost:3000";
const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push(["✔", name]); } catch (e) { results.push(["✘", name, String(e.message || e).split("\n")[0]]); }
};
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });

async function open(viewport = { width: 1440, height: 900 }, opts = {}) {
  const ctx = await browser.newContext({ viewport, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(URL + "/?quality=low", { waitUntil: "networkidle" });
  await page.waitForFunction(() => !document.querySelector("[data-hero-loader]"), null, { timeout: 120000 });
  await page.evaluate(() => document.getElementById("servicos").scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300);
  return { ctx, page, errors };
}
const X = (page) => page.evaluate(() => { const m = /translate3d\(-?([\d.]+)px/.exec(document.querySelector('[data-testid="svc-track"]').style.transform || ""); return m ? Math.abs(parseFloat(m[1])) : 0; });
const geom = (page) => page.evaluate(() => {
  const li = [...document.querySelectorAll('[data-testid="svc-track"] > li')];
  const v = document.querySelector(".svc-view").getBoundingClientRect();
  const b = li.map((e) => e.getBoundingClientRect());
  return { n: li.length, tops: b.map((r) => Math.round(r.top)), hs: b.map((r) => Math.round(r.height)), vis: b.filter((r) => r.left >= v.left - 1 && r.right <= v.right + 1).length, step: li[1].offsetLeft - li[0].offsetLeft, W: li[7].offsetLeft - li[0].offsetLeft, vw: v.width };
});

for (const [w, h, n] of [[1440, 900, 4], [1100, 800, 3], [800, 1000, 2], [390, 844, 1]]) {
  await step(`[layout ${w}] ${n} cartão(ões) visíveis, uma só linha, mesma altura, botões alinhados, sem scroll horizontal`, async () => {
    const { ctx, page } = await open({ width: w, height: h }, w < 800 ? { isMobile: true, hasTouch: true } : {});
    await page.getByTestId("svc-pause").click(); // parado para medir
    await page.waitForTimeout(3000);
    await page.evaluate(() => (document.querySelector('[data-testid="svc-track"]').style.transform = "translate3d(0,0,0)"));
    const g = await geom(page);
    assert.equal(g.n, 14, "7 serviços + cópia para o ciclo");
    assert.equal(new Set(g.tops).size, 1, "todos na mesma linha");
    assert.equal(new Set(g.hs).size, 1, "mesma altura");
    assert.equal(g.vis, n, `visíveis ${g.vis}`);
    const btns = await page.evaluate(() => [...document.querySelectorAll('[data-testid="svc-track"] > li:not([data-svc-clone]) [data-from] + span')].map((e) => Math.round(e.getBoundingClientRect().bottom)));
    assert.equal(btns.length, 7);
    assert.equal(new Set(btns).size, 1, "botões 'Ver serviço' alinhados");
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".svc-view")).overflowX), "hidden");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "sem scroll horizontal");
    await ctx.close();
  });
}

await step("[setas] lado a lado, canto superior direito, acima dos cartões, circulares ≥44 px, amarelo #FCBE09", async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const g = (s) => document.querySelector(s).getBoundingClientRect();
    const p = g('[data-testid="svc-prev"]'), n = g('[data-testid="svc-next"]'), v = g(".svc-view"), t = g("#servicos-title");
    const cs = getComputedStyle(document.querySelector('[data-testid="svc-next"]'));
    const box = document.querySelector("#servicos > div").getBoundingClientRect();
    return { pTop: p.top, nTop: n.top, gap: n.left - p.right, nRight: n.right, boxRight: box.right, vTop: v.top, nBottom: n.bottom, w: n.width, h: n.height, radius: cs.borderTopLeftRadius, bg: cs.backgroundColor, tTop: t.top, tBottom: t.bottom };
  });
  assert.equal(r.pTop, r.nTop, "mesma linha");
  assert.ok(r.gap > 0 && r.gap < 24, `lado a lado (${r.gap})`);
  assert.ok(Math.abs(r.nRight - r.boxRight) < 2, "alinhadas à direita da secção");
  assert.ok(r.nBottom <= r.vTop, "acima dos cartões");
  assert.ok(r.nTop > r.tTop - 5 && r.nBottom < r.tBottom + 200, "na zona do título");
  assert.ok(r.w >= 44 && r.h >= 44 && r.radius !== "0px");
  assert.equal(r.bg, "rgb(252, 190, 9)");
  await ctx.close();
});

await step("[automático] movimento lento da direita para a esquerda, sem saltos nem espaços vazios, em loop infinito (volta completa)", async () => {
  const { ctx, page, errors } = await open();
  const g = await geom(page);
  const need = (g.W / 36 + 4) * 1000;
  const rep = await page.evaluate(async (ms) => {
    const read = () => { const m = /translate3d\(-?([\d.]+)px/.exec(document.querySelector('[data-testid="svc-track"]').style.transform || ""); return m ? parseFloat(m[1]) : 0; };
    const out = [];
    const t0 = performance.now();
    await new Promise((res) => { const f = () => { out.push([performance.now() - t0, read()]); performance.now() - t0 < ms ? requestAnimationFrame(f) : res(); }; f(); });
    return out;
  }, need);
  let wraps = 0, maxJump = 0, backwards = 0;
  for (let i = 1; i < rep.length; i++) {
    const d = rep[i][1] - rep[i - 1][1];
    if (d < -g.W / 2) wraps++;
    else { if (d < -0.01) backwards++; maxJump = Math.max(maxJump, Math.abs(d)); }
  }
  assert.ok(wraps >= 1, "deu a volta ao ciclo");
  assert.equal(backwards, 0, "sempre no mesmo sentido (conteúdo desloca-se para a esquerda)");
  assert.ok(maxJump < 8, `sem saltos (máx ${maxJump.toFixed(1)} px/frame)`);
  const avg = (rep.at(-1)[1] + (wraps ? g.W * wraps : 0) - rep[0][1]) / ((rep.at(-1)[0] - rep[0][0]) / 1000);
  assert.ok(avg > 20 && avg < 40, `velocidade lenta (${avg.toFixed(1)} px/s)`);
  // cobertura: à direita da janela visível há sempre cartões (2 ciclos ≥ x + largura)
  assert.ok(2 * g.W >= g.W + g.vw, "sem espaço vazio no fim do carril");
  assert.deepEqual(errors, []);
  await ctx.close();
});

await step("[setas] avançam e recuam um cartão; 7 passos fazem o ciclo completo", async () => {
  const { ctx, page } = await open();
  await page.getByTestId("svc-pause").click();
  await page.waitForTimeout(1500);
  const g = await geom(page);
  const x0 = await X(page);
  await page.getByTestId("svc-next").click();
  await page.waitForTimeout(800);
  const x1 = await X(page);
  const snap = (x) => (((Math.round(x / g.step) + 1) * g.step) % g.W + g.W) % g.W;
  assert.ok(Math.abs(x1 - snap(x0)) < 2 || Math.abs(Math.abs(x1 - snap(x0)) - g.W) < 2, `avançou um cartão, alinhado (${x1} vs ${snap(x0)})`);
  await page.getByTestId("svc-prev").click();
  await page.waitForTimeout(800);
  const back = (await X(page)) % g.step;
  assert.ok(back < 2 || g.step - back < 2, "recuou, alinhado com os cartões");
  assert.ok(Math.abs((await X(page)) - Math.round(x0 / g.step) * g.step) < 2, "voltou ao cartão inicial");
  const seen = new Set();
  for (let i = 0; i < 7; i++) {
    await page.getByTestId("svc-next").click();
    await page.waitForTimeout(650);
    const first = await page.evaluate(() => { const v = document.querySelector(".svc-view").getBoundingClientRect(); const li = [...document.querySelectorAll('[data-testid="svc-track"] > li')].find((e) => e.getBoundingClientRect().left >= v.left - 2); return li.querySelector("[data-service]").dataset.service; });
    seen.add(first);
  }
  assert.equal(seen.size, 7, "os sete serviços passaram pela primeira posição");
  await page.getByTestId("svc-prev").click(); // recuar a partir de 0 também é contínuo
  await page.waitForTimeout(700);
  await ctx.close();
});

await step("[pausa] rato sobre um cartão pausa (com rampa) e retoma ao sair", async () => {
  const { ctx, page } = await open();
  await page.waitForTimeout(1500);
  const c = await page.locator("[data-service]").nth(1).boundingBox();
  await page.mouse.move(c.x + 40, c.y + 40);
  await page.waitForTimeout(2200);
  const a = await X(page);
  await page.waitForTimeout(1500);
  assert.ok(Math.abs((await X(page)) - a) < 0.5, "parado com o rato em cima");
  await page.mouse.move(5, 5);
  await page.waitForTimeout(2500);
  assert.ok(Math.abs((await X(page)) - a) > 15, "retomou");
  await ctx.close();
});

await step("[pausa] botão pausar/retomar (aria-pressed) e setas funcionam em pausa; retoma só se não pausado", async () => {
  const { ctx, page } = await open();
  const b = page.getByTestId("svc-pause");
  assert.equal(await b.getAttribute("aria-pressed"), "false");
  await b.click();
  assert.equal(await b.getAttribute("aria-pressed"), "true");
  assert.equal(await page.getByTestId("svc-carousel").getAttribute("data-state"), "paused");
  await page.waitForTimeout(1500);
  const a = await X(page);
  await page.getByTestId("svc-next").click();
  await page.waitForTimeout(3500);
  const b2 = await X(page);
  const g = await geom(page);
  await page.waitForTimeout(1500);
  assert.ok(Math.abs((await X(page)) - b2) < 0.5, "continua parado depois da interacção manual");
  assert.ok(Math.abs((b2 - (Math.round(a / g.step) + 1) * g.step + g.W) % g.W) < 2, "avançou um cartão");
  await b.click();
  assert.equal(await page.getByTestId("svc-carousel").getAttribute("data-state"), "playing");
  await page.waitForTimeout(3000);
  assert.ok(Math.abs((await X(page)) - b2) > 20, "retomou");
  await ctx.close();
});

await step("[automático] após uma seta, retoma suavemente (sem pausa do utilizador)", async () => {
  const { ctx, page } = await open();
  await page.getByTestId("svc-next").click();
  await page.waitForTimeout(900);
  await page.mouse.move(5, 5);
  const a = await X(page);
  await page.waitForTimeout(3500);
  assert.ok(Math.abs((await X(page)) - a) > 20, "voltou a mover-se sozinho");
  await ctx.close();
});

await step("[teclado] Tab foca o cartão (pausa); ←/→ movem um cartão; sair do foco retoma", async () => {
  const { ctx, page } = await open();
  await page.getByTestId("svc-prev").focus();
  await page.keyboard.press("Tab"); // seta seguinte
  await page.keyboard.press("Tab"); // primeiro cartão
  assert.equal(await page.evaluate(() => !!document.activeElement.closest("[data-service]")), true);
  await page.waitForTimeout(2500);
  const a = await X(page);
  await page.waitForTimeout(1200);
  assert.ok(Math.abs((await X(page)) - a) < 0.5, "pausado pelo foco");
  const g = await geom(page);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(800);
  const b = await X(page);
  assert.ok(Math.abs((b - (Math.round(a / g.step) + 1) * g.step + g.W) % g.W) < 2, "→ avança um cartão");
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(800);
  assert.ok(Math.abs((await X(page)) - Math.round(a / g.step) * g.step) < 2, "← recua");
  // Tab por todos os cartões: o foco fica sempre dentro da janela visível
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(700);
    const ok = await page.evaluate(() => { const e = document.activeElement.closest("[data-svc-item]"); if (!e) return true; const v = document.querySelector(".svc-view").getBoundingClientRect(); const r = e.getBoundingClientRect(); return r.left >= v.left - 2 && r.right <= v.right + 2; });
    assert.ok(ok, "cartão focado visível");
    assert.equal(await page.evaluate(() => document.querySelector(".svc-view").scrollLeft), 0);
  }
  await page.evaluate(() => document.activeElement.blur());
  await page.mouse.move(5, 5);
  const c = await X(page);
  await page.waitForTimeout(3500);
  assert.ok(Math.abs((await X(page)) - c) > 15, "retomou depois do foco");
  await ctx.close();
});

await step("[ligações] os 7 cartões levam às páginas certas; a cópia é inerte e escondida", async () => {
  const { ctx, page } = await open();
  const hrefs = await page.locator('[data-testid="svc-track"] > li:not([data-svc-clone]) a').evaluateAll((a) => a.map((x) => x.getAttribute("href")));
  assert.deepEqual(hrefs, ["/podcast", "/estudio", "/fotografia", "/cobertura", "/producao-video", "/transmissao-ao-vivo", "/pos-producao"]);
  for (const h of hrefs) assert.equal((await fetch(URL + h)).status, 200);
  const clones = await page.locator("[data-svc-clone]").evaluateAll((l) => l.map((e) => [e.getAttribute("aria-hidden"), e.hasAttribute("inert")]));
  assert.equal(clones.length, 7);
  assert.ok(clones.every(([a, i]) => a === "true" && i));
  await page.getByTestId("svc-pause").click();
  await page.getByRole("link", { name: "Fotografia", exact: true }).first().click();
  await page.waitForURL("**/fotografia");
  await ctx.close();
});

await step("[toque] deslizar move o carrossel sem seguir a ligação; toque simples abre o serviço", async () => {
  const { ctx, page } = await open({ width: 390, height: 844 }, { isMobile: true, hasTouch: true });
  const cdp = await ctx.newCDPSession(page);
  const c = await page.locator("[data-service]").first().boundingBox();
  const y = c.y + 60;
  const touch = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const a = await X(page);
  await touch("touchStart", 300);
  for (let i = 1; i <= 8; i++) { await touch("touchMove", 300 - i * 20); await page.waitForTimeout(16); }
  await touch("touchEnd", 140);
  await page.waitForTimeout(100);
  const g = await geom(page);
  const b = await X(page);
  const moved = ((b - a + g.W) % g.W);
  assert.ok(Math.abs(moved - 160) < 30, `deslocou ~160 px (${moved})`);
  assert.equal(new globalThis.URL(page.url()).pathname, "/", "o deslize não navegou");
  await page.waitForTimeout(4000);
  assert.ok(Math.abs((await X(page)) - b) > 15, "retoma automaticamente depois do deslize");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  const t = await page.locator("[data-service]").nth(2).boundingBox();
  const vis = await page.evaluate(() => { const v = document.querySelector(".svc-view").getBoundingClientRect(); const e = [...document.querySelectorAll('[data-testid="svc-track"] > li:not([data-svc-clone]) [data-service] a')].find((a) => { const r = a.closest("[data-service]").getBoundingClientRect(); return r.left > v.left - 5 && r.right < v.right + 5; }); return e ? e.getAttribute("href") : null; });
  await page.getByTestId("svc-pause").tap();
  await page.waitForTimeout(1200);
  await page.evaluate(() => (document.querySelector('[data-testid="svc-track"]').style.transform = "translate3d(0,0,0)"));
  await page.locator('[data-testid="svc-track"] > li:not([data-svc-clone]) [data-service] a').first().tap();
  await page.waitForURL("**/podcast");
  await ctx.close();
});

await step("[movimento reduzido] não anima sozinho; setas e teclado continuam a funcionar; sem botão de pausa", async () => {
  const { ctx, page } = await open({ width: 1440, height: 900 }, { reducedMotion: "reduce" });
  await page.waitForTimeout(500);
  const a = await X(page);
  await page.waitForTimeout(3000);
  assert.equal(await X(page), a, "parado");
  assert.equal(await page.getByTestId("svc-pause").count(), 0);
  const g = await geom(page);
  await page.getByTestId("svc-next").click();
  await page.waitForTimeout(300);
  assert.ok(Math.abs((await X(page)) - (Math.round(a / g.step) + 1) * g.step) < 2);
  await ctx.close();
});

await step("[recursos] fora do ecrã ou com o separador escondido o ciclo de animação pára", async () => {
  const { ctx, page } = await open();
  const raf = () => page.getByTestId("svc-carousel").getAttribute("data-raf");
  await page.waitForTimeout(1000);
  assert.equal(await raf(), "1", "a animar quando visível");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(800);
  const a = await X(page);
  await page.waitForTimeout(2000);
  assert.equal(await raf(), "0", "sem ciclo de animação fora do ecrã");
  assert.equal(await X(page), a, "carrossel parado fora do ecrã");
  await page.evaluate(() => document.getElementById("servicos").scrollIntoView({ block: "center" }));
  await page.waitForTimeout(2500);
  assert.ok(Math.abs((await X(page)) - a) > 10, "retoma ao voltar");
  await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
  await page.waitForTimeout(1800);
  assert.equal(await raf(), "0", "ciclo parado com o separador escondido");
  const h = await X(page);
  await page.waitForTimeout(1500);
  assert.equal(await X(page), h, "parado com o separador escondido");
  await ctx.close();
});

await step("[hero] a animação 3D continua a funcionar com o carrossel (sem erros, um só canvas)", async () => {
  const { ctx, page, errors } = await open();
  assert.equal(await page.locator("#inicio canvas:not([data-dust])").count(), 1);
  await page.evaluate(() => window.scrollTo(0, 0));
  assert.ok(await page.evaluate(() => window.__viralizaHero.progress >= 0));
  assert.deepEqual(errors, []);
  await ctx.close();
});

await browser.close();
let fail = 0;
for (const [s, n, e] of results) { console.log(`${s} ${n}${e ? "  → " + e : ""}`); if (s === "✘") fail++; }
console.log(`\n${results.length - fail}/${results.length} testes OK`);
process.exit(fail ? 1 : 0);
