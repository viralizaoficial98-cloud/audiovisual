# Inventário técnico do motor 3D

Gerado por `node tests/perf/scene-inventory.mjs` na build de produção (Chromium + SwiftShader, 1280×720). **Contagens** (triângulos, draw calls, objectos, memória estimada) são exactas para a cena; **tempos/FPS não** (sem GPU real).

## Cena (igual em todos os níveis; muda só o que é desenhado/activado)

| Métrica | Valor |
|---|---|
| Nós na cena | 1870 |
| Malhas (Mesh) | 722 |
| InstancedMesh | 7 |
| Linhas (cabos/guias) | 131 |
| Sprites (brilhos/bokeh) | 150 |
| Triângulos totais (estúdio completo) | 69.876 |
| Vértices | 109.426 |
| Geometrias únicas | 825 |
| Reutilização de geometria (malhas/geometrias) | 0.88 |
| Materiais únicos | 361 |
| Texturas únicas | 45 |
| Objectos escondidos (`visible=false`) | 269 |
| Malhas com `castShadow` | 546 |

**Luzes:** 2× AmbientLight, 2× HemisphereLight, 9× SpotLight, 9× PointLight (todas existem desde o início, com intensidade 0 até à sua fase: o número de shaders não muda durante a animação).

## Por nível de qualidade (estúdio completo, p = 100 %)

| | low | medium | high | ultra |
|---|---|---|---|---|
| Draw calls | 712 | 716 | 1067 | 942 |
| Triângulos desenhados | 68.630 | 68.758 | 107.474 | 84.326 |
| Geometrias na GPU | 700 | 838 | 839 | 839 |
| Texturas na GPU | 43 | 66 | 75 | 75 |
| Programas (shaders) | 28 | 54 | 60 | 60 |
| Resolução do canvas (CSS × DPR) | 1280×720 @ 1.1× | 1280×720 @ 1.4× | 1280×720 @ 1.5× | 640×360 @ 2× |
| Sombras | off | off | PCF suave, 1024x1024, 1024x1024 | PCF suave, 2048x2048, 1024x1024 |
| Memória estimada (MB): geometria | 2.78 | 2.79 | 2.79 | 2.79 |
| … texturas (c/ mipmaps) | 27.45 | 41.99 | 41.99 | 41.99 |
| … mapas de sombra | 0 | 0 | 8 | 20 |
| … framebuffer (cor+profundidade) | 8.51 | 13.78 | 15.82 | 7.03 |
| **… total estimado** | 38.74 | 58.57 | 68.6 | 71.82 |

_Nota: o nível **ultra** foi medido com o ecrã a 640×360 (CSS) porque o renderizador por software não consegue arrancar a 1280×720@2×; o seu framebuffer real num ecrã 1280×720 seria ≈ 28 MB (total ≈ 93 MB). As contagens de draw calls/triângulos variam ligeiramente com a resolução (abate por frustum/sombras)._

_Pós-processamento (não incluído nos contadores acima): bloom + vinheta + ACES em medium/high/ultra no desktop (multisampling 0/2/4); desligado em low e em ecrãs tácteis._

## Evolução ao longo da sequência (draw calls / triângulos desenhados)

| p | low | medium | high | ultra |
|---|---|---|---|---|
| 5 % | 95 / 18k | 95 / 18k | 154 / 30k | 154 / 30k |
| 38 % | 110 / 19k | 110 / 19k | 169 / 31k | 167 / 31k |
| 50 % | 280 / 27k | 286 / 27k | 414 / 41k | 414 / 41k |
| 70 % | 720 / 69k | 729 / 69k | 973 / 89k | 973 / 89k |
| 100 % | 712 / 69k | 716 / 69k | 1067 / 107k | 942 / 84k |

Objectos fora de fase **não são desenhados**: com as peças no chão (p = 5 %) só se desenham ~95 de 722 malhas.

## Maiores texturas

| Tamanho | Origem |
|---|---|
| 980×900 | `st:3000/textures/camera/lens-barrel.webp` |
| 1024×820 | `ost:3000/textures/camera/side-panel.webp` |
| 1024×720 | `canvas` |
| 768×768 | `ost:3000/textures/camera/lens-glass.webp` |
| 1024×576 | `canvas` |
| 1024×560 | `canvas` |

## Geometrias mais pesadas (triângulos)

| Tipo | Triângulos | Usos |
|---|---|---|
| ExtrudeGeometry | 3232 | 1 |
| TorusGeometry | 2016 | 1 |
| ExtrudeGeometry | 1376 | 1 |
| ExtrudeGeometry | 1376 | 1 |
| TorusGeometry | 1024 | 1 |
| TorusGeometry | 1024 | 1 |
