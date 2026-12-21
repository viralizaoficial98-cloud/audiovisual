// Testes e2e das páginas comerciais (Fase 7) — corre contra um servidor já iniciado.
// Uso: node tests/e2e/pages.e2e.mjs [url]
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const URL = process.argv[2] || "http://localhost:3000";
const results = [];
const step = async (name, fn) => {
  try {
    await fn();
    results.push(["✔", name]);
  } catch (e) {
    results.push(["✘", name, String(e.message || e).split("\n")[0]]);
  }
};
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });

async function open(path, { viewport = { width: 1280, height: 800 }, colorScheme = "light", mobile = false } = {}) {
  const ctx = await browser.newContext({ viewport, colorScheme, ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(() => {
    window.__opened = [];
    window.open = (u) => (window.__opened.push(String(u)), null);
  });
  await page.goto(URL + path, { waitUntil: "networkidle" });
  return { ctx, page, errors };
}
const opened = (page) => page.evaluate(() => window.__opened);
const decoded = (u) => decodeURIComponent(u.split("text=")[1]);

const ROUTES = ["/", "/sobre", "/estudio", "/podcast", "/fotografia", "/cobertura", "/portfolio", "/contactos", "/producao-video", "/transmissao-ao-vivo", "/pos-producao"];
const NAV = ["/", "/sobre", "/estudio", "/podcast", "/fotografia", "/cobertura", "/portfolio", "/contactos"];

// ---------- rotas, SEO, navegação ----------
const titles = new Set();
for (const r of ROUTES) {
  await step(`[rota ${r}] 200, SEO, um só h1, sem erros, sem scroll horizontal`, async () => {
    const { ctx, page, errors } = await open(r === "/" ? "?quality=low" : r, { viewport: { width: 390, height: 844 }, mobile: true });
    const t = await page.title();
    assert.ok(t.length > 10 && !titles.has(t), `título único (${t})`);
    titles.add(t);
    assert.ok((await page.locator('meta[name="description"]').getAttribute("content")).length > 60, "meta description");
    const canon = await page.locator('link[rel="canonical"]').getAttribute("href");
    assert.ok(canon.endsWith(r === "/" ? "viralizastudio.com" || "/" : r) || canon.endsWith(r === "/" ? "/" : r), `canónico ${canon}`);
    assert.equal(await page.locator('meta[property="og:title"]').count(), 1, "og:title");
    assert.ok((await page.locator('meta[property="og:url"]').getAttribute("content")).includes(r === "/" ? "" : r));
    // h1: na inicial o h1 é sr-only dentro do banner (existe um); nas internas, um visível
    assert.equal(await page.locator("h1").count(), 1, "um só h1");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "sem scroll horizontal");
    if (r !== "/") assert.equal(await page.locator("canvas").count(), 0, "sem 3D nas páginas internas");
    const bad = errors.filter((e) => !/favicon|Failed to load resource/i.test(e));
    assert.deepEqual(bad, [], "sem erros na consola");
    await ctx.close();
  });
}

await step("[navegação] cabeçalho e rodapé só apontam para rotas (sem âncoras da mesma página)", async () => {
  const { ctx, page } = await open("/sobre", { viewport: { width: 1440, height: 900 } });
  const hrefs = await page.locator("header a, footer a").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
  assert.ok(hrefs.every((h) => !h.startsWith("#")), `âncoras: ${hrefs.filter((h) => h.startsWith("#"))}`);
  for (const n of NAV) assert.ok(hrefs.includes(n), `falta ${n} no menu`);
  assert.equal(await page.locator('header nav a[aria-current="page"]').getAttribute("href"), "/sobre");
  for (const h of ["/producao-video", "/transmissao-ao-vivo", "/pos-producao"]) assert.ok(hrefs.includes(h), `falta ${h} no rodapé`);
  await ctx.close();
});

await step("[navegação] menu móvel navega entre páginas", async () => {
  const { ctx, page } = await open("/", { viewport: { width: 390, height: 844 }, mobile: true });
  await page.getByRole("button", { name: "Abrir menu" }).click();
  const m = page.getByRole("dialog", { name: "Menu" });
  for (const n of ["Sobre", "Estúdio", "Podcast", "Fotografia", "Cobertura", "Portfólio", "Contactos"]) assert.ok(await m.getByRole("link", { name: new RegExp(`${n}$`) }).isVisible(), n);
  await m.getByRole("link", { name: /Fotografia$/ }).click();
  await page.waitForURL("**/fotografia");
  assert.equal(await page.getByRole("dialog", { name: "Menu" }).count(), 0, "menu fecha ao navegar");
  assert.ok(await page.getByRole("heading", { level: 1 }).isVisible());
  await ctx.close();
});

await step("[navegação] sitemap e robots", async () => {
  const x = await (await fetch(URL + "/sitemap.xml")).text();
  for (const r of ROUTES) assert.ok(x.includes(`<loc>https://viralizastudio.com${r === "/" ? "" : r}</loc>`), `sitemap sem ${r}`);
  const rb = await (await fetch(URL + "/robots.txt")).text();
  assert.ok(/sitemap/i.test(rb));
});

await step("[links] em todas as páginas: links internos respondem 200, WhatsApp/externos com rel noopener, mailto correcto", async () => {
  const { ctx, page } = await open("/");
  const seen = new Set();
  for (const r of ROUTES) {
    await page.goto(URL + (r === "/" ? "?quality=low" : r), { waitUntil: "domcontentloaded" });
    const links = await page.locator("a[href]").evaluateAll((a) => a.map((x) => ({ href: x.getAttribute("href"), rel: x.rel, target: x.target })));
    for (const l of links) {
      if (l.href.startsWith("#")) continue;
      if (/^https?:/.test(l.href)) {
        assert.ok(/noopener/.test(l.rel) && l.target === "_blank", `${r}: externo sem noopener ${l.href}`);
        if (l.href.includes("wa.me")) assert.ok(l.href.startsWith("https://wa.me/244973581978"), `${r}: número de WhatsApp ${l.href}`);
      } else if (l.href.startsWith("mailto:")) assert.ok(l.href.startsWith("mailto:comercial@viralizahost.com"));
      else seen.add(l.href.split("#")[0].split("?")[0]);
    }
  }
  for (const h of seen) {
    const res = await fetch(URL + h);
    assert.equal(res.status, 200, `${h} → ${res.status}`);
  }
  await ctx.close();
});

// ---------- página inicial ----------
await step("[inicial] sem formulário de pré-reserva nem campos; hero 3D presente", async () => {
  const { ctx, page } = await open("/?quality=low");
  await page.waitForFunction(() => !document.querySelector("[data-hero-loader]"), null, { timeout: 120000 });
  assert.equal(await page.locator("form, select, input, textarea, #pre-reserva, #reserva").count(), 0, "a inicial não tem formulários");
  assert.equal(await page.getByText(/pré-reserva/i).count(), 0);
  assert.equal(await page.locator("#inicio canvas:not([data-dust])").count(), 1, "um só canvas 3D");
  await ctx.close();
});

await step("[inicial] serviços com preços 'a partir de' e pacotes principais", async () => {
  const { ctx, page } = await open("/?quality=low");
  const t = await page.locator("#servicos").textContent();
  for (const s of ["40.000 Kz", "25.000 Kz", "Preço sob orçamento"]) assert.ok(t.includes(s), s);
  const g = await page.locator('[data-grid="home-video"]').textContent();
  for (const s of ["100.000", "200.000", "300.000", "400.000"]) assert.ok(g.includes(s), s);
  const ph = await page.locator('[data-grid="home-photo"]').textContent();
  for (const s of ["25.000", "50.000", "75.000"]) assert.ok(ph.includes(s), s);
  await ctx.close();
});

await step("[reserva] pacote de vídeo na inicial → página do serviço com pacote seleccionado", async () => {
  const { ctx, page } = await open("/?quality=low");
  await page.locator('[data-grid="home-video"]').getByRole("link", { name: "Reservar Profissional" }).click();
  await page.waitForURL("**/estudio?pacote=profissional**");
  const f = page.getByTestId("reservation-form");
  await f.waitFor();
  assert.equal(await f.locator('[name="offerId"]').getAttribute("data-value"), "profissional");
  assert.equal((await f.getByTestId("estimate").textContent()).trim(), "200.000 Kz");
  assert.ok((await f.getByTestId("plan-name").textContent()).includes("Profissional"));
  await ctx.close();
});

await step("[reserva] 'Reservar sessão' na inicial → /fotografia com o pacote e o formulário", async () => {
  const { ctx, page } = await open("/?quality=low");
  await page.locator('[data-grid="home-photo"]').getByRole("link", { name: "Reservar sessão — Pacote Médio" }).click();
  await page.waitForURL("**/fotografia?pacote=medio**");
  const f = page.getByTestId("reservation-form");
  await f.waitFor();
  assert.equal((await f.getByTestId("estimate").textContent()).trim(), "50.000 Kz");
  assert.equal(await f.locator('[name="offerId"]').getAttribute("data-value"), "medio");
  await ctx.close();
});

// ---------- páginas de serviço ----------
for (const r of ["/estudio", "/podcast", "/fotografia"]) {
  await step(`[${r}] formulário só aparece ao clicar em reservar; a URL guarda o pacote; recarregar mantém`, async () => {
    const { ctx, page } = await open(r);
    assert.equal(await page.getByTestId("reservation-form").count(), 0, "sem formulário à partida");
    const btn = r === "/fotografia" ? page.getByRole("button", { name: "Reservar sessão — Pacote Mínimo" }) : page.getByRole("button", { name: "Reservar Essencial" });
    await btn.click();
    const f = page.getByTestId("reservation-form");
    await f.waitFor();
    const id = r === "/fotografia" ? "minimo" : "essencial";
    assert.ok(page.url().includes(`pacote=${id}`));
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("reservation-form").waitFor();
    assert.equal(await page.getByTestId("reservation-form").locator('[name="offerId"]').getAttribute("data-value"), id);
    await ctx.close();
  });
}

await step("[/estudio] pacote inválido no endereço é ignorado", async () => {
  const { ctx, page } = await open("/estudio?pacote=xyz");
  assert.equal(await page.getByTestId("reservation-form").count(), 0);
  await ctx.close();
});

await step("[/fotografia] pacotes 25.000/50.000/75.000, edição incluída, avisos", async () => {
  const { ctx, page } = await open("/fotografia");
  const cards = page.locator("[data-package]");
  assert.equal(await cards.count(), 3);
  const t = await page.locator("#pacotes").textContent();
  for (const s of ["25.000", "50.000", "75.000", "10 fotografias editadas", "20 fotografias editadas", "30 fotografias editadas", "Todos os pacotes incluem edição das fotografias.", "As sessões começam a partir de 10 fotografias.", "A edição já está incluída no preço de 2.500 Kz por fotografia."]) assert.ok(t.includes(s), `falta "${s}"`);
  assert.equal(await page.getByRole("button", { name: /^Reservar sessão/ }).count(), 3);
  await ctx.close();
});

await step("[fotografia] cartões de foto e de vídeo usam o mesmo design (estilos calculados idênticos)", async () => {
  const sig = (page) =>
    page.evaluate(() => {
      const c = [...document.querySelectorAll("[data-package]")].find((x) => !x.classList.contains("package-featured"));
      const cs = (e, props) => Object.fromEntries(props.map((p) => [p, getComputedStyle(e)[p]]));
      const price = c.querySelector(".package-price");
      const b = c.querySelector("button");
      return {
        card: cs(c, ["paddingTop", "paddingLeft", "borderRadius", "backgroundImage", "borderTopWidth"]),
        title: cs(c.querySelector("h3, h4"), ["fontSize", "fontWeight", "fontFamily", "marginTop"]),
        price: cs(price, ["fontSize", "fontWeight", "fontFamily", "letterSpacing"]),
        li: cs(c.querySelector("li"), ["fontSize", "gap"]),
        btn: cs(b, ["fontSize", "fontWeight", "letterSpacing", "textTransform", "borderRadius", "paddingTop", "backgroundColor", "color"]),
        cls: c.className,
        bcls: b.className,
      };
    });
  const v = await open("/estudio");
  const p = await open("/fotografia");
  assert.deepEqual(await sig(p.page), await sig(v.page));
  // o pacote em destaque também
  const feat = (page) => page.evaluate(() => { const c = document.querySelector(".package-featured"); const g = (e, ps) => ps.map((x) => getComputedStyle(e)[x]); return [c.className, c.querySelector("button").className, ...g(c, ["backgroundImage", "borderTopColor", "borderRadius"]), ...g(c.querySelector(".package-price"), ["color", "fontSize"])]; });
  assert.deepEqual(await feat(p.page), await feat(v.page));
  await v.ctx.close();
  await p.ctx.close();
});

await step("[reserva] formulário: validação, resumo, mensagem de WhatsApp (sem envio real), sem 'confirmada'", async () => {
  const { ctx, page } = await open("/fotografia");
  await page.getByRole("button", { name: "Reservar sessão — Pacote Máximo" }).click();
  const f = page.getByTestId("reservation-form");
  await f.waitFor();
  for (const l of ["Serviço", "Pacote seleccionado", "Nome completo", "Telefone / WhatsApp", "E-mail", "Data pretendida", "Hora pretendida", "Observações adicionais"]) assert.ok(await f.getByText(l, { exact: false }).first().isVisible(), l);
  assert.ok((await f.textContent()).includes("(opcional)"));
  await f.getByRole("button", { name: /Enviar pedido pelo WhatsApp/ }).click();
  assert.equal((await opened(page)).length, 0, "validação bloqueia");
  assert.ok(await f.getByText("Indique o seu nome completo.").isVisible());
  await f.locator('[name="name"]').fill("Ana Teste");
  await f.locator('[name="phone"]').fill("923456789");
  await f.locator('[name="date"]').fill("2099-06-15");
  await f.locator('[name="time"]').fill("10:30");
  await f.locator('[name="notes"]').fill("Retratos corporativos");
  assert.equal((await f.getByTestId("estimate").textContent()).trim(), "75.000 Kz");
  await f.getByRole("button", { name: /Enviar pedido pelo WhatsApp/ }).click();
  const o = await opened(page);
  assert.equal(o.length, 1);
  assert.ok(o[0].startsWith("https://wa.me/244973581978?text="));
  const m = decoded(o[0]);
  for (const s of ["Pedido de reserva", "Sessão fotográfica no estúdio", "Pacote Máximo", "30 fotografias editadas", "75.000 Kz", "Ana Teste", "923456789", "15/06/2099", "10:30", "Retratos corporativos", "aguardo a confirmação"]) assert.ok(m.includes(s), `falta "${s}"`);
  assert.ok(!/reserva confirmada/i.test(m));
  const st = await f.getByRole("status").textContent();
  assert.ok(st.includes("só fica confirmada quando a equipa Viraliza responder"));
  await ctx.close();
});

await step("[reserva] trocar de pacote no formulário actualiza resumo e URL; 'Escolher outro pacote' fecha", async () => {
  const { ctx, page } = await open("/estudio?pacote=bruta-1h");
  const f = page.getByTestId("reservation-form");
  await f.waitFor();
  assert.equal((await f.getByTestId("estimate").textContent()).trim(), "40.000 Kz");
  await f.locator('[name="offerId"]').click();
  await page.getByRole("option", { name: /Pacote Premium/ }).click();
  assert.equal((await f.getByTestId("estimate").textContent()).trim(), "300.000 Kz");
  assert.ok(page.url().includes("pacote=premium"));
  await f.getByRole("button", { name: "Escolher outro pacote" }).click();
  assert.equal(await page.getByTestId("reservation-form").count(), 0);
  assert.ok(!page.url().includes("pacote="));
  await ctx.close();
});

for (const r of ["/estudio", "/podcast", "/fotografia", "/cobertura", "/producao-video", "/transmissao-ao-vivo", "/pos-producao"]) {
  await step(`[${r}] hero, benefícios, incluído, FAQ e botões de WhatsApp`, async () => {
    const { ctx, page } = await open(r);
    assert.ok(await page.locator("[data-page-hero] img").first().isVisible(), "imagem do hero");
    assert.ok(await page.getByRole("heading", { name: "O que está incluído" }).isVisible());
    assert.ok((await page.locator("details.faq").count()) >= 2, "FAQs");
    const wa = await page.locator('a[href^="https://wa.me/244973581978"]').count();
    assert.ok(wa >= 2, "botões de WhatsApp");
    await page.locator("details.faq summary").first().click();
    assert.ok(await page.locator("details.faq[open] p").first().isVisible());
    await ctx.close();
  });
}

await step("[cobertura] pedido de proposta abre o modal com o serviço e envia mensagem (sem envio real)", async () => {
  const { ctx, page } = await open("/cobertura");
  await page.locator("[data-page-hero]").getByRole("button", { name: /Pedir proposta/ }).click();
  const dlg = page.getByRole("dialog");
  await dlg.waitFor();
  assert.equal(await dlg.locator('[name="service"]').getAttribute("data-value"), "Cobertura de Eventos Corporativos");
  await dlg.locator('[name="name"]').fill("Carlos");
  await dlg.locator('[name="phone"]').fill("+244 923 000 111");
  await dlg.getByText("Streaming", { exact: true }).click();
  await dlg.getByRole("button", { name: /Enviar pelo WhatsApp/i }).click();
  const m = decoded((await opened(page))[0]);
  assert.ok(m.includes("Cobertura de evento") && m.includes("Streaming") && m.includes("Carlos"));
  await page.keyboard.press("Escape");
  assert.equal(await page.getByRole("dialog").count(), 0);
  await ctx.close();
});

await step("[contactos] formulário e localização", async () => {
  const { ctx, page } = await open("/contactos");
  assert.ok(await page.getByText("Luanda, Angola").first().isVisible());
  const f = page.locator("form");
  await f.locator('[name="name"]').fill("Rita");
  await f.locator('[name="subject"]').click();
  await page.getByRole("option", { name: "Fotografia" }).click();
  assert.equal(await f.locator('[name="subject"]').getAttribute("data-value"), "Fotografia");
  await f.locator('[name="email"]').fill("rita@exemplo.ao");
  await f.locator('[name="message"]').fill("Gostaria de saber mais sobre os serviços.");
  await f.getByRole("button", { name: "Enviar mensagem" }).click();
  await f.getByRole("link", { name: "WhatsApp" }).waitFor({ timeout: 8000 });
  await ctx.close();
});

await step("[portfólio] estado honesto sem projectos inventados", async () => {
  const { ctx, page } = await open("/portfolio");
  assert.ok(await page.getByRole("status").getByText(/em preparação|a ser preparados/i).first().isVisible());
  await ctx.close();
});

// ---------- Select ----------
const lum = (rgb) => {
  const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const scheme of ["light", "dark"]) {
  await step(`[select ${scheme}] fundo branco, texto escuro, contraste, 44 px, destaque #FCBE09`, async () => {
    const { ctx, page } = await open("/fotografia?pacote=medio", { colorScheme: scheme });
    const sel = page.locator('[name="offerId"]');
    await sel.waitFor();
    const closed = await sel.evaluate((e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return { bg: s.backgroundColor, color: s.color, border: s.borderTopColor, radius: s.borderTopLeftRadius, h: r.height }; });
    assert.equal(closed.bg, "rgb(255, 255, 255)");
    assert.ok(contrast(closed.color, closed.bg) >= 7, `contraste fechado ${contrast(closed.color, closed.bg)}`);
    assert.ok(closed.h >= 44, `altura ${closed.h}`);
    assert.ok(parseFloat(closed.radius) >= 8);
    await sel.click();
    const list = page.getByRole("listbox");
    assert.ok(await list.isVisible());
    const lb = await list.evaluate((e) => getComputedStyle(e).backgroundColor);
    assert.equal(lb, "rgb(255, 255, 255)");
    const opts = await page.getByRole("option").evaluateAll((o) => o.map((e) => { const s = getComputedStyle(e); return { bg: s.backgroundColor, color: s.color, h: e.getBoundingClientRect().height, sel: e.getAttribute("aria-selected") }; }));
    assert.equal(opts.length, 3);
    for (const o of opts) { assert.ok(o.h >= 44, "opção ≥ 44 px"); assert.ok(contrast(o.color, o.bg === "rgba(0, 0, 0, 0)" ? "rgb(255,255,255)" : o.bg) >= 4.5, "contraste opção"); }
    assert.equal(opts.filter((o) => o.sel === "true").length, 1);
    // opção activa: amarelo da marca com texto escuro
    await page.getByRole("option").first().hover();
    const act = await page.getByRole("option").first().evaluate((e) => { const s = getComputedStyle(e); return [s.backgroundColor, s.color]; });
    assert.equal(act[0], "rgb(252, 190, 9)");
    assert.ok(contrast(act[1], act[0]) >= 7);
    await ctx.close();
  });
}

await step("[select] teclado: abrir, navegar, escolher, Esc, tipagem; ARIA", async () => {
  const { ctx, page } = await open("/fotografia?pacote=minimo");
  const sel = page.locator('[name="offerId"]');
  await sel.waitFor();
  assert.equal(await sel.getAttribute("role"), "combobox");
  assert.equal(await sel.getAttribute("aria-expanded"), "false");
  assert.ok((await sel.getAttribute("aria-labelledby")).includes("label"), "rótulo associado");
  await sel.focus();
  await page.keyboard.press("ArrowDown");
  assert.equal(await sel.getAttribute("aria-expanded"), "true");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await sel.getAttribute("data-value"), "medio");
  assert.equal(await sel.getAttribute("aria-expanded"), "false");
  await page.keyboard.press("Enter");
  await page.keyboard.press("End");
  await page.keyboard.press("Escape");
  assert.equal(await sel.getAttribute("data-value"), "medio", "Esc não altera");
  assert.equal(await sel.getAttribute("aria-expanded"), "false");
  assert.ok(await sel.evaluate((e) => e === document.activeElement), "foco devolvido ao campo");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Home");
  await page.keyboard.press(" ");
  assert.equal(await sel.getAttribute("data-value"), "minimo");
  await ctx.close();
});

await step("[select] erro de validação: estado visual, aria-invalid e foco", async () => {
  const { ctx, page } = await open("/contactos");
  const sel = page.locator('[name="subject"]');
  await sel.focus();
  await page.waitForTimeout(400);
  const ring = await sel.evaluate((e) => getComputedStyle(e).boxShadow);
  assert.ok(/252, 190, 9/.test(ring), "anel de foco amarelo");
  // estado de erro: borda vermelha (aria-invalid)
  await sel.evaluate((e) => e.setAttribute("aria-invalid", "true"));
  await page.waitForTimeout(400);
  const border = await sel.evaluate((e) => getComputedStyle(e).borderTopColor);
  assert.equal(border, "rgb(180, 35, 24)");
  await ctx.close();
});

await step("[select] toque (telemóvel): abre e escolhe", async () => {
  const { ctx, page } = await open("/fotografia?pacote=minimo", { viewport: { width: 390, height: 844 }, mobile: true });
  const sel = page.locator('[name="offerId"]');
  await sel.scrollIntoViewIfNeeded();
  await sel.tap();
  await page.getByRole("option", { name: /Pacote Máximo/ }).tap();
  assert.equal(await sel.getAttribute("data-value"), "maximo");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await ctx.close();
});

// ---------- larguras ----------
for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [1280, 720], [1920, 1080]]) {
  await step(`[${w}×${h}] páginas de serviço sem scroll horizontal nem sobreposição do cabeçalho`, async () => {
    for (const r of ["/fotografia?pacote=medio", "/estudio", "/contactos"]) {
      const { ctx, page } = await open(r, { viewport: { width: w, height: h }, mobile: w < 800 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${r} scroll horizontal`);
      const over = await page.evaluate(() => [...document.querySelectorAll("main *")].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.right > innerWidth + 1 && getComputedStyle(e).position !== "fixed" && !e.closest(".overflow-x-auto,.sel-list,[aria-hidden=true]") && !e.matches(".pointer-events-none"); }).length);
      assert.equal(over, 0, `${r}: elementos fora do ecrã`);
      await ctx.close();
    }
  });
}

await browser.close();
let fail = 0;
for (const [s, n, e] of results) {
  console.log(`${s} ${n}${e ? "  → " + e : ""}`);
  if (s === "✘") fail++;
}
console.log(`\n${results.length - fail}/${results.length} testes OK`);
process.exit(fail ? 1 : 0);
