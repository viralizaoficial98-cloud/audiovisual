# Fase 4 — animação leve (menos draw calls, sem congelamentos nem ecrã escuro)

Base: `d2daec2` (produção). Medições em Chromium + SwiftShader (sem GPU real): **contagens de draw calls e imagens são exactas; FPS não foi medido** — validar em dispositivos reais.

## Causas encontradas (no código, não só nas contas da câmara)
1. **Nível "ultra" automático** (introduzido na fase 2): em PCs com GPU dedicada ligava sombras suaves, reflexo no chão, MSAA e DPR até 2× — a combinação mais pesada, no hardware onde ninguém a pediu.
2. **Mudança de nível a meio da sequência** (`onDowngrade`): mudava sombras/pós-processamento com a cena a correr → todos os materiais recompilavam (congelamento) e o composer era recriado (frames pretos).
3. **Recriação da cena após perda de contexto**: a cena reconstruía-se a preto durante vários segundos (texturas/alvos de render perdidos).
4. **Fim da sequência**: o ciclo de render parava por completo; se o navegador limpasse o buffer do canvas (pressão de memória da GPU, redimensionamento, voltar ao separador), o canvas ficava **preto para sempre**.
5. **~700 draw calls** (722 malhas), mais ~550 na passagem de sombras.

## Correcções
| Problema | Correcção | Ficheiros |
|---|---|---|
| Draw calls | **Fusão automática de peças assentes** (batching por material): cada grupo da cena que deixa de se mexer funde as suas malhas numa por material; desfaz-se sozinha se a peça voltar a mexer-se. Imagem idêntica (0,00 % de diferença, testado em p=0,46/0,7/1) | `src/scene/parts/StaticBatcher.tsx` |
| Draw calls | **Corte de detalhe** por nível (raio mínimo 10 / 6 / 3 cm em low / medium / high) nas peças minúsculas do kit e estúdio | idem |
| Peso | **Sombras dinâmicas e reflexo no chão só em `ultra`**, que já não é escolhido automaticamente (só `?quality=ultra`). Pós-processamento (bloom+vinheta) só em high/ultra, sem MSAA fora do ultra | `quality.ts`, `HeroScene.tsx`, `Environment.tsx`, `effects.tsx` |
| Peso | **DPR mais baixo** (low 0,6–1 · medium 0,75–1,1 · high 0,85–1,25) e **orçamento de píxeis** por nível (0,9 / 1,6 / 2,4 / 4 Mpx): ecrãs 4K/ultrawide não pagam o custo de 4K | `HeroScene.tsx` |
| Congelamento | O nível **nunca muda a meio**: se mesmo ao DPR mínimo o ritmo não chega, passa à composição estática | `CinematicHero.tsx` |
| Ecrã escuro | **Redesenho a cada 1 s** no estado final + em `resize`/`focus`/`pageshow`/`visibilitychange` (um frame ≈ nada; o ciclo contínuo continua parado) | `HeroScene.tsx` |
| Ecrã escuro | Perda de contexto → **fade suave para a composição estática** em ≤ 1,2 s (ou logo que o contexto volte): nunca se reconstrói a cena a preto | `HeroScene.tsx`, `CinematicHero.tsx`, `HeroFallback.tsx` |
| Fallback suave | Lentidão/erro/contexto perdido: a imagem final surge por cima da cena com fade de 0,8 s (textos no estado final), sem frames pretos | idem |

## Draw calls (por nível, 1280×720, `tests/perf/scene-inventory.mjs`, p = 70 % / 100 %)
| Nível | Antes (d2daec2) | Agora |
|---|---|---|
| low | 720 / 712 | **270 / 315** |
| medium | 729 / 716 | **394 / 361** |
| high | 973 / 1067 (com sombras) | **454 / 418** (sem sombras) |

Em low a comparação directa com/sem fusão, mesmo corte de detalhe: p=70 % 507→**270**, p=100 % 408→**254**, p=46 % 230→**138**.

## Testes (build de produção)
- Lint/typecheck OK · unitários 14/14 · build OK.
- E2E **54/54** (um passo foi actualizado de propósito: no fim já não é "0 draws" mas "≤ 1 redesenho/s").
- Robustez **18/18** (3 novos/alterados): contexto perdido + recuperação → fade para estático sem erros; aparelho lento → estático (sem mudar de nível a meio); níveis (agora high sem sombras; `?quality=ultra` com sombras 2048); **batching** (menos draw calls, imagem igual); **reprodução completa em tempo real** até ao fim (19 s aqui), sem erros, cenário final claro (luminância média 49, 31 % de píxeis claros) e a continuar a ser redesenhado.
- Matriz **17 resoluções, 0 problemas**. Lighthouse (laboratório): mobile 93, desktop 100 (host ruidoso; caminho estático inalterado).

## Limitações
- Sem GPU real: FPS e a suavidade percebida **não foram medidos**. A redução de ~55–60 % das draw calls e a eliminação das causas acima são o que se pode garantir; confirmar num PC, num portátil e em telemóveis.
- Peças com material próprio (≈ 55 materiais, 31 transparentes) não se fundem: ~250–420 draw calls restantes. Próximo passo possível: unificar materiais e modelos GLB optimizados.
- Perde-se o reflexo no chão e as sombras projectadas nos níveis automáticos (decisão: fluidez antes do realismo). `?quality=ultra` volta a ligá-los.
