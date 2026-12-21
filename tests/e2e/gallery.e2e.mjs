// Testes e2e da Accordion Gallery em /portfolio. Uso: node tests/e2e/gallery.e2e.mjs [url] [pasta-capturas]
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://localhost:3000";
const OUT = process.argv[3];
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push(["✔", name]); } catch (e) { results.push(["✘", name, String(e.message || e).split("\n")[0]]); }
};
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const open = async (viewport = { width: 1440, height: 900 }, opts = {}) => {
  const ctx = await browser.newContext({ viewport, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(URL + "/portfolio", { waitUntil: "networkidle" });
  await page.locator('[data-testid="accordion-gallery"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1600); // entrada com stagger + GSAP carregado
  return { ctx, page, errors };
};
const rects = (page) => page.evaluate(() => {
  const c = document.querySelector('[data-testid="accordion-gallery"]').getBoundingClientRect();
  return { c: { w: c.width, h: c.height, l: c.left }, items: [...document.querySelectorAll("[data-acc-item]")].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, on: e.hasAttribute("data-active") }; }) };
});
const filter = (page, i) => page.evaluate((i) => getComputedStyle(document.querySelectorAll("[data-acc-item] img")[i]).filter, i);

await step("[desktop] sete categorias numa só linha; imagem 3 (defaultIndex 2) expandida ≈52 % e a preencher o contentor; gap 10; altura 460; raio 16", async () => {
  const { ctx, page, errors } = await open();
  const { c, items } = await rects(page);
  assert.equal(items.length, 7);
  assert.equal(new Set(items.map((i) => Math.round(i.t))).size, 1, "uma só linha");
  assert.equal(items.findIndex((i) => i.on), 2);
  assert.ok(Math.abs(items[2].w / c.w - 0.52) < 0.01, `activa ${(items[2].w / c.w).toFixed(3)}`);
  const others = items.filter((_, i) => i !== 2).map((i) => Math.round(i.w));
  assert.ok(Math.max(...others) - Math.min(...others) <= 1, "restantes com a mesma largura");
  assert.ok(Math.abs(items[1].l + items[1].w + 10 - items[2].l) < 1.5, "gap 10");
  assert.ok(Math.abs(items.at(-1).l + items.at(-1).w - (c.l + c.w)) < 1.5, "preenche o contentor");
  assert.equal(Math.round(c.h), 460);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".acc-panel")).borderTopLeftRadius), "16px");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "sem scroll horizontal");
  assert.deepEqual(errors, []);
  if (OUT) await page.screenshot({ path: `${OUT}/galeria-desktop-padrao.png` });
  await ctx.close();
});

await step("[hover] passar o rato expande suavemente (as outras contraem); a imagem activa é a cores e as inactivas a preto e branco", async () => {
  const { ctx, page } = await open();
  assert.match(await filter(page, 0), /grayscale\(1\)/, "inactiva a P&B");
  assert.equal(await filter(page, 2), "none", "activa a cores");
  const before = (await rects(page)).items;
  await page.locator("[data-acc-item]").nth(5).hover();
  await page.waitForTimeout(150);
  const mid = (await rects(page)).items;
  assert.ok(mid[5].w > before[5].w + 5 && mid[5].w < before[2].w - 5, `a meio da transição (animação suave, não instantânea): ${Math.round(before[5].w)} → ${Math.round(mid[5].w)}`);
  await page.waitForTimeout(1000);
  const { c, items } = await rects(page);
  assert.equal(items.findIndex((i) => i.on), 5);
  assert.ok(Math.abs(items[5].w / c.w - 0.52) < 0.01);
  assert.ok(items[2].w < before[2].w * 0.4, "a anterior contraiu");
  assert.equal(await filter(page, 5), "none");
  assert.match(await filter(page, 2), /grayscale\(1\)/);
  assert.equal(new Set(items.map((i) => Math.round(i.t))).size, 1);
  await ctx.close();
});

await step("[texto] título sobre a imagem, gradiente escuro, etiqueta 'Visualização conceptual', barra amarela #FCBE09", async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const li = document.querySelectorAll("[data-acc-item]")[2];
    const t = li.querySelector(".acc-title"), g = li.querySelector(".acc-grad"), tag = li.querySelector(".acc-tag"), bar = li.querySelector(".acc-bar");
    return { title: t.textContent, op: getComputedStyle(li.querySelector(".acc-info")).opacity, grad: getComputedStyle(g).backgroundImage, color: getComputedStyle(t).color, tag: tag.textContent, tagOp: getComputedStyle(tag).opacity, bar: getComputedStyle(bar).backgroundColor, num: getComputedStyle(li.querySelector(".acc-num")).color };
  });
  assert.equal(r.title, "Fotografia");
  assert.equal(r.op, "1");
  assert.ok(/linear-gradient/.test(r.grad) && /11, 11, 12/.test(r.grad), "gradiente com #0b0b0c");
  assert.equal(r.color, "rgb(255, 255, 255)");
  assert.equal(r.tag, "Visualização conceptual");
  assert.equal(r.tagOp, "1");
  assert.equal(r.bar, "rgb(252, 190, 9)");
  assert.equal(r.num, "rgb(252, 190, 9)");
  const labels = await page.locator(".acc-title").allTextContents();
  assert.deepEqual(labels, ["Podcast", "Gravação em estúdio", "Fotografia", "Produção de vídeo", "Cobertura audiovisual", "Transmissão ao vivo", "Pós-produção"]);
  await ctx.close();
});

await step("[parallax + 3D] o rato sobre a imagem activa inclina o painel (≤8°) e desloca a imagem; ao sair volta ao neutro", async () => {
  const { ctx, page } = await open();
  const b = await page.locator("[data-acc-item]").nth(2).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.move(b.x + b.width * 0.9, b.y + b.height * 0.15, { steps: 6 });
  await page.waitForTimeout(900);
  const fx = await page.evaluate(() => { const li = document.querySelectorAll("[data-acc-item]")[2]; return [getComputedStyle(li.querySelector(".acc-panel")).transform, getComputedStyle(li.querySelector(".acc-img")).transform]; });
  assert.ok(fx[0].startsWith("matrix3d"), `inclinação 3D (${fx[0].slice(0, 30)})`);
  assert.ok(fx[1] !== "none" && fx[1] !== "matrix(1, 0, 0, 1, 0, 0)", "parallax");
  const nums = (t) => t.slice(t.indexOf("(") + 1).match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
  const m = nums(fx[0]);
  const angle = Math.asin(Math.min(1, Math.abs(m[2]))) * 180 / Math.PI;
  assert.ok(angle > 1 && angle <= 8.5, `ângulo ${angle.toFixed(1)}°`);
  if (OUT) await page.screenshot({ path: `${OUT}/galeria-desktop-inclinacao.png` });
  await page.mouse.move(5, 5);
  await page.waitForTimeout(900);
  const after = await page.evaluate(() => { const li = document.querySelectorAll("[data-acc-item]")[2]; const t = getComputedStyle(li.querySelector(".acc-panel")).transform; return t; });
  const m2 = after === "none" ? [0, 0, 0] : nums(after);
  assert.ok(Math.abs(Math.asin(Math.min(1, Math.abs(m2[2] || 0)))) < 0.02, "voltou ao neutro");
  await ctx.close();
});

await step("[lightbox] clicar na imagem activa abre a lightbox; Esc fecha e devolve o foco; ←/→ navegam; clique fora fecha", async () => {
  const { ctx, page } = await open();
  await page.locator("[data-acc-item]").nth(2).locator("button").click();
  const dlg = page.getByTestId("gallery-lightbox");
  await dlg.waitFor();
  assert.ok(await dlg.getByRole("img", { name: /Iluminação profissional/ }).isVisible());
  assert.ok((await dlg.textContent()).includes("Visualização conceptual"));
  const box = await dlg.locator(".acc-lb-img").boundingBox();
  assert.ok(box.width > 600 && box.height > 300, "imagem em tamanho maior");
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Fechar");
  await page.keyboard.press("ArrowRight");
  assert.ok(await dlg.getByRole("img", { name: /Câmara de filmagem/ }).isVisible());
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Escape");
  assert.equal(await page.getByTestId("gallery-lightbox").count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-expanded")), "true", "foco regressa ao painel");
  await page.locator("[data-acc-item]").nth(2).locator("button").click();
  await dlg.waitFor();
  if (OUT) await page.screenshot({ path: `${OUT}/galeria-lightbox.png` });
  await page.waitForTimeout(500);
  await page.mouse.click(10, 450);
  assert.equal(await page.getByTestId("gallery-lightbox").count(), 0);
  await ctx.close();
});

await step("[teclado] Tab chega ao painel activo; setas movem e expandem; Enter abre a lightbox; Home/End", async () => {
  const { ctx, page } = await open();
  await page.locator("[data-acc-item]").nth(2).locator("button").focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(900);
  let { items } = await rects(page);
  assert.equal(items.findIndex((i) => i.on), 3);
  assert.equal(await page.evaluate(() => document.activeElement.closest("[data-acc-item]") === document.querySelectorAll("[data-acc-item]")[3]), true);
  await page.keyboard.press("End");
  await page.waitForTimeout(900);
  assert.equal((await rects(page)).items.findIndex((i) => i.on), 6);
  await page.keyboard.press("ArrowRight"); // dá a volta
  await page.waitForTimeout(900);
  assert.equal((await rects(page)).items.findIndex((i) => i.on), 0);
  await page.keyboard.press("Enter");
  await page.getByTestId("gallery-lightbox").waitFor();
  assert.ok(await page.getByTestId("gallery-lightbox").getByRole("img", { name: /Sala de podcast/ }).isVisible());
  await page.keyboard.press("Escape");
  // roving tabindex: um só painel tabulável
  assert.equal(await page.locator('.acc-panel[tabindex="0"]').count(), 1);
  await ctx.close();
});

await step("[movimento reduzido] sem animação (mudança imediata), sem inclinação nem parallax", async () => {
  const { ctx, page } = await open({ width: 1440, height: 900 }, { reducedMotion: "reduce" });
  await page.locator("[data-acc-item]").nth(4).hover();
  await page.waitForTimeout(80);
  const { c, items } = await rects(page);
  assert.equal(items.findIndex((i) => i.on), 4);
  assert.ok(Math.abs(items[4].w / c.w - 0.52) < 0.01, "expansão imediata");
  const b = await page.locator("[data-acc-item]").nth(4).boundingBox();
  await page.mouse.move(b.x + b.width * 0.9, b.y + 30, { steps: 5 });
  await page.waitForTimeout(500);
  const tr = await page.evaluate(() => getComputedStyle(document.querySelectorAll(".acc-panel")[4]).transform);
  assert.ok(!tr.startsWith("matrix3d"), `sem inclinação (${tr.slice(0, 20)})`);
  await ctx.close();
});

for (const [name, vp, opts] of [["telemóvel", { width: 390, height: 844 }, { isMobile: true, hasTouch: true }], ["tablet", { width: 768, height: 1024 }, { isMobile: true, hasTouch: true }]]) {
  await step(`[${name}] expansão por toque; toque na activa abre a lightbox; sem scroll horizontal`, async () => {
    const { ctx, page } = await open(vp, opts);
    const g0 = await rects(page);
    const stacked = vp.width < 768;
    if (stacked) assert.equal(new Set(g0.items.map((i) => Math.round(i.l))).size, 1, "em coluna nos ecrãs pequenos");
    else assert.equal(new Set(g0.items.map((i) => Math.round(i.t))).size, 1, "tablet em linha");
    await page.locator("[data-acc-item]").nth(5).locator("button").tap();
    await page.waitForTimeout(1100);
    const { c, items } = await rects(page);
    assert.equal(items.findIndex((i) => i.on), 5);
    const dim = (i) => (stacked ? i.h : i.w);
    assert.ok(Math.abs(dim(items[5]) / (stacked ? c.h : c.w) - (stacked ? 0.5 : 0.52)) < 0.02, "activa expandida");
    assert.match(await filter(page, 0), /grayscale\(1\)/);
    assert.equal(await filter(page, 5), "none");
    if (OUT) await page.screenshot({ path: `${OUT}/galeria-${name}.png` });
    await page.locator("[data-acc-item]").nth(5).locator("button").tap();
    await page.getByTestId("gallery-lightbox").waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.getByRole("button", { name: "Fechar" }).tap();
    assert.equal(await page.getByTestId("gallery-lightbox").count(), 0);
    await ctx.close();
  });
}

await step("[conteúdo] só imagens existentes no projecto, todas identificadas como visualização conceptual (nada apresentado como trabalho realizado)", async () => {
  const { ctx, page } = await open();
  const srcs = await page.evaluate(() => [...document.querySelectorAll("[data-acc-item] img")].map((i) => new URL(i.currentSrc || i.src).searchParams.get("url") || i.getAttribute("src")));
  assert.equal(srcs.length, 7);
  for (const s of srcs) assert.ok(fs.existsSync("public" + decodeURIComponent(s)), `ficheiro inexistente ${s}`);
  const tags = await page.locator(".acc-tag").allTextContents();
  assert.ok(tags.length === 7 && tags.every((t) => t === "Visualização conceptual"));
  assert.ok((await page.locator("main").textContent()).includes("não são projectos realizados"));
  await ctx.close();
});

for (const [w, h] of [[320, 568], [360, 640], [390, 844], [430, 932], [667, 375], [844, 390], [932, 430], [768, 1024], [1024, 768], [1024, 600], [1366, 600], [1366, 768], [1440, 900], [1920, 1080], [2560, 1080], [2560, 1440], [3840, 2160]]) {
  await step(`[${w}×${h}] galeria sem scroll horizontal, painéis dentro do contentor, activa visível`, async () => {
    const { ctx, page } = await open({ width: w, height: h }, w < 800 || h < 500 ? { isMobile: true, hasTouch: true } : {});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "scroll horizontal");
    const { c, items } = await rects(page);
    for (const i of items) assert.ok(i.l >= c.l - 1 && i.l + i.w <= c.l + c.w + 1, "painel fora do contentor");
    const a = items.find((i) => i.on);
    assert.ok(a.w > 100 && a.h > 100, "activa com tamanho útil");
    await ctx.close();
  });
}

await browser.close();
let fail = 0;
for (const [s, n, e] of results) { console.log(`${s} ${n}${e ? "  → " + e : ""}`); if (s === "✘") fail++; }
console.log(`\n${results.length - fail}/${results.length} testes OK`);
process.exit(fail ? 1 : 0);
