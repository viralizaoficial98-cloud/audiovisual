# Preparação para a melhoria cinematográfica (modelos 3D)

Base técnica: ver `docs/INVENTARIO-3D.md` (números medidos). Conclusão do inventário: a cena tem **~70 mil triângulos** — muito pouco — mas **~700 draw calls** no estúdio completo (722 malhas, 825 geometrias únicas, 361 materiais, 45 texturas ≈ 42 MB estimados). **O custo em aparelhos modestos é de draw calls e shaders, não de triângulos.** Por isso substituir peças por GLB só compensa se o GLB reduzir malhas (uma peça = 1–3 malhas, em vez de dezenas de primitivas), não se aumentar a densidade de polígonos.

## Arquitectura de substituição gradual (implementada)

`src/scene/models/slots.tsx`:

- `GLB_MODELS` (vazio por defeito) mapeia um `SlotId` → `{ url, scale, position, rotation }`.
- `withSlot(id, ComponentProcedural)` devolve o componente procedural **ou** o GLB registado; se o GLB falhar (rede/formato) ou enquanto carrega, a peça procedural continua a ser desenhada.
- Já ligados: poltrona, sofá, microfone, auscultadores, TV, câmara de estúdio e planta (`props.tsx`). Os restantes `SlotId` (câmara de cinema, painel LED, softbox, ring light, tripé) estão reservados.
- Custo actual: **zero** (nenhum GLB é referenciado, nada é descarregado; um teste unitário garante o registo vazio).
- Validação antes de registar: `node scripts/check-glb.mjs ficheiro.glb [maxTris] [maxKB] [maxTex]` (triângulos, peso, texturas, compressão, **licença declarada**).

### Orçamentos propostos (por peça)

| Tipo | Triângulos | Peso (GLB) | Texturas | Compressão |
|---|---|---|---|---|
| Peça pequena (mic, auscultadores) | ≤ 6 000 | ≤ 250 KB | ≤ 1024², 1 material | meshopt + KTX2 |
| Mobiliário (poltrona, sofá) | ≤ 12 000 | ≤ 500 KB | ≤ 1024² (cor + normal/ORM) | meshopt + KTX2 |
| Equipamento (painel LED, softbox) | ≤ 8 000 | ≤ 350 KB | ≤ 1024² | meshopt + KTX2 |
| **Total de GLB na cena** | ≤ 120 000 | **≤ 3 MB** | — | carregados no estágio 2 (em segundo plano), nunca no JS inicial |

Requisitos: licença comercial (CC0 / CC-BY com atribuição / encomenda com cedência) **por escrito**; sem marcas de terceiros; materiais PBR compatíveis com `MeshStandardMaterial`; um único nó raiz por peça com origem na base; decoder Draco/meshopt servido localmente (`public/draco/`), nunca de CDN externa.

## Análise por elemento

| Elemento | Estado actual | Limitação visual | Melhoria possível | Realismo | Desempenho | Modelo externo? | Prioridade |
|---|---|---|---|---|---|---|---|
| **Câmara profissional** | ~35 peças procedurais com texturas recortadas das 4 fotos oficiais; montagem peça a peça | Cantos duros, sem chanfros reais, cabos e parafusos estilizados; é o herói da 1.ª fase | Biselar arestas-chave, mapas normal/roughness, parafusos instanciados (`InstancedMesh`) | Alto | Neutro/positivo (instanciar parafusos) | **Não agora.** GLB só se vier com as ~35 peças separadas e nomeadas (Blender) | **P1** (procedural) · P3 (GLB) |
| **Objectivas** | Cilindros/toros com material físico iridescente + textura AF/MF | Faltam elementos ópticos internos reais e reflexos de revestimento | Menos anéis duplicados; *clearcoat* + envMap mais forte; flare já existe | Médio-alto | Neutro | Não | P2 |
| **Tripés** | Cilindros telescópicos, pernas que abrem | Juntas e travões simples | Detalhe nas juntas via instanciação; sombra de contacto | Médio | Neutro | Não | P3 |
| **Microfones** | Cápsula + corpo simples; braços com varas | Falta rede/malha da cápsula, pop filter, logótipo gravado | Textura alfa para a rede; pop filter (disco + malha) | Médio-alto (aparecem no estado final, em plano próximo) | Neutro | **Sim, vantajoso** (peça pequena, ≤ 6 k tris, alto retorno) | **P1** |
| **Equipamento de luz** | Painéis LED com abas, anel, softbox octogonal expansível | Difusor plano, sem textura de LEDs; lado de trás da softbox visível | Textura emissiva de matriz LED; difusor com ruído; tecido na softbox | Médio-alto | Neutro | Não | P2 |
| **Softboxes** | Octógono que expande, boom na girafa | Estrutura muito regular | Costuras e velcro (normal map) | Médio | Neutro | Não | P3 |
| **Cadeiras (poltronas/sofás)** | Caixas arredondadas + almofadas amarelas | **Maior fraqueza do realismo**: geometria angular, tecido sem textura, sem costuras | Forma orgânica + normal map de tecido | **Muito alto** | Neutro se ≤ 12 k tris; ×4 instâncias partilham geometria | **Sim — maior ganho por GLB** (poltrona e sofá) | **P1** |
| **Mesa** | Base + tampo com logótipo | Tampo plano mate | Roughness map (madeira/laca), reflexos | Médio | Neutro | Não | P3 |
| **Paredes** | Painéis acústicos + ripas + fitas LED | Ripas lisas; pouca profundidade na espuma | Normal map nas espumas; ripas com ligeira variação | Médio-alto | Positivo (texturas partilhadas) | Não | P2 |
| **Piso** | Reflector desfocado (high/ultra); standard brilhante nos restantes | Em medium/low parece "vidro" sem reflexo; sem sombras de contacto | **Sombras de contacto falsas** (planos radiais) sob tripés/cadeiras nos níveis sem sombras; roughness map | **Muito alto em medium/low** | Muito baixo custo (planos instanciados) | Não | **P1** |
| **Logótipo Viraliza** | PNG recortado (~1160 px) aplicado como textura em vários sítios | **Pixelizado em 2560+**; arestas macias | **SVG oficial** → textura de alta resolução / `ShapeGeometry` extrudida | Alto | Neutro | **Depende do SVG** (não reconstruir sem autorização) | **P1 (bloqueado: falta o SVG)** |
| **Composição final do estúdio** | Mesmos elementos da imagem de referência, render menos exuberante | Prateleiras e decoração pobres; centro "limpo" pela softbox | Decoração de prateleira instanciada; luz de recorte; *light shafts* subtis | Alto | Neutro com instanciação | Não (decoração procedural/instanciada) | P2 |

## Ordem sugerida (sem aumentar o peso nem as draw calls)

1. **Sombras de contacto** + roughness do piso nos níveis medium/low (procedural, quase gratuito, grande efeito).
2. **Poltrona + sofá em GLB** (um modelo cada, instanciado) — validar com `check-glb`.
3. **Microfone em GLB**.
4. **Logótipo vectorial** assim que o SVG oficial estiver disponível.
5. Reduzir draw calls: fundir geometria estática do estúdio (`BatchedMesh`/`mergeGeometries` por material) — alvo −40 % de draw calls em aparelhos modestos.

## Não fazer

Não importar modelos de bibliotecas gratuitas sem licença verificada; não substituir a câmara por um GLB monolítico (perde-se a montagem peça a peça, que é o conceito da animação); não ultrapassar o orçamento de 3 MB só para ganhar realismo.
