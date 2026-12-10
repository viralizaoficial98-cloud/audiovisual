# Fase 3 — Animação 3D do hero: fluidez e desempenho

Âmbito: **apenas** a animação do hero (tempo/câmara/renderização). Conteúdos, formulários, serviços e o resto do site não foram tocados. Todas as medições são de laboratório (Chromium + SwiftShader, sem GPU real).

## O que já estava (e foi preservado)
Início automático (sem scroll), todas as fases em sequência, estado final com textos e botões, "Saltar/Rever introdução", memória por sessão, níveis ultra/high/medium/low, fallback estático, movimento reduzido, recuperação de contexto WebGL.

## O que mudou

| # | Alteração | Ficheiro | Efeito |
|---|---|---|---|
| 1 | Ritmo da sequência (tempo → cena) por interpolação monótona cúbica em vez de troços lineares | `src/animation/phases.ts` | Sem "trancos" de velocidade nas fronteiras de fase; o ritmo varia de forma contínua. Pontos de controlo idênticos → janelas de texto e de montagem inalteradas. Inverso exacto por bisecção. |
| 2 | Câmara: Hermite monótono por eixo (espaçamento não uniforme) em vez de Catmull-Rom com easing por segmento | `src/animation/math.ts` | Velocidade contínua nos keyframes (acabaram os arranques/paragens), sem desvios; arranca e pára suavemente no primeiro/último keyframe. |
| 3 | Peças minúsculas (raio < 5 cm no estúdio completo) deixam de projectar sombra | `src/scene/HeroScene.tsx` | −149 malhas na passagem de sombras (high/ultra). |

### Medição da suavidade da câmara (17 s, posição + alvo)
| | Antes | Depois |
|---|---|---|
| Velocidade máxima | 49,8 u/s | **22,5 u/s** |
| Aceleração máxima | 1701 | **328** |

(`docs/evidencias/fase3/suavidade-camara.txt`; teste unitário novo "movimento suave".)

### Draw calls (nível high, 1280×720, `tests/perf/scene-inventory.mjs`)
| Ponto da sequência | Antes | Depois |
|---|---|---|
| 70 % | 973 | **882** |
| 100 % | 1067 | **982** |

## Resultados dos testes (build de produção)
- Lint/typecheck OK · build OK · unitários 14/14 (+1 novo).
- E2E **54/54** · robustez **15/15** · matriz **17 resoluções, 0 problemas** (`docs/evidencias/fase3/`, imagens antes/depois em `*_antes-depois.jpg`).
- Lighthouse mobile (mediana de 3): **93** (LCP 0,91 s, CLS 0,001, TBT 322 ms); desktop 100/100/100/100.
  - Aviso de honestidade: este anfitrião é mais ruidoso do que o da fase 2 (o mesmo código da fase 2 mediu 91 / TBT 379 ms aqui — `lighthouse-antes-mesmo-host.json`). O Lighthouse mede o caminho estático (sem GPU); não há alteração no caminho estático, portanto as diferenças são ruído.

## Limitações
- Não há GPU real: **60 FPS e a suavidade percebida em dispositivos não foram medidos**; as melhorias de ritmo estão verificadas matematicamente e por capturas. Validar em telemóveis/portáteis reais.
- Iluminação/sombras/reflexos: não foram alterados nesta fase (a composição final foi revista e mantida; qualquer retoque sem GPU real seria às cegas).
- O "Saltar" continua a ir directamente ao estado final (não há planagem animada, para nunca desenhar fases ainda por preparar na GPU).
- A sequência pára de desenhar no estado final (poupança de bateria) — não foi adicionado movimento contínuo.
