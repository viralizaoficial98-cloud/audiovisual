// Valida um GLB contra os orçamentos do projecto ANTES de o registar em slots.tsx.
// Uso: node scripts/check-glb.mjs ficheiro.glb [maxTris=20000] [maxKB=600] [maxTex=1024]
import fs from "node:fs";
const [file, maxTris = 20000, maxKB = 600, maxTex = 1024] = process.argv.slice(2);
if (!file) { console.error("uso: node scripts/check-glb.mjs ficheiro.glb [maxTris] [maxKB] [maxTex]"); process.exit(2); }
const buf = fs.readFileSync(file);
if (buf.toString("utf8", 0, 4) !== "glTF") { console.error("não é um GLB (magic)"); process.exit(2); }
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.toString("utf8", 20, 20 + jsonLen));
let tris = 0, verts = 0;
for (const m of json.meshes || []) for (const p of m.primitives) {
  const mode = p.mode ?? 4;
  const count = p.indices != null ? json.accessors[p.indices].count : json.accessors[p.attributes.POSITION].count;
  verts += json.accessors[p.attributes.POSITION].count;
  if (mode === 4) tris += count / 3;
}
const ext = json.extensionsUsed || [];
const kb = buf.length / 1024;
const imgs = (json.images || []).length;
const rep = {
  ficheiro: file, pesoKB: Math.round(kb), triangulos: Math.round(tris), vertices: verts,
  malhas: (json.meshes || []).length, materiais: (json.materials || []).length, texturas: imgs,
  extensoes: ext, compressao: { draco: ext.includes("KHR_draco_mesh_compression"), meshopt: ext.includes("EXT_meshopt_compression"), ktx2: ext.includes("KHR_texture_basisu") },
  licenca: json.asset?.copyright || json.asset?.extras?.license || "(não declarada — confirmar antes de usar)",
  gerador: json.asset?.generator,
};
console.log(JSON.stringify(rep, null, 1));
const problems = [];
if (tris > +maxTris) problems.push(`triângulos ${Math.round(tris)} > ${maxTris}`);
if (kb > +maxKB) problems.push(`peso ${Math.round(kb)} KB > ${maxKB} KB`);
if (imgs && !rep.compressao.ktx2 && kb > +maxKB / 2) problems.push("texturas sem KTX2/BasisU (considerar compressão)");
if (!json.asset?.copyright && !json.asset?.extras?.license) problems.push("licença não declarada no ficheiro");
if (problems.length) { console.error("✘ " + problems.join("; ")); process.exit(1); }
console.log("✔ dentro dos orçamentos");
