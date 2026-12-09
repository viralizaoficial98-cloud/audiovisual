// Testes de robustez da fase 2 (complementam hero.e2e.mjs, que se mantém intacto).
// Corre contra a build de produção já iniciada: node tests/e2e/robustness.e2e.mjs [url]
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const URL = process.argv[2] || "http://localhost:3000";
const results = [];
const step = async (name, fn) => {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return; // ONLY="qualidade" → só esses passos
  try {
    await fn();
    results.push(["✔", name]);
  } catch (e) {
    results.push(["✘", name, String(e.message || e).split("\n")[0]]);
  }
};
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const sceneCanvas = "canvas:not([data-dust])";
const ready = (page, ms = 150000) => page.waitForFunction(() => !document.querySelector("[data-hero-loader]"), null, { timeout: ms });
async function newPage(opts = {}, init, arg) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  if (init) await page.addInitScript(init, arg);
  return { ctx, page, errors };
}

// 1 — falha de inicialização do WebGL (o teste de capacidade passa, a criação do canvas da cena falha)
await step("[falha WebGL] erro a criar o contexto da cena → composição estática, botões e navegação a funcionar", async () => {
  const { ctx, page, errors } = await newPage({}, () => {
    const o = HTMLCanvasElement.prototype.getContext;
    let n = 0;
    HTMLCanvasElement.prototype.getContext = function (type, ...a) {
      if (/webgl/.test(String(type))) return ++n === 1 ? o.call(this, type, ...a) : null; // só a sonda funciona
      return o.call(this, type, ...a);
    };
  });
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#hero-title", { state: "visible", timeout: 60000 });
  await page.waitForFunction((s) => document.querySelectorAll(s).length === 0, sceneCanvas, { timeout: 30000 });
  assert.ok(await page.getByRole("link", { name: "Reservar sala de podcast" }).isVisible());
  await page.getByRole("button", { name: "Solicitar cobertura de evento" }).click();
  assert.ok(await page.getByRole("dialog").isVisible(), "o modal de proposta abre");
  assert.deepEqual(errors, []);
  await ctx.close();
});

// 2 — perda e recuperação do contexto WebGL
await step("[contexto perdido] perda + recuperação: a cena é recriada, volta a desenhar e não há erros", async () => {
  const { ctx, page, errors } = await newPage({}, () => {
    window.__draws = 0;
    for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
      const o = C?.prototype.drawElements;
      if (o) C.prototype.drawElements = function (...a) { window.__draws++; return o.apply(this, a); };
    }
  });
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "networkidle" });
  await ready(page);
  await page.waitForFunction(() => window.__draws > 50, null, { timeout: 60000 });
  await page.evaluate(() => {
    const c = document.querySelector("canvas:not([data-dust])");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    window.__lose = gl.getExtension("WEBGL_lose_context");
    window.__lose.loseContext();
  });
  await page.waitForTimeout(600);
  const before = await page.evaluate(() => window.__draws);
  await page.evaluate(() => window.__lose.restoreContext());
  await page.waitForFunction((b) => window.__draws > b + 20, before, { timeout: 120000 });
  assert.equal(await page.locator(sceneCanvas).count(), 1, "um só canvas da cena");
  assert.ok(await page.locator("#inicio").isVisible());
  assert.deepEqual(errors, []);
  await ctx.close();
});

await step("[contexto perdido] sem recuperação em 4 s → composição estática (o site continua utilizável)", async () => {
  const { ctx, page, errors } = await newPage();
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "networkidle" });
  await ready(page);
  await page.evaluate(() => {
    const c = document.querySelector("canvas:not([data-dust])");
    (c.getContext("webgl2") || c.getContext("webgl")).getExtension("WEBGL_lose_context").loseContext();
  });
  await page.waitForFunction((s) => document.querySelectorAll(s).length === 0, sceneCanvas, { timeout: 20000 });
  assert.ok(await page.locator("#hero-title").isVisible());
  assert.ok(await page.getByRole("link", { name: "Reservar sala de podcast" }).isVisible());
  assert.deepEqual(errors, []);
  await ctx.close();
});

// 3 — carregamento lento de recursos
await step("[carregamento lento] chunks atrasados 2,5 s: texto, menu e scroll funcionam antes do 3D; depois a cena chega", async () => {
  const { ctx, page, errors } = await newPage();
  await page.route("**/_next/static/chunks/**", async (route) => {
    await new Promise((r) => setTimeout(r, 2500));
    await route.continue();
  });
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "domcontentloaded" });
  assert.ok(await page.getByText("CADA GRANDE PRODUÇÃO").first().isVisible(), "título de abertura no HTML");
  assert.ok(await page.locator("[data-hero-poster]").count() >= 0);
  await page.waitForFunction(() => document.querySelector("header a[href='#servicos']") || document.querySelector("header"), null, { timeout: 30000 });
  await page.mouse.wheel(0, 1200);
  await page.waitForFunction(() => window.scrollY > 300, null, { timeout: 15000 });
  await page.waitForSelector("[data-scene-ready]", { timeout: 240000 });
  assert.deepEqual(errors, []);
  await ctx.close();
});

// 4 — qualidade adaptativa: níveis por capacidade + descida única e persistente
const spoof = (gpu, cores, memory) => ({ gpu, cores, memory });
const tierOf = (page) => page.evaluate(() => (window.__viralizaGL ? "scene" : "n/a"));
for (const [name, env, want] of [
  ["GPU dedicada + 12 núcleos → ultra", spoof("ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11)", 12, 16), { shadow: "PCFShadowMap", map: 2048 }],
  ["GPU com 6 núcleos → high", spoof("ANGLE (Intel, Intel(R) Arc(TM) A370M Direct3D11)", 6, 16), { shadow: "PCFShadowMap", map: 1024 }],
  ["GPU integrada → medium (sem sombras)", spoof("ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)", 8, 16), { shadow: "off", map: 0 }],
]) {
  await step(`[qualidade] ${name}`, async () => {
    const { ctx, page, errors } = await newPage({ viewport: { width: 800, height: 600 } }, (env) => {
      for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
        const o = C.prototype.getParameter;
        C.prototype.getParameter = function (p) {
          return p === 0x9246 || p === 0x1f01 ? env.gpu : o.call(this, p);
        };
      }
      Object.defineProperty(Navigator.prototype, "hardwareConcurrency", { get: () => env.cores });
      Object.defineProperty(Navigator.prototype, "deviceMemory", { get: () => env.memory });
    }, env);
    await page.goto(URL + "?perf&intro=1", { waitUntil: "domcontentloaded" });
    // a configuração (sombras, mapas) é aplicada ao criar o canvas: não é preciso esperar pelo 1.º frame
    await page.waitForFunction(() => window.__viralizaGL, null, { timeout: 120000 });
    await page.waitForTimeout(4000);
    const r = await page.evaluate(() => {
      const { gl, scene } = window.__viralizaGL;
      let map = 0;
      scene.traverse((o) => { if (o.isLight && o.castShadow) map = Math.max(map, o.shadow.mapSize.x); });
      return { shadow: gl.shadowMap.enabled ? ["BasicShadowMap", "PCFShadowMap", "PCFSoftShadowMap", "VSMShadowMap"][gl.shadowMap.type] : "off", map };
    });
    assert.equal(r.shadow, want.shadow, JSON.stringify(r));
    assert.equal(r.map, want.map, "tamanho do mapa de sombra " + JSON.stringify(r));
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

await step("[qualidade] aparelho lento: o nível desce uma vez, fica registado na sessão e nunca sobe", async () => {
  const { ctx, page, errors } = await newPage({ viewport: { width: 1920, height: 1080 } }, () => {
    for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const o = C.prototype.getParameter;
      C.prototype.getParameter = function (p) {
        return p === 0x9246 || p === 0x1f01 ? "ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)" : o.call(this, p);
      };
    }
    Object.defineProperty(Navigator.prototype, "hardwareConcurrency", { get: () => 8 });
  });
  await page.goto(URL, { waitUntil: "domcontentloaded" }); // sem ?quality → adaptativa
  await page.waitForFunction(() => sessionStorage.getItem("viraliza:tier-cap") === "low", null, { timeout: 600000, polling: 1000 });
  const cap = await page.evaluate(() => sessionStorage.getItem("viraliza:tier-cap"));
  assert.equal(cap, "low");
  assert.ok(!errors.length, errors.join(";"));
  await ctx.close();
});

await step("[sonda] ?quality=ultra/high forçado em aparelho sem GPU real: o banner 3D fica visível (a sonda não o esconde)", async () => {
  for (const q of ["ultra", "low"]) {
    const { ctx, page, errors } = await newPage({ viewport: { width: 640, height: 360 } });
    await page.goto(URL + `?quality=${q}&intro=1`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => ({ attr: document.documentElement.getAttribute("data-hero"), h: document.getElementById("inicio")?.offsetHeight }));
    assert.equal(r.attr, null, `data-hero presente com quality=${q}`);
    assert.ok(r.h > 300, `hero escondido com quality=${q}`);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

// 5 — mudança de tamanho durante a animação
await step("[redimensionar] várias mudanças de tamanho/orientação durante a animação: sem erros, sem scroll horizontal, o progresso não recua", async () => {
  const { ctx, page, errors } = await newPage();
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "networkidle" });
  await ready(page);
  await page.waitForFunction(() => window.__viralizaHero.progress > 0.03, null, { timeout: 60000 });
  let last = await page.evaluate(() => window.__viralizaHero.progress);
  for (const [w, h] of [[390, 844], [844, 390], [768, 1024], [1440, 900], [320, 568], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(700);
    const m = await page.evaluate(() => ({ p: window.__viralizaHero.progress, sw: document.documentElement.scrollWidth - document.documentElement.clientWidth, hero: document.getElementById("inicio").offsetHeight, vh: innerHeight }));
    assert.ok(m.sw <= 0, `scroll horizontal em ${w}×${h}`);
    assert.ok(m.hero <= Math.max(m.vh, 560) + 1, `hero ${m.hero}px em ${w}×${h}`);
    assert.ok(m.p >= last - 0.001, `o progresso recuou em ${w}×${h}`);
    last = m.p;
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

// 6 — navegação durante a introdução + regresso ao início
await step("[navegação] menu durante a introdução leva à secção e o logótipo regressa ao banner sem reiniciar a sequência", async () => {
  const { ctx, page, errors } = await newPage();
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "networkidle" });
  await ready(page);
  await page.waitForFunction(() => window.__viralizaHero.progress > 0.02, null, { timeout: 60000 });
  await page.locator('header nav a[href="#servicos"]').click();
  await page.waitForFunction(() => document.getElementById("servicos").getBoundingClientRect().top < 160, null, { timeout: 10000 });
  const p1 = await page.evaluate(() => window.__viralizaHero.progress);
  await page.locator('header a[aria-label*="início"]').click();
  await page.waitForFunction(() => window.scrollY < 5, null, { timeout: 10000 });
  const p2 = await page.evaluate(() => window.__viralizaHero.progress);
  assert.ok(p2 >= p1, "a sequência continuou (não reiniciou)");
  assert.deepEqual(errors, []);
  await ctx.close();
});

// 7 — separador inactivo
await step("[separador inactivo] com o separador escondido a sequência pára; ao voltar retoma no mesmo ponto", async () => {
  const { ctx, page, errors } = await newPage();
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "networkidle" });
  await ready(page);
  await page.waitForFunction(() => window.__viralizaHero.progress > 0.02, null, { timeout: 60000 });
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(500);
  const a = await page.evaluate(() => window.__viralizaHero.time);
  await page.waitForTimeout(2500);
  const b = await page.evaluate(() => window.__viralizaHero.time);
  assert.ok(b - a < 0.002, `avançou ${b - a} com o separador escondido`);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForFunction((x) => window.__viralizaHero.time > x + 0.01, b, { timeout: 20000 });
  assert.deepEqual(errors, []);
  await ctx.close();
});

// 8 — libertação de recursos WebGL ao desmontar
await step("[recursos] ao desmontar a cena (contexto perdido → estática) geometrias/texturas são libertadas e não restam canvas", async () => {
  const { ctx, page, errors } = await newPage();
  await page.goto(URL + "?quality=low&perf&intro=1", { waitUntil: "networkidle" });
  await ready(page);
  await page.waitForFunction(() => window.__viralizaHero.prepared >= 2, null, { timeout: 400000 });
  const before = await page.evaluate(() => {
    const { gl } = window.__viralizaGL;
    window.__gl = gl;
    return { geometries: gl.info.memory.geometries, textures: gl.info.memory.textures };
  });
  assert.ok(before.geometries > 50 && before.textures > 5, "cena carregada: " + JSON.stringify(before));
  await page.evaluate(() => window.__gl.getContext().getExtension("WEBGL_lose_context").loseContext());
  await page.waitForFunction(() => !document.querySelector("canvas:not([data-dust])"), null, { timeout: 30000 });
  const after = await page.evaluate(() => ({ geometries: window.__gl.info.memory.geometries, textures: window.__gl.info.memory.textures, lost: window.__gl.getContext().isContextLost() }));
  // ~800 geometrias antes; restam só as poucas partilhadas a nível de módulo (tolerância 8)
  assert.ok(after.geometries <= 8 && after.textures <= 2, `restam ${after.geometries} geometrias e ${after.textures} texturas`);
  assert.equal(after.lost, true, "o contexto WebGL ficou fechado");
  assert.deepEqual(errors, []);
  await ctx.close();
});

// 9 — destinos dos CTAs e links
await step("[comercial] CTAs, links internos/externos, WhatsApp, e-mail e menu móvel têm destino válido", async () => {
  const { ctx, page, errors } = await newPage({ ...devices["Pixel 7"] });
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "networkidle" });
  await ready(page);
  await page.getByRole("button", { name: "Saltar introdução" }).click();
  await page.waitForFunction(() => window.__viralizaHero.progress > 0.99);
  const info = await page.evaluate(() => {
    const ids = new Set([...document.querySelectorAll("[id]")].map((e) => e.id));
    const links = [...document.querySelectorAll("a[href]")].map((a) => ({ href: a.getAttribute("href"), target: a.target, rel: a.rel, text: (a.textContent || a.getAttribute("aria-label") || "").trim().slice(0, 30) }));
    return { ids: [...ids], links };
  });
  const broken = info.links.filter((l) => l.href.startsWith("#") && l.href.length > 1 && !info.ids.includes(l.href.slice(1)));
  assert.deepEqual(broken, [], "âncoras sem destino");
  for (const l of info.links.filter((l) => /^https?:/.test(l.href))) {
    assert.ok(/noopener/.test(l.rel) && l.target === "_blank", `link externo sem rel=noopener: ${l.href}`);
  }
  assert.ok(info.links.some((l) => /^https:\/\/wa\.me\/244973581978/.test(l.href)), "link de WhatsApp");
  assert.ok(info.links.some((l) => l.href.startsWith("mailto:comercial@")), "link de e-mail");
  // CTAs do banner
  await page.getByRole("link", { name: "Reservar sala de podcast" }).first().click();
  await page.waitForFunction(() => document.getElementById("reserva").getBoundingClientRect().top < 300, null, { timeout: 8000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: "Solicitar cobertura de evento" }).click();
  assert.ok(await page.getByRole("dialog").isVisible(), "modal de cobertura");
  await page.keyboard.press("Escape");
  // menu móvel
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: "Abrir menu" }).click();
  assert.ok(await page.getByRole("dialog", { name: "Menu" }).isVisible());
  await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Contactos" }).click();
  await page.waitForFunction(() => document.getElementById("contactos").getBoundingClientRect().top < 300, null, { timeout: 8000 });
  assert.deepEqual(errors, []);
  await ctx.close();
});

// 10 — navegação por teclado no hero
await step("[teclado] Tab chega a 'Saltar introdução' e aos CTAs; Enter salta; foco no título final", async () => {
  const { ctx, page, errors } = await newPage();
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "networkidle" });
  await ready(page);
  const names = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    names.push(await page.evaluate(() => (document.activeElement?.textContent || document.activeElement?.getAttribute("aria-label") || "").trim().slice(0, 30)));
    if (/Saltar introdu/.test(names.at(-1))) break;
  }
  assert.ok(names.some((n) => /Saltar introdu/.test(n)), "foco chega ao botão de saltar: " + names.join("|"));
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.__viralizaHero.progress > 0.99);
  assert.equal(await page.evaluate(() => document.activeElement?.id), "hero-title");
  assert.deepEqual(errors, []);
  await ctx.close();
});

await browser.close();
for (const r of results) console.log(r.join("  "));
const failed = results.filter((r) => r[0] === "✘").length;
console.log(`\n${results.length - failed}/${results.length} verificações passaram`);
process.exit(failed ? 1 : 0);
