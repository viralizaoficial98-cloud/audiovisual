# Fase 2 — Estabilidade, desempenho e qualidade

Resultados medidos em **Chromium headless (SwiftShader, sem GPU real)**. Métricas de laboratório; **não** são métricas de utilizadores reais nem FPS/INP em dispositivos.

## Comparação (mediana de 3 execuções Lighthouse)

| Métrica | Antes (fase 1) | Agora |
|---|---|---|
| Mobile — Performance | 78 | **97** |
| Mobile — LCP | 3,47 s | **0,91 s** |
| Mobile — TBT | 508 ms | 209 ms |
| Mobile — CLS | 0,068 | **0,001** |
| Mobile — A11y / Boas práticas / SEO | — | 100 / 100 / 100 |
| Desktop — Perf / A11y / BP / SEO | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 (LCP 0,25 s, CLS 0,004) |
| JS transferido (carga inicial, mobile) | ~192 KB | ~165 KB (GSAP, ~28 KB gz, passou a chunk lazy) |
| Transferência total (mobile) | ~391 KB | ~366 KB |
| Recursos gráficos | `public/images` 3,5 MB · texturas 756 KB · hero 172 KB · marca 332 KB (inalterados; sem modelos externos) | idem |
| Chunk three (lazy) | — | ~1,34 MB bruto / ~371 KB gz |

Evidências: `docs/evidencias/fase2/` (`lighthouse-*.json`, `matriz-17-resolucoes.md`, capturas em 5 resoluções × 3 pontos).

## Testes executados

- Lint/typecheck: OK · Unitários: 13/13 · Build: OK.
- E2E (mantidos os 54 originais): **54/54**.
- Robustez (novo): **15/15** — falha de WebGL, contexto perdido (com e sem recuperação), carregamento lento, 4 níveis de qualidade, sonda, redimensionar/orientação, navegação durante a intro, regresso ao banner, separador inactivo, libertação de recursos, destinos comerciais, teclado.
- Matriz determinística: **17 resoluções, 0 problemas** (9 pontos da sequência cada).

## Causa da lentidão mobile

Os posters de baixa entropia são ignorados pelo LCP; o `<h1>` estático só aparecia após a hidratação (candidato LCP tardio + deslocamento CLS). Correção: o mesmo nó DOM mantém-se em todos os estados, decisão estático/3D antes da hidratação (script inline), GSAP e 3D carregados depois de `load` + idle.

## Sistema de qualidade

ultra / high / medium / low + composição estática. Escolha por capacidades (GPU, núcleos, ligação, movimento reduzido) e estabilidade — não pelo tamanho do ecrã. Só desce (uma vez, registado na sessão), nunca sobe durante a animação. Perda de contexto: 4 s → estática; recuperação → cena recriada.

## Auditoria 3D

Ver `docs/INVENTARIO-3D.md` (722 meshes, ~70 k triângulos, 45 texturas, 18 luzes; custo dominado por ~700 draw calls, não por triângulos) e `docs/MODELOS-3D.md` (tabela por elemento e arquitectura de slots GLB, **sem modelos externos**).

## Auditoria comercial

Verificado: âncoras, CTAs, menu móvel, modal, WhatsApp (link `wa.me`), `mailto`, saltar/rever introdução. **Nada foi simulado como enviado.** O formulário usa `/api/contact`, que reencaminha para `CONTACT_WEBHOOK_URL`; sem esta variável responde 503 e o cliente usa WhatsApp/e-mail. Dependências externas: definir `CONTACT_WEBHOOK_URL` (n8n/Make/etc.), confirmar número de WhatsApp e e-mail. Não existem links de redes sociais no código (só o institucional).

## Limitações e riscos

- Só Chromium testado; Firefox/WebKit indisponíveis aqui → checklist em `docs/COMPATIBILIDADE.md`. Sem declaração de compatibilidade para os restantes.
- O Lighthouse aqui mede o caminho estático (sem GPU); FPS/INP do 3D em dispositivos reais **não medidos**.
- Inventário do nível ultra medido a 640×360.
- ~700 draw calls: recomendada fusão de geometria estática (não feita nesta fase).
- Logótipo: não existe SVG oficial; nada foi alterado. **Peço o SVG vectorial.**
- Mudar o branch por omissão para `main` tem de ser feito manualmente (API bloqueada).

## Publicação (servidor) — só após autorização

```bash
git fetch origin && git checkout main && git pull
npm ci && npm run build
# definir NEXT_PUBLIC_SITE_URL e (opcional) CONTACT_WEBHOOK_URL
pm2 restart viraliza || npm start
```
