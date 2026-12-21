// Gera as capturas de ecrã de evidência da Fase 7 (servidor já iniciado). Uso: node tests/e2e/evidence7.mjs [url] [pasta]
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://localhost:3000";
const OUT = process.argv[3] || "docs/evidencias/fase7";
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const pages = ["sobre", "estudio", "podcast", "fotografia", "cobertura", "portfolio", "contactos", "producao-video"];

for (const [name, vp, mobile] of [["desktop", { width: 1440, height: 900 }, false], ["mobile", { width: 390, height: 844 }, true]]) {
  const ctx = await browser.newContext({ viewport: vp, ...(mobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
  const page = await ctx.newPage();
  await page.addInitScript(() => (window.open = () => null));
  // inicial: estado final do banner + resto da página
  await page.goto(URL + "/?quality=low", { waitUntil: "networkidle" });
  await page.waitForFunction(() => !document.querySelector("[data-hero-loader]"), null, { timeout: 120000 });
  await page.getByRole("button", { name: "Saltar introdução" }).click();
  await page.waitForFunction(() => window.__viralizaHero.progress > 0.99);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/${name}-inicio-banner.png` });
  await page.evaluate(() => { document.getElementById("conteudo").scrollIntoView(); });
  await page.waitForTimeout(300);
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
  await page.screenshot({ path: `${OUT}/${name}-inicio-completa.png`, fullPage: true });
  for (const p of pages) {
    await page.goto(`${URL}/${p}`, { waitUntil: "networkidle" });
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${name}-${p}.png`, fullPage: true });
  }
  // fluxo de reserva de fotografia com o Select aberto
  await page.goto(`${URL}/fotografia?pacote=medio`, { waitUntil: "networkidle" });
  await page.getByTestId("reservation-form").waitFor();
  await page.waitForTimeout(1200);
  await page.locator('[name="name"]').fill("Ana Teste");
  await page.locator('[name="offerId"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}-fotografia-reserva-select-aberto.png` });
  await page.keyboard.press("Escape");
  await ctx.close();
}
// Select em modo escuro
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: "dark" });
const page = await ctx.newPage();
await page.goto(`${URL}/cobertura`, { waitUntil: "networkidle" });
await page.locator("[data-page-hero]").getByRole("button", { name: /Pedir proposta/ }).click();
await page.getByRole("dialog").locator('[name="eventType"]').click();
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/desktop-select-modo-escuro-modal.png` });
await browser.close();
console.log("ok");
