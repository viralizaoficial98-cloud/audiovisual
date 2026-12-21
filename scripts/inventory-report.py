#!/usr/bin/env python3
"""Gera docs/INVENTARIO-3D.md a partir dos JSON de tests/perf/scene-inventory.mjs.
Uso: python3 scripts/inventory-report.py inv-low.json inv-medium.json inv-high.json inv-ultra.json > docs/INVENTARIO-3D.md"""
import json, sys
data = {}
for f in sys.argv[1:]:
    data.update(json.load(open(f)))
order = [t for t in ("low", "medium", "high", "ultra") if t in data]
fin = {t: data[t]["points"][-1] for t in order}      # p = 1.0 (estúdio completo)
first = {t: data[t]["points"][0] for t in order}     # p = 0.05 (peças no chão)
ref = fin[order[-1]]
print("# Inventário técnico do motor 3D\n")
print("Gerado por `node tests/perf/scene-inventory.mjs` na build de produção (Chromium + SwiftShader, 1280×720). "
      "**Contagens** (triângulos, draw calls, objectos, memória estimada) são exactas para a cena; **tempos/FPS não** (sem GPU real).\n")
print("## Cena (igual em todos os níveis; muda só o que é desenhado/activado)\n")
s = ref["scene"]; u = ref["unique"]
print(f"| Métrica | Valor |\n|---|---|")
for k, v in [("Nós na cena", s["nodes"]), ("Malhas (Mesh)", s["meshes"]), ("InstancedMesh", s["instancedMeshes"]), ("Linhas (cabos/guias)", s["lines"]), ("Sprites (brilhos/bokeh)", s["sprites"]),
             ("Triângulos totais (estúdio completo)", f'{s["totalTriangles"]:,}'.replace(",", ".")), ("Vértices", f'{s["totalVertices"]:,}'.replace(",", ".")),
             ("Geometrias únicas", u["geometries"]), ("Reutilização de geometria (malhas/geometrias)", u["geometryReuseRatio"]), ("Materiais únicos", u["materials"]),
             ("Texturas únicas", u["textures"]), ("Objectos escondidos (`visible=false`)", s["hiddenObjects"]), ("Malhas com `castShadow`", s["shadowCasters"])]:
    print(f"| {k} | {v} |")
print("\n**Luzes:** " + ", ".join(f"{n}× {t}" for t, n in ref["lights"].items()) + " (todas existem desde o início, com intensidade 0 até à sua fase: o número de shaders não muda durante a animação).\n")
print("## Por nível de qualidade (estúdio completo, p = 100 %)\n")
print("| | " + " | ".join(order) + " |\n|---|" + "---|" * len(order))
def row(label, fn): print(f"| {label} | " + " | ".join(str(fn(fin[t])) for t in order) + " |")
row("Draw calls", lambda r: r["render"]["calls"])
row("Triângulos desenhados", lambda r: f'{r["render"]["triangles"]:,}'.replace(",", "."))
row("Geometrias na GPU", lambda r: r["gpuObjects"]["geometries"])
row("Texturas na GPU", lambda r: r["gpuObjects"]["textures"])
row("Programas (shaders)", lambda r: r["gpuObjects"]["programs"])
row("Resolução do canvas (CSS × DPR)", lambda r: f'{int(r["canvas"]["cssW"])}×{int(r["canvas"]["cssH"])} @ {r["canvas"]["dpr"]}×')
row("Sombras", lambda r: r["canvas"]["shadowMap"] if r["canvas"]["shadowMap"] == "off" else ("PCF suave, " + ", ".join(x["map"] for x in r["shadowCasters"])))
row("Memória estimada (MB): geometria", lambda r: r["memoryEstimateMB"]["geometry"])
row("… texturas (c/ mipmaps)", lambda r: r["memoryEstimateMB"]["textures"])
row("… mapas de sombra", lambda r: r["memoryEstimateMB"]["shadowMaps"])
row("… framebuffer (cor+profundidade)", lambda r: r["memoryEstimateMB"]["framebuffer"])
row("**… total estimado**", lambda r: r["memoryEstimateMB"]["total"])
print("\n_Nota: o nível **ultra** foi medido com o ecrã a 640×360 (CSS) porque o renderizador por software não consegue arrancar a 1280×720@2×; o seu framebuffer real num ecrã 1280×720 seria ≈ 28 MB (total ≈ 93 MB). As contagens de draw calls/triângulos variam ligeiramente com a resolução (abate por frustum/sombras)._")
print("\n_Pós-processamento (não incluído nos contadores acima): bloom + vinheta + ACES em medium/high/ultra no desktop (multisampling 0/2/4); desligado em low e em ecrãs tácteis._\n")
print("## Evolução ao longo da sequência (draw calls / triângulos desenhados)\n")
print("| p | " + " | ".join(order) + " |\n|---|" + "---|" * len(order))
for i, p in enumerate(data[order[0]]["points"]):
    print(f'| {int(p["p"]*100)} % | ' + " | ".join(f'{data[t]["points"][i]["render"]["calls"]} / {data[t]["points"][i]["render"]["triangles"]/1000:.0f}k' for t in order) + " |")
print(f'\nObjectos fora de fase **não são desenhados**: com as peças no chão (p = 5 %) só se desenham ~{first[order[0]]["render"]["calls"]} de {s["meshes"]} malhas.')
print("\n## Maiores texturas\n")
print("| Tamanho | Origem |\n|---|---|")
for t in ref["topTextures"]: print(f'| {t["w"]}×{t["h"]} | `{t["src"]}` |')
print("\n## Geometrias mais pesadas (triângulos)\n")
print("| Tipo | Triângulos | Usos |\n|---|---|---|")
for g in ref["topGeometries"]: print(f'| {g["name"]} | {g["tris"]} | {g["uses"]} |')
