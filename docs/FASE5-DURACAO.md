# Fase 5 — duração garantida da animação (≈ 15–19 s) e fim sempre visível

Base: `17f19a4` (produção). Medições em Chromium + SwiftShader (sem GPU real): as **durações** são de relógio real e válidas; o FPS não foi medido.

## Problemas encontrados
1. O relógio da sequência limitava cada frame a 0,1 s: num aparelho lento (poucos fps) a animação **alongava-se** (podia passar de 40 s).
2. A espera por fases por preparar na GPU (kit, estúdio) podia ser **indefinida** — pausas longas e, no pior caso, a sequência nunca terminava.
3. Se o 3D demorasse a desenhar o 1.º frame, o visitante ficava à espera sem prazo.
4. O convite "DESLIZE PARA DESCOBRIR" aparecia durante a animação automática (não é preciso fazer nada para a ver) — confuso.
5. O fallback de imagens carregava só as 2 primeiras fotografias (as restantes apareciam tarde).

## Correcções
| Alteração | Ficheiros |
|---|---|
| **Relógio de tempo real**: a sequência avança pelo tempo decorrido (aparelhos lentos saltam frames em vez de demorar mais). Duração 16,5 s + 1,5 s de abertura = **18 s** | `heroPlayer.ts`, `phases.ts` |
| **Prazo máximo de 18,5 s**: se tudo estiver preparado, desliza (0,6 s, suave) para o estado final; se a GPU não preparou o estúdio, passa à composição final estática com fade (sem ecrã preto) | `heroPlayer.ts`, `CinematicHero.tsx` |
| **Espera acumulada máxima de 3,5 s** por fases por preparar (antes: indefinida) → composição final estática | idem |
| **8 s para o 1.º frame 3D**: senão composição final estática | `CinematicHero.tsx` |
| As salvaguardas estão **sempre activas em produção**, também com `?quality=` manual; só um navegador automatizado (`navigator.webdriver`) com qualidade forçada as suspende (testes em renderização por software) | `quality.ts`, `CinematicHero.tsx` |
| "Deslize para descobrir" **removido durante a animação**; no fim (só ≥ 900 px, sem sobrepor botões) mostra "EXPLORE O SITE". Em ecrãs pequenos não aparece. O indicador de progresso e o botão "Saltar introdução" mantêm-se | `HeroOverlay.tsx`, `heroTimeline.ts` |
| Fallback de imagens: todas as fotografias carregam de imediato (sem frames vazios) | `HeroFallback.tsx` |

Nenhum efeito novo, nenhuma alteração ao batching/níveis da fase 4.

## Duração efectiva medida (relógio real, do 1.º progresso ao estado final)
| Cenário | Duração |
|---|---|
| WebGL (renderização por software, 1–3 fps) | 15,7 s (+ 1,5 s de abertura; `docs/evidencias/fase5/duracao.txt`) |
| Fallback de imagens (sem WebGL) | 16,5 s (+ 1,5 s de abertura), sem pausas > 2,6 s |
| Aparelho lento (3D atrasado 12 s) | composição final estática visível aos 9,2 s |

## Testes (build de produção)
Lint/typecheck OK · build OK · unitários 14/14 · E2E 54/54 (uma tolerância ajustada: o relógio já não é "esticado" em máquinas lentas) · robustez com 4 passos novos (duração WebGL, duração do fallback, aparelho lento, convite de scroll) · matriz 17 resoluções · Lighthouse.

## Limitações
Sem GPU real. Num aparelho cuja GPU compile os shaders em < ~3,5 s a sequência corre em 3D até ao fim em ≈ 18 s; noutros, o visitante vê a composição final estática (com os mesmos textos e botões). Peças ainda por optimizar (materiais únicos) mantêm-se como na fase 4.
