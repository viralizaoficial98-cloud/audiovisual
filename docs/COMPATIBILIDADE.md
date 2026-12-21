# Compatibilidade entre navegadores

## O que foi efectivamente testado

| Ambiente | Estado | Como |
|---|---|---|
| Chromium (headless, Linux), desktop | ✔ testado | Suites `test:e2e`, `test:robust`, `test:matrix` (17 resoluções) e Lighthouse na build de produção |
| Chromium com emulação de Pixel 7 / iPhone 13 (user-agent, ecrã táctil, viewport) | ✔ testado **como emulação** | Não é Android real nem Safari: valida layout e gestos, **não** o motor WebKit nem a GPU móvel |
| Firefox | ✘ **não testado** | O ambiente automático não consegue descarregar o Firefox do Playwright (CDN bloqueada; `apt` não tem pacote). Tentado de novo na fase 2 |
| WebKit / Safari macOS | ✘ **não testado** | Idem (build WebKit do Playwright indisponível) |
| Safari iPhone | ✘ **não testado** (só emulação de user-agent em Chromium) | Requer aparelho real |
| Chrome Android | ✘ **não testado** em aparelho real | Idem |
| Microsoft Edge | ✘ **não testado** em separado (usa o mesmo motor Chromium, mas não se declara compatibilidade sem teste) | |

**Não se declara compatibilidade total com navegadores que não foram testados.** O código usa apenas APIs com suporte amplo (WebGL 1/2, `IntersectionObserver`, `sessionStorage`, CSS `svh`, `env(safe-area-inset-*)`, `text-wrap`), com degradação segura quando ausentes (composição estática; `navigator.connection` só existe em Chromium e é opcional).

## Checklist de validação manual (aparelhos reais)

Repetir em **Safari iPhone**, **Safari macOS**, **Chrome Android**, **Firefox** (desktop) e **Edge** (desktop). Abrir a build de produção (ou o URL de pré-visualização).

### Carregamento e hero
- [ ] A página mostra o título e os botões logo (sem ecrã preto); o 3D surge depois sem saltos de layout.
- [ ] A animação começa sozinha e percorre: câmara → luz → estúdio → revelação (~18 s) e termina sem loop.
- [ ] Os títulos ("Tecnologia que…", "A luz certa…", "Um espaço preparado…", "Viraliza Audiovisual & Podcast") estão inteiros e legíveis, sem colidir com o cenário.
- [ ] **Saltar introdução** vai ao estado final; depois o botão passa a **Rever introdução** e repete a animação.
- [ ] Recarregar a página (F5) recomeça a introdução desde o início (≈ 18 s), uma só vez; «Saltar»/«Rever introdução» funcionam.
- [ ] Rodar o aparelho (vertical ↔ horizontal) a meio da animação não a reinicia nem parte o layout.
- [ ] Em horizontal (altura ≤ 520 px): os dois botões do estado final estão inteiros e clicáveis.
- [ ] Ecrãs com *notch*/barra inferior: nada fica sob as zonas seguras.
- [ ] Scroll nativo livre desde o 1.º segundo; sem scroll horizontal.
- [ ] Sem WebGL / modo de poupança de bateria/dados / movimento reduzido: aparece a composição estática com todos os botões.

### Desempenho percebido
- [ ] Fluidez aceitável (sem congelamentos de vários frames) durante toda a sequência; o aparelho não aquece de forma anormal.
- [ ] Mudar de separador e voltar: a animação continua (ou está no estado final) sem erros.
- [ ] Afastar o banner do ecrã (scroll) e voltar: sem soluços.

### Comercial
- [ ] **Reservar sala de podcast** → leva ao formulário de pré-reserva.
- [ ] **Solicitar cobertura de evento** → abre o modal; o envio abre o WhatsApp com a mensagem preenchida.
- [ ] Botão flutuante de WhatsApp, link de e-mail e link institucional abrem correctamente.
- [ ] Menu principal (desktop) e menu móvel (abre, fecha com Esc/✕, foco preso, links navegam).
- [ ] Rodapé: todos os links respondem.

### Registo
Anotar: aparelho, sistema, navegador+versão, resultado de cada item, capturas dos problemas.
