# Fase 7 — Plataforma comercial multipágina

Transformação do site de página única numa plataforma multipágina orientada para vendas e reservas.
A animação 3D do hero **não foi alterada** (mesmo motor, mesmas protecções, mesmas durações); passou a existir
**só na página inicial**. As páginas internas usam um banner leve com imagem.

## Rotas

| Rota | Conteúdo |
| --- | --- |
| `/` | Hero 3D (inalterado) → serviços com "a partir de" → pacotes principais → diferenciais → estúdio/portfólio → CTA final. **Sem formulários.** |
| `/sobre` | Quem somos, diferenciais, processo, galeria do estúdio |
| `/estudio` | Estúdio + gravação de vídeo: gravação bruta por hora e pacotes com edição (100.000–400.000 Kz) |
| `/podcast` | Sala de podcast: mesmos preços (a partir de 40.000 Kz/hora) |
| `/fotografia` | Sessões fotográficas: Mínimo 10 × 2.500 = 25.000 Kz · Médio 20 × 2.500 = 50.000 Kz · Máximo 30 × 2.500 = 75.000 Kz (edição incluída) |
| `/cobertura` | Cobertura de eventos corporativos (sob proposta) |
| `/producao-video`, `/transmissao-ao-vivo`, `/pos-producao` | Restantes serviços existentes (sob orçamento) |
| `/portfolio` | Portfólio (estado honesto enquanto não houver projectos) |
| `/contactos` | Contactos, formulário e localização |

Cabeçalho, menu móvel, rodapé, botões do hero e todas as ligações internas apontam para rotas (nenhuma âncora da mesma página).

## Fluxo de reserva

1. Na inicial, "Reservar <pacote>" → `/estudio?pacote=<id>#reserva`; "Reservar sessão" → `/fotografia?pacote=<id>#reserva`.
2. Nas páginas de serviço o formulário **só aparece** depois de escolher um pacote (botão ou `?pacote=` no endereço; recarregar mantém a escolha; valor inválido é ignorado).
3. Campos: serviço, pacote (Select), preço (resumo), nome completo, telefone, e-mail (opcional), data, hora, observações.
4. "Enviar pedido pelo WhatsApp" abre `wa.me/244973581978` com a mensagem formatada. A reserva **nunca** é apresentada como confirmada: o texto indica que depende da confirmação da equipa Viraliza.

Código: `src/content/offers.ts` (ofertas por serviço), `src/content/photography.ts`, `src/lib/reservation.ts` (validação + mensagem), `src/components/pages/ServiceBooking.tsx`.

## Componentes partilhados

- `PackageCard` — **um único componente** para pacotes de vídeo e de fotografia (mesmo design, tipografia, espaçamento, preço e botões; o teste e2e compara os estilos calculados).
- `Select` (`src/components/ui/Select.tsx`) — combobox/listbox acessível usado em todos os formulários: fundo branco, texto escuro, bordas cinzentas claras, cantos arredondados, destaque `#FCBE09`, altura mínima 44 px (campo e opções), estados de foco/selecção/erro, igual em tema claro e escuro, teclado (↑ ↓ Home End PgUp PgDn Enter Espaço Esc, pesquisa por letra), toque e leitores de ecrã (`role=combobox`/`listbox`, `aria-activedescendant`, `aria-invalid`).
- `PageHero`, `FaqList`, `CtaBand`, `ServicePageView` (hero, benefícios, pacotes, incluído, galeria, FAQ, outros serviços, CTA).

## SEO

Título, descrição, canónico, Open Graph e Twitter por página (`src/lib/seo.ts`); JSON-LD `Service` com ofertas reais + `BreadcrumbList` nas páginas de serviço; oferta de fotografia no JSON-LD da organização; `sitemap.xml` com todas as rotas; URL base por defeito `https://viralizastudio.com` (sobrepõe-se com `NEXT_PUBLIC_SITE_URL`).

## Conteúdo — nada inventado

Preços, textos e FAQs vêm do que já existia no site e dos valores indicados pela Viraliza. Sem clientes, depoimentos nem projectos fictícios; imagens do estúdio identificadas como "visualização conceptual". Duração dos vídeos, revisões, prazos e outras condições continuam "a confirmar pela equipa comercial".

## Testes

`npm run lint` · `npm test` (unitários) · `npm run build` · `node tests/e2e/pages.e2e.mjs` (rotas, SEO, navegação, formulários, pacote pré-seleccionado, WhatsApp sem envio real, Select, larguras) · `node tests/e2e/hero.e2e.mjs` · `node tests/e2e/robustness.e2e.mjs` · `node tests/e2e/matrix.mjs` (17 resoluções) · `node tests/e2e/evidence7.mjs` (capturas em `docs/evidencias/fase7/`).

## Auditoria final

- **Acessibilidade (Lighthouse)**: `/fotografia` estava em 94 por (1) ordem de títulos inválida (h2 → h4 nos cartões de pacote) e (2) `<li>` dentro de `<ul role="note">`. Corrigido com o nível do título do `PackageCard` configurável e `role="note"` num contentor. Resultado: acessibilidade 100 em `/`, `/fotografia`, `/estudio`, `/podcast`, `/cobertura` e `/contactos` (mobile e desktop, lab).
- **npm audit**: 1 crítica (`cross-spawn` 7.0.0–7.1.0, dependência transitiva de `cross-env` via `@react-three/drei`). Corrigida com `npm audit fix` (sem `--force`): só o `package-lock.json` mudou (`cross-spawn` 7.1.2). Resultado: 0 vulnerabilidades.
- **Funcionalidade**: novo teste e2e percorre todas as páginas — links internos respondem 200, WhatsApp/externos com `rel=noopener`, número `244973581978` e e-mail correctos.
- **Preços da fotografia** (testes unitários e e2e): Mínimo 10 → 25.000 Kz · Médio 20 → 50.000 Kz · Máximo 30 → 75.000 Kz; "edição incluída" visível em cada cartão e nos avisos da página.

## Carrossel de serviços (página inicial)

Os sete serviços estão numa única linha, num carrossel infinito e automático (`src/components/sections/ServicesCarousel.tsx`, sem dependências).

- **Cartões visíveis** (por largura): <640 px → 1 · ≥640 → 2 · ≥1024 → 3 · ≥1280 → 4. Mesma altura, botões alinhados, sem barra de scroll.
- **Movimento**: ~36 px/s, da direita para a esquerda, em loop sem saltos (carril periódico com cópia inerte dos cartões). Arranca e pára com rampa suave.
- **Controlos** no canto superior direito, acima dos cartões: pausar/retomar, anterior e seguinte (círculos de 48 px, `#FCBE09`). As setas avançam/recuam um cartão; depois retoma-se sozinho, salvo se o utilizador pausou.
- **Pausas automáticas**: rato sobre os cartões, foco por teclado, secção fora do ecrã, separador escondido. Movimento reduzido → sem animação (as setas continuam). Sem `requestAnimationFrame` em repouso.
- **Interacção**: deslizar (toque/rato) sem seguir a ligação por engano; ←/→ com o foco no carrossel; Tab mantém o cartão focado visível.
- **Hero 3D**: não foi tocado; o carrossel só corre quando visível.
- Testes: `tests/e2e/carousel.e2e.mjs` (16) e `tests/e2e/carousel-matrix.mjs` (17 resoluções); capturas em `docs/evidencias/carrossel/`.

## Galeria Accordion em `/portfolio`

Componente reutilizável `src/components/ui/AccordionGallery.tsx` (GSAP já existente, sem novas dependências), dados em `src/content/portfolioGallery.ts`.

- Linha horizontal (≥768 px), coluna abaixo; painel activo por defeito = índice 2, `expandRatio` 0.52, `gap` 10, `radius` 16, `height` 460.
- Hover (rato) expande; toque/teclado: foco, setas, Home/End; clicar no painel já activo abre a lightbox (Esc, ←/→, foco preso e restituído).
- Inactivos em escala de cinzentos; activo a cor, gradiente `#0b0b0c`, barra `#FCBE09`, parallax 0.5 e inclinação 3D até 8° (só rato, só painel activo).
- `prefers-reduced-motion`: sem animações nem efeitos; carregamento diferido das imagens.
- **Imagens:** o projecto não tem fotografias de trabalhos reais. As 7 categorias usam renders conceptuais existentes no repositório, assinaladas como «Visualização conceptual» e a página indica que não são projectos realizados. Substituir por fotos reais em `portfolioGallery.ts` quando disponíveis.
- Testes: `node tests/e2e/gallery.e2e.mjs [url] [dir-capturas]` (27 testes, incl. 17 resoluções). Capturas em `docs/evidencias/galeria/`.
