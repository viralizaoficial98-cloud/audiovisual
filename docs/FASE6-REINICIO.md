# Fase 6 — a introdução recomeça em cada carregamento

- Removida a memória de sessão (`viraliza:intro-seen`), a cortina de regresso e o parâmetro `?intro=1` (agora sem efeito).
- Cada entrada no site ou F5 toca a introdução (~18 s) desde o início, **uma só vez** (sem loop), em WebGL e no fallback de imagens. Movimento reduzido continua a mostrar a composição estática.
- «Saltar introdução» / «Rever introdução», prazo e protecções (fases 4–5) inalterados. Navegação interna dentro do mesmo carregamento não reinicia a sequência (como antes).
- Testes: `[actualizar]` ×3 (WebGL, fallback, movimento reduzido) e o passo do hero e2e reescrito.
