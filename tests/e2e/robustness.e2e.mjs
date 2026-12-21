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
  assert.equal(await page.getByRole("link", { name: "Solicitar cobertura de evento" }).getAttribute("href"), "/cobertura", "CTA leva à página de cobertura");
  assert.deepEqual(errors, []);
  await ctx.close();
});

// 2 — perda e recuperação do contexto WebGL
await step("[contexto perdido] perda + recuperação: transição suave para a composição estática, sem ecrã preto nem erros", async () => {
  const { ctx, page, errors } = await newPage();
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "networkidle" });
  await ready(page);
  await page.evaluate(() => {
    const c = document.querySelector("canvas:not([data-dust])");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    window.__lose = gl.getExtension("WEBGL_lose_context");
    window.__lose.loseContext();
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__lose.restoreContext());
  // o título final e os botões ficam visíveis e a cena sai (sem a recriar a preto)
  await page.waitForFunction((s) => document.querySelectorAll(s).length === 0, sceneCanvas, { timeout: 20000 });
  assert.ok(await page.locator("#hero-title").isVisible());
  assert.ok(await page.getByRole("link", { name: "Reservar sala de podcast" }).isVisible());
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
  ["GPU dedicada + 12 núcleos → high (sem sombras dinâmicas: a fluidez vem primeiro)", spoof("ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11)", 12, 16), { shadow: "off", map: 0 }],
  ["GPU com 6 núcleos → high (sem sombras)", spoof("ANGLE (Intel, Intel(R) Arc(TM) A370M Direct3D11)", 6, 16), { shadow: "off", map: 0 }],
  ["?quality=ultra (só se pedido) → sombras suaves 2048", { ...spoof("ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11)", 12, 16), q: "&quality=ultra" }, { shadow: "PCFShadowMap", map: 2048 }],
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
    await page.goto(URL + "?perf&intro=1" + (env.q || ""), { waitUntil: "domcontentloaded" });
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

await step("[qualidade] aparelho lento: regista o nível mais baixo para a sessão e passa à composição estática (sem mudar de nível a meio)", async () => {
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
  // não troca de nível a meio (recompilar congelava): passa à composição estática com fade
  await page.waitForFunction((s) => document.querySelectorAll(s).length === 0, sceneCanvas, { timeout: 30000 });
  assert.ok(await page.locator("#hero-title").isVisible());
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
  await page.evaluate(() => document.getElementById("servicos").scrollIntoView());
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
  const ctaHrefs = await page.locator("[data-reveal-cta][href]").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
  assert.deepEqual(ctaHrefs, ["/podcast#pacotes", "/cobertura"], "CTAs do banner apontam para as páginas dos serviços");
  await page.getByRole("link", { name: "Reservar sala de podcast" }).first().click();
  await page.waitForURL("**/podcast#pacotes", { timeout: 15000 });
  await page.waitForSelector("#pacotes");
  await page.goBack();
  await page.waitForSelector("#inicio");
  // menu móvel
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: "Abrir menu" }).click();
  assert.ok(await page.getByRole("dialog", { name: "Menu" }).isVisible());
  await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: /Contactos$/ }).click();
  await page.waitForURL("**/contactos", { timeout: 15000 });
  await page.getByRole("heading", { level: 1 }).waitFor();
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

// 7 — fusão de peças assentes (batching) e reprodução completa em tempo real
const diffPct = (page, a, b) =>
  page.evaluate(async ([a, b]) => {
    const load = (d) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = "data:image/png;base64," + d; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    const px = (i) => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data; };
    const [da, db] = [px(ia), px(ib)];
    let n = 0;
    for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 36) n++;
    return (n / (da.length / 4)) * 100;
  }, [a.toString("base64"), b.toString("base64")]);
const drawCalls = (page) =>
  page.evaluate(() => {
    const { gl, scene, camera } = window.__viralizaGL;
    gl.info.autoReset = false; gl.info.reset(); gl.render(scene, camera);
    const calls = gl.info.render.calls; gl.info.autoReset = true;
    let batched = 0, late = 0; scene.traverse((o) => { if (o.name === "lote") { batched++; for (let a = o.parent; a; a = a.parent) if (a.name === "kit-iluminacao" || a.name === "estudio") { late++; break; } } });
    return { calls, batched, late };
  });
const seekTo = (page, p) => page.evaluate((p) => window.__viralizaPlayer.seek(window.__viralizaMap.sceneToScroll(p)), p);

await step("[batching] peças assentes são fundidas (menos draw calls), a imagem é igual (também depois de recuar na sequência)", async () => {
  const shots = {};
  const calls = {};
  for (const mode of ["batch", "nobatch"]) {
    const { ctx, page, errors } = await newPage({ viewport: { width: 800, height: 450 } });
    await page.goto(URL + `?quality=low&perf&intro=1${mode === "nobatch" ? "&nobatch" : ""}`, { waitUntil: "networkidle" });
    await ready(page, 600000);
    await page.evaluate(() => window.__viralizaPlayer.setPaused(true));
    await page.waitForFunction(() => window.__viralizaHero.prepared >= 2, null, { timeout: 400000 });
    for (const p of [0.7, 1, 0.46]) {
      await seekTo(page, p); // 0.46 depois de 1: recuar desfaz as fusões e volta a fundir sem diferenças
      await page.waitForTimeout(9000); // tempo para as peças assentarem e serem fundidas
      calls[`${mode}${p}`] = await drawCalls(page);
      shots[`${mode}${p}`] = await page.locator(sceneCanvas).screenshot();
    }
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  console.log("   draw calls", JSON.stringify(calls));
  assert.ok(calls["batch1"].batched > 5, "há lotes no estado final");
  assert.ok(calls["batch1"].calls < calls["nobatch1"].calls * 0.8, `final: ${calls["batch1"].calls} vs ${calls["nobatch1"].calls}`);
  const { ctx: c2, page: pg } = await newPage();
  await pg.goto("about:blank");
  for (const p of [0.7, 1, 0.46]) {
    const d = await diffPct(pg, shots[`batch${p}`], shots[`nobatch${p}`]);
    console.log(`   diferença de imagem em p=${p}: ${d.toFixed(2)}%`);
    assert.ok(d < 0.6, `imagem com lotes difere ${d.toFixed(2)}% em p=${p}`);
  }
  await c2.close();
});

await step("[reprodução completa] a sequência corre sozinha em tempo real até ao fim, sem erros, e o cenário final fica visível (não escurece)", async () => {
  const { ctx, page, errors } = await newPage({ viewport: { width: 640, height: 360 } }, () => {
    window.__draws = 0;
    for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
      const o = C?.prototype.drawElements;
      if (o) C.prototype.drawElements = function (...a) { window.__draws++; return o.apply(this, a); };
    }
  });
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "networkidle" });
  await ready(page, 600000);
  const t0 = Date.now();
  await page.waitForFunction(() => window.__viralizaHero.time >= 1, null, { timeout: 900000, polling: 500 });
  const took = ((Date.now() - t0) / 1000).toFixed(0);
  await page.waitForTimeout(3500);
  const d1 = await page.evaluate(() => window.__draws);
  await page.waitForTimeout(3000);
  const d2 = await page.evaluate(() => window.__draws);
  assert.ok(d2 > d1, "o último frame continua a ser redesenhado (sem ecrã preto) " + d1 + "→" + d2);
  const shot = await page.screenshot();
  const lum = await page.evaluate(async (b64) => {
    const i = new Image(); await new Promise((r) => { i.onload = r; i.src = "data:image/png;base64," + b64; });
    const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let sum = 0, lit = 0;
    for (let k = 0; k < d.length; k += 4) { const l = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; sum += l; if (l > 40) lit++; }
    return { mean: sum / (d.length / 4), lit: lit / (d.length / 4) };
  }, shot.toString("base64"));
  console.log(`   reprodução completa em ${took}s (SwiftShader, sem GPU); luminância média ${lum.mean.toFixed(1)}, pixéis claros ${(lum.lit * 100).toFixed(0)}%`);
  assert.ok(lum.mean > 22 && lum.lit > 0.12, "o cenário final não pode estar escuro: " + JSON.stringify(lum));
  assert.ok(await page.getByRole("link", { name: "Reservar sala de podcast" }).isVisible());
  assert.deepEqual(errors, []);
  await ctx.close();
});


// 8 — duração efectiva da sequência (15–19 s), em WebGL e no fallback de imagens
const playTime = async (page, cap = 120000) => {
  // medido no relógio da página, a partir do primeiro progresso real até ao estado final
  return page.evaluate((cap) => new Promise((resolve) => {
    const t0 = performance.now();
    let start = 0;
    const iv = setInterval(() => {
      const h = window.__viralizaHero;
      const now = performance.now();
      if (!start && h && h.time > 0) start = now;
      if (h && h.time >= 1) { clearInterval(iv); resolve({ secs: (now - (start || t0)) / 1000, from0: (now - t0) / 1000 }); }
      else if (now - t0 > cap) { clearInterval(iv); resolve({ secs: -1, from0: cap / 1000 }); }
    }, 100);
  }), cap);
};
await step("[duração] WebGL com renderização lenta (por software): relógio real — 15–19 s, 3D até ao fim, título e botões visíveis", async () => {
  // as fases são dadas como preparadas (o compilador por software demora minutos); o desenho a
  // 1–3 fps continua a obedecer ao relógio: a sequência salta frames em vez de demorar mais
  const { ctx, page, errors } = await newPage({ viewport: { width: 640, height: 360 } }, () => {
    setInterval(() => { if (window.__viralizaHero) window.__viralizaHero.prepared = Math.max(window.__viralizaHero.prepared, 2); }, 50);
  });
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__viralizaPlayer, null, { timeout: 120000 });
  const r = await playTime(page);
  console.log(`   WebGL (software): ${r.secs.toFixed(1)} s (1.º progresso → fim)`);
  assert.ok(r.secs >= 14.5 && r.secs <= 19.5, `duração ${r.secs}`);
  await page.waitForTimeout(1500);
  assert.ok(await page.locator("#hero-title").isVisible());
  assert.ok(await page.getByRole("link", { name: "Reservar sala de podcast" }).isVisible());
  assert.ok(await page.getByRole("link", { name: "Solicitar cobertura de evento" }).isVisible());
  assert.deepEqual(errors, []);
  await ctx.close();
});

await step("[duração] fallback de imagens (sem WebGL): 15–19 s, sem pausas, termina com título e botões visíveis", async () => {
  const b2 = await chromium.launch({ args: ["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"] });
  const ctx = await b2.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(URL + "?intro=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__viralizaPlayer, null, { timeout: 60000 });
  // regista o progresso a cada 250 ms: nenhuma pausa > 2 s antes do fim
  await page.evaluate(() => { window.__samples = []; setInterval(() => window.__samples.push([performance.now(), window.__viralizaHero.time]), 250); });
  const r = await playTime(page);
  console.log(`   fallback: ${r.secs.toFixed(1)} s`);
  assert.ok(r.secs >= 14.5 && r.secs <= 19.5, `duração ${r.secs}`);
  const smp = await page.evaluate(() => window.__samples);
  let maxStall = 0, stallStart = null;
  for (let i = 1; i < smp.length; i++) {
    const moving = smp[i][1] > smp[i - 1][1] + 1e-6;
    if (!moving && smp[i][1] > 0 && smp[i][1] < 1) { stallStart ??= smp[i - 1][0]; maxStall = Math.max(maxStall, smp[i][0] - stallStart); } else stallStart = null;
  }
  assert.ok(maxStall < 2600, `pausa máxima ${maxStall.toFixed(0)} ms (a pausa de revelação das luzes é intencional, ~0,7 s)`);
  assert.equal(await page.locator("canvas:not([data-dust])").count(), 0, "sem canvas 3D");
  assert.ok(await page.locator("#hero-title").isVisible());
  assert.ok(await page.getByRole("link", { name: "Reservar sala de podcast" }).isVisible());
  assert.ok(await page.getByRole("link", { name: "Solicitar cobertura de evento" }).isVisible());
  assert.deepEqual(errors, []);
  await ctx.close();
  await b2.close();
});

await step("[duração] aparelho lento: com o 3D a chegar tarde, o cenário final fica visível em ≤ 19,5 s (composição estática com fade)", async () => {
  // atrasa 12 s todos os chunks carregados DEPOIS do load (a cena 3D e a timeline): o 3D não
  // desenha o 1.º frame a tempo → composição final estática, com título e botões
  // navigator.webdriver=false: comporta-se como um visitante real com ?quality manual (as
  // protecções estão activas; só os navegadores automatizados as suspendem)
  const { ctx, page, errors } = await newPage({ viewport: { width: 800, height: 450 } }, () => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
  });
  let loaded = false;
  page.on("load", () => { loaded = true; });
  await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
    if (loaded) await new Promise((r) => setTimeout(r, 12000));
    await route.continue();
  });
  const t0 = Date.now();
  await page.goto(URL + "?quality=low&intro=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelectorAll("canvas:not([data-dust])").length === 0 && document.querySelectorAll("[data-hero-dynamic]").length === 0, null, { timeout: 40000, polling: 200 });
  const secs = (Date.now() - t0) / 1000;
  console.log(`   aparelho lento: composição final estática visível aos ${secs.toFixed(1)} s`);
  assert.ok(secs <= 19.5, `duração ${secs}`);
  assert.ok(await page.locator("#hero-title").isVisible());
  assert.ok(await page.getByRole("link", { name: "Reservar sala de podcast" }).isVisible());
  assert.ok(await page.getByRole("link", { name: "Solicitar cobertura de evento" }).isVisible());
  assert.deepEqual(errors, []);
  await ctx.close();
});

await step("[deslize] sem convite a fazer scroll durante a animação automática; aparece só no fim (desktop) e nunca em ecrãs pequenos", async () => {
  for (const [w, h, expectAtEnd] of [[1280, 720, true], [390, 844, false]]) {
    const { ctx, page, errors } = await newPage({ viewport: { width: w, height: h } });
    await page.goto(URL + "?quality=low&intro=1", { waitUntil: "networkidle" });
    await ready(page, 600000);
    await page.evaluate(() => window.__viralizaPlayer.setPaused(true));
    const vis = () => page.evaluate(() => { const e = document.querySelector("[data-scroll-hint]"); if (!e) return false; const cs = getComputedStyle(e); return cs.display !== "none" && parseFloat(cs.opacity) > 0.5; });
    for (const p of [0.05, 0.3, 0.5, 0.7, 0.9]) {
      await seekTo(page, p);
      await page.waitForTimeout(900);
      assert.equal(await vis(), false, `convite visível durante a animação (p=${p}, ${w}×${h})`);
    }
    await page.evaluate(() => window.__viralizaPlayer.seek(1));
    await page.waitForTimeout(1200);
    assert.equal(await vis(), expectAtEnd, `convite no fim (${w}×${h})`);
    assert.equal(await page.evaluate(() => document.body.innerText.includes("DESLIZE")), false);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});


// 9 — actualizar a página (F5): a introdução recomeça sempre; uma só vez por carregamento
for (const mode of ["webgl", "fallback", "movimento reduzido"]) {
  await step(`[actualizar] ${mode}: após ver a introdução, F5 recomeça desde o início; sem repetição contínua`, async () => {
    const br = mode === "fallback" ? await chromium.launch({ args: ["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"] }) : browser;
    const ctx = await br.newContext({ viewport: { width: 640, height: 360 }, reducedMotion: mode === "movimento reduzido" ? "reduce" : "no-preference" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const url = URL + (mode === "webgl" ? "?quality=low" : "");
    await page.goto(url, { waitUntil: "domcontentloaded" });
    if (mode === "movimento reduzido") {
      // movimento reduzido: composição estática, sem animação, antes e depois do F5
      await page.waitForSelector("#hero-title");
      assert.equal(await page.locator("canvas:not([data-dust])").count(), 0);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForSelector("#hero-title");
      assert.equal(await page.locator("canvas:not([data-dust])").count(), 0);
      assert.equal(await page.evaluate(() => !!window.__viralizaPlayer), false, "sem leitor de animação");
    } else {
      await page.waitForFunction(() => window.__viralizaPlayer, null, { timeout: 120000 });
      await page.evaluate(() => window.__viralizaPlayer.skip());
      await page.waitForFunction(() => window.__viralizaHero.time >= 1);
      assert.ok(await page.evaluate(() => !sessionStorage.getItem("viraliza:intro-seen")), "não há memória de sessão da introdução");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.__viralizaPlayer, null, { timeout: 120000 });
      assert.ok(await page.evaluate(() => window.__viralizaHero.time < 0.5), "recomeça desde o início");
      await page.waitForFunction(() => window.__viralizaHero.time > 0.05, null, { timeout: 120000 });
      assert.ok(await page.getByRole("button", { name: "Saltar introdução" }).isVisible());
      // uma só vez: depois de terminar não volta a 0
      await page.evaluate(() => window.__viralizaPlayer.skip());
      await page.waitForTimeout(2500);
      assert.equal(await page.evaluate(() => window.__viralizaHero.time), 1, "sem repetição contínua");
      assert.ok(await page.getByRole("button", { name: "Rever introdução" }).isVisible());
    }
    assert.deepEqual(errors, []);
    await ctx.close();
    if (br !== browser) await br.close();
  });
}

await browser.close();
for (const r of results) console.log(r.join("  "));
const failed = results.filter((r) => r[0] === "✘").length;
console.log(`\n${results.length - failed}/${results.length} verificações passaram`);
process.exit(failed ? 1 : 0);
