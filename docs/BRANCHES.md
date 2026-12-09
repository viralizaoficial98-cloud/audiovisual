# Estratégia de branches

## Auditoria (feita na fase 2)

| Branch | Conteúdo | Observação |
|---|---|---|
| `claude/compassionate-knuth-5sq84f` | 23 commits lineares, do protótipo (`e23d95d`, 2026-11-19) até `9d1cdc1` "Hero: validação final concluída" | Versão original **estável e validada** (README com resultados; 40/40 e2e à data). Era a branch padrão do repositório. |
| `claude/focused-meitner-pxcm22` | `9d1cdc1` + commits da fase 1 e da fase 2 | Trabalho de optimização. Descende directamente da anterior (sem divergência). |
| `main` | criada na fase 2 em `9d1cdc1` (o mesmo commit estável) | Histórico completo preservado; nenhuma branch foi apagada; sem *force push*. |

## Regras

- `main` = produção. Só recebe *merge* (preferencialmente *merge commit* ou *squash* via Pull Request) **depois de aprovação**; nunca *push* directo.
- Trabalho novo em branches `feature/<tema>` ou `claude/<tema>` a partir de `main`; Pull Request para `main`.
- Cada PR: lint + typecheck (`npm run lint`), `npm test`, `npm run test:e2e`, `npm run test:robust`, `node tests/e2e/matrix.mjs` e build de produção a passar.
- As branches `claude/*` antigas ficam como referência histórica (não apagar sem decisão do responsável).

## Pendente (requer permissões de administração no GitHub)

O ambiente automático **não pode alterar definições do repositório**, por isso `main` ainda **não é a branch padrão**. Fazer manualmente:

1. GitHub → *Settings* → *Branches* → *Default branch* → seleccionar `main` → *Update*.
2. (Recomendado) *Settings* → *Branches* → *Add branch protection rule* para `main`: exigir Pull Request e ao menos uma aprovação; bloquear *force push* e eliminação.

O Pull Request #1 já foi redireccionado para `main` (diff e commits correctos).
