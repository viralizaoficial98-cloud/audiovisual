// Inventário técnico do motor 3D (geometria, materiais, texturas, luzes, draw calls, memória).
// Corre contra a build de produção com `?perf` (expõe o renderer). Uso:
//   node tests/perf/scene-inventory.mjs [url] [out.json] [tiers=low,medium,high,ultra]
// NOTA: sem GPU real (SwiftShader) os números de contagem (triângulos, draw calls, memória
// estimada) são válidos; tempos/FPS não são. Memória = estimativa a partir dos buffers/texturas.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://localhost:3000";
const OUT = process.argv[3] || "scene-inventory.json";
const TIERS = (process.argv[4] || "low,medium,high,ultra").split(",");
const POINTS = [0.05, 0.38, 0.5, 0.7, 1.0];

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const result = {};
for (const tier of TIERS) {
  const ctx = await browser.newContext({ viewport: { width: +(process.env.VPW || 1280), height: +(process.env.VPH || 720) }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${URL}/?quality=${tier}&perf&intro=1`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !document.querySelector("[data-hero-loader]"), null, { timeout: 700000 });
  await page.evaluate(() => window.__viralizaPlayer.setPaused(true));
  await page.waitForFunction(() => window.__viralizaHero.prepared >= 2, null, { timeout: 400000 });
  const rows = [];
  for (const p of POINTS) {
    await page.evaluate((p) => window.__viralizaPlayer.seek(window.__viralizaMap.sceneToScroll(p)), p);
    await page.waitForFunction((p) => Math.abs(window.__viralizaHero.progress - p) < 0.002, p, { timeout: 30000 });
    await page.waitForTimeout(+(process.env.SETTLE || 1200));
    rows.push({ p, ...(await page.evaluate(inventory)) });
  }
  result[tier] = { points: rows, errors };
  console.log(tier, rows.map((r) => `p${r.p}: ${r.render.calls} calls / ${(r.render.triangles / 1000).toFixed(0)}k tri`).join(" | "));
  await ctx.close();
}
fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
await browser.close();

function inventory() {
  const { gl, scene, camera } = window.__viralizaGL;
  // medição própria do frame da cena (sem pós-processamento: o composer só deixa o último passe nos contadores)
  const prevAuto = gl.info.autoReset;
  gl.info.autoReset = false;
  gl.info.reset();
  gl.render(scene, camera);
  const frame = { calls: gl.info.render.calls, triangles: gl.info.render.triangles, points: gl.info.render.points, lines: gl.info.render.lines };
  gl.info.autoReset = prevAuto;
  const THREE_ = {};
  const geos = new Map(), mats = new Map(), texs = new Map();
  let meshes = 0, instanced = 0, points = 0, lines = 0, sprites = 0, hiddenObjs = 0, castMeshes = 0, totalTris = 0, totalVerts = 0;
  const lights = {};
  const castLights = [];
  const nodes = { total: 0 };
  const instTris = { n: 0 };
  scene.traverse((o) => {
    nodes.total++;
    if (o.visible === false) hiddenObjs++;
    if (o.isLight) {
      lights[o.type] = (lights[o.type] || 0) + 1;
      if (o.castShadow) castLights.push({ type: o.type, map: o.shadow?.mapSize ? `${o.shadow.mapSize.x}x${o.shadow.mapSize.y}` : "?" });
    }
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
    if (o.isMesh) meshes++;
    if (o.isInstancedMesh) instanced++;
    if (o.isPoints) points++;
    if (o.isLine) lines++;
    if (o.isSprite) sprites++;
    if (o.castShadow) castMeshes++;
    const g = o.geometry;
    if (g) {
      const n = o.isInstancedMesh ? o.count : 1;
      const idx = g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0;
      totalTris += (o.isMesh ? idx / 3 : 0) * n;
      totalVerts += (g.attributes.position?.count || 0);
      const e = geos.get(g.uuid) || { uses: 0, tris: o.isMesh ? idx / 3 : 0, bytes: 0, name: g.type };
      e.uses++;
      if (!e.bytes) for (const k in g.attributes) e.bytes += g.attributes[k].array.byteLength;
      if (!e.bytes && g.index) e.bytes += g.index.array.byteLength;
      if (g.index) e.bytes += g.index.array.byteLength;
      geos.set(g.uuid, e);
    }
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      if (!m) continue;
      const e = mats.get(m.uuid) || { type: m.type, uses: 0, transparent: !!m.transparent };
      e.uses++;
      mats.set(m.uuid, e);
      for (const k in m) {
        const t = m[k];
        if (t && t.isTexture && t.image) {
          const w = t.image.width || t.image.videoWidth || 0, h = t.image.height || t.image.videoHeight || 0;
          texs.set(t.uuid, { w, h, key: k, name: t.name || "", mips: t.generateMipmaps !== false, src: (t.image.currentSrc || t.image.src || "canvas").slice(-40) });
        }
      }
    }
  });
  if (scene.environment && scene.environment.isTexture) texs.set(scene.environment.uuid, { w: 256, h: 256 * 2, key: "environment(PMREM)", mips: true, src: "pmrem" });
  const texBytes = [...texs.values()].reduce((a, t) => a + t.w * t.h * 4 * (t.mips ? 1.33 : 1), 0);
  const geoBytes = [...geos.values()].reduce((a, g) => a + g.bytes, 0);
  const dupSrc = {};
  for (const t of texs.values()) dupSrc[t.src + "@" + t.w + "x" + t.h] = (dupSrc[t.src + "@" + t.w + "x" + t.h] || 0) + 1;
  const dupTex = Object.entries(dupSrc).filter(([, n]) => n > 1).length;
  const progs = gl.info.programs ? gl.info.programs.length : 0;
  const shadowMapBytes = castLights.reduce((a, l) => { const [w, h] = l.map.split("x").map(Number); return a + w * h * 4; }, 0);
  const dpr = gl.getPixelRatio();
  const size = gl.getSize({ x: 0, y: 0, set(a, b) { this.x = a; this.y = b; return this; } });
  const fb = Math.round(size.x * dpr) * Math.round(size.y * dpr) * 4 * 2; // cor + profundidade
  return {
    render: frame,
    gpuObjects: { geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: progs },
    scene: { nodes: nodes.total, meshes, instancedMeshes: instanced, points, lines, sprites, hiddenObjects: hiddenObjs, shadowCasters: castMeshes, totalTriangles: Math.round(totalTris), totalVertices: totalVerts },
    unique: { geometries: geos.size, materials: mats.size, textures: texs.size, geometryReuseRatio: +(meshes / Math.max(1, geos.size)).toFixed(2), duplicateTextureKeys: dupTex },
    lights, shadowCasters: castLights,
    memoryEstimateMB: { geometry: +(geoBytes / 1048576).toFixed(2), textures: +(texBytes / 1048576).toFixed(2), shadowMaps: +(shadowMapBytes / 1048576).toFixed(2), framebuffer: +(fb / 1048576).toFixed(2), total: +((geoBytes + texBytes + shadowMapBytes + fb) / 1048576).toFixed(2) },
    canvas: { cssW: size.x, cssH: size.y, dpr: +dpr.toFixed(2), shadowMap: gl.shadowMap.enabled ? gl.shadowMap.type : "off" },
    topTextures: [...texs.values()].sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 6),
    topGeometries: [...geos.values()].sort((a, b) => b.tris - a.tris).slice(0, 6).map((g) => ({ name: g.name, tris: g.tris, uses: g.uses })),
  };
}
