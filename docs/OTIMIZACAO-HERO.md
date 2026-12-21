# Optimização do hero 3D e da experiência responsiva

Branch `claude/focused-meitner-pxcm22` · base `9d1cdc1`. Evidências visuais em `docs/evidencias/`.

## O que mudou

| Área | Antes | Depois |
|---|---|---|
| Layout | só breakpoints de largura; `min-h-[560px]` | três composições (vertical, compacta ≤ 520 px de altura, normal) decididas por largura **e** altura/proporção; `min-h-[min(560px,100svh)]` |
| Zonas de segurança do texto | textos sobre o cenário, sem controlo | cada título tem zona própria; a câmara desloca o cenário (view offset) para o lado oposto; escurecimento local discreto |
| Telemóvel na horizontal | CTAs cortados, título fora do ecrã | cabeçalho compacto, coluna de texto à esquerda, CTAs inteiros |
| Ultrawide / 4K | interface minúscula | `rem` escala com a largura (≥ 1920 px, máx. 28 px) + tipografia `clamp()` com limites de largura |
| Navegação lateral | sobrepunha-se à câmara 3D | só com largura ≥ 1280 e altura ≥ 700 |
| Safe areas | ignoradas | `env(safe-area-inset-*)` no cabeçalho e no hero |
| Regresso à home | a introdução (~18 s) tocava sempre | **Actualização posterior (fase 6):** a introdução volta a tocar desde o início em cada carregamento/F5 (sem `sessionStorage`); uma só vez; botões **Saltar/Rever introdução** |
| Arranque do 3D | competia com o 1.º ecrã | só depois de `load` + idle (menos TBT/LCP em aparelhos modestos) |
| Ligação lenta / "poupar dados" | carregava o 3D | composição estática (todos os botões) |
| Testes | capturas sem congelar a animação | `tests/e2e/matrix.mjs`: sequência **pausada e posicionada**, 17 resoluções × 9 pontos, verificações automáticas |

## Problemas, causa e solução

| Problema | Causa técnica | Solução | Ficheiros | Teste | Estado |
|---|---|---|---|---|---|
| Hero maior que o ecrã e CTAs/títulos cortados em 844×390 | `min-h-[560px]`; posições/tamanhos em `md:` (largura) | `min()` com `100svh`; variante `squat` (altura ≤ 520 px, horizontal); layout compacto | `CinematicHero.tsx`, `HeroOverlay.tsx`, `globals.css` | matriz 667×375, 844×390, 932×430 ✔; e2e `[compacto]` ✔ | corrigido |
| Título final sobre cadeiras/logótipo em telemóvel vertical | cenário centrado, texto em cima | deslocamento do cenário (+16 %, mais em ecrãs baixos), escurecimento 58 %, CTAs ≥ 44 px | `CameraRig.tsx` (`VIEW_SHIFT`), `HeroOverlay.tsx` | matriz 320×568…430×932 ✔ | corrigido |
| Botão "Saltar" sobreposto ao texto auxiliar (320×568) | zona livre abaixo do cabeçalho fixa | `--ht` por layout | `globals.css` | matriz ✔ (falhava antes) | corrigido |
| Título "A luz certa…" sobreposto à navegação lateral (1024×768, 1366×600) | navegação sempre visível ≥ `lg` | navegação só com espaço; título afastado (`--nav-gap`) | `HeroOverlay.tsx`, `globals.css` | matriz ✔ (falhava antes) | corrigido |
| "Cortes" nos títulos durante transições | **não é bug**: capturas feitas a meio da transição (máscara de revelação) | teste determinístico (pausa + seek) mede só estados assentes | `matrix.mjs` | matriz ✔ | confirmado como artefacto |
| Selo "Deslize" sobre o título de abertura (1024×768) | centrado abaixo de 1100 px | à direita a partir de 900 px | `HeroOverlay.tsx` | visual ✔ | corrigido |
| Interface minúscula em 2560/3840 | `rem` fixo | `html{font-size}` fluido ≥ 1920 px | `globals.css` | visual 2560×1440, 3840×2160 ✔ | corrigido |
| Introdução repetida a cada visita | sem memória | `sessionStorage` + cortina até o estúdio estar na GPU + "Rever introdução" | `CinematicHero.tsx`, `heroPlayer.ts`, `HeroOverlay.tsx` | e2e `[sessão]` ✔ | corrigido |
| Logótipo do cabeçalho pedido a 1920 px | `<Image>` sem `sizes` | `sizes="140px"` | `Header.tsx` | build ✔ | corrigido |

## Testes executados (build de produção, Chromium)

- `npm run lint` (`tsc --noEmit`): ✔
- `npm test` (unitários): 10/10 ✔
- `npm run build`: ✔
- `npm run test:e2e`: **54/54** ✔ (48 existentes + 6 novos: sessão/replay, ligação lenta, 4 viewports compactos com rotação)
- `node tests/e2e/matrix.mjs`: **17/17 resoluções** (320×568 … 3840×2160) × 9 pontos (0, 20, 36, 40, 52.6, 60, 66.5, 80, 100 %) — sem scroll horizontal, sem palavras cortadas/fora do ecrã, sem sobreposição ao cabeçalho/"Saltar"/navegação, CTAs inteiros, sem tapar e com altura ≥ 40 px, sem erros JS.

Os pontos pedidos (0/20/40/60/80/100 %) estão na matriz; acrescentaram-se 36 %, 52.6 % e 66.5 % porque é onde os títulos estão assentes (nos pedidos, quase nenhum texto está visível).

## Métricas (Lighthouse 13, **laboratório**, localhost, build de produção)

| | Desempenho | Acessib. | Boas práticas | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| Móvel (4× CPU, rede simulada) | 76 | 100 | 100 | 100 | 0,9 s | **3,4 s** | 590 ms | 0,068 |
| Desktop | 100 | 100 | 100 | 100 | 0,2 s | 0,8 s | 30 ms | 0,001 |

Limitações (não inventadas): este ambiente não tem GPU, por isso o Lighthouse correu o caminho **estático** (renderização por software → composição final); o LCP móvel (3,4 s) fica acima do objectivo de 2,5 s neste teste sintético. **FPS, INP e desempenho 3D real não foram medidos** — exigem aparelhos físicos. Com 3D forçado em software o TBT é irrealista (dezenas de segundos) e não deve ser lido como métrica real. A deferência do arranque do 3D (após `load`+idle) deve ajudar em aparelhos reais, mas não foi medida.

## Limitações e decisões pendentes

- **Firefox e WebKit**: não instaláveis neste ambiente (download bloqueado); só Chromium foi testado. Recomenda-se uma passagem manual em Safari/iOS e Firefox.
- **Logótipo**: não existe versão vectorial no projecto (só PNG/WebP em `public/brand/`, ~1160 px). Não foi reconstruído nem substituído — peça-se o SVG oficial.
- **Modelos 3D (GLB)**: não foram introduzidos modelos externos (licença/peso/qualidade por validar). A qualidade de materiais, sombras de contacto e geometria **não foi alterada**: sem GPU real não é possível avaliar o ganho visual nem o custo, e arriscaria a fluidez aprovada. Próximo passo recomendado: GLB feito à medida (Blender) mantendo `MagneticPart`.
- O LCP móvel pode melhorar renderizando o título estático no HTML do servidor (hoje a composição estática é decidida no cliente).
- A "fluidez a 60 FPS" continua a depender da qualidade adaptativa já existente; não foi alterada.

## Publicar (após aprovação)

```bash
cd /caminho/do/projecto
git fetch origin && git checkout main && git pull
git merge --no-ff claude/focused-meitner-pxcm22   # ou merge do PR no GitHub
npm ci
npm run build
npm start            # ou: pm2 restart viraliza  /  systemctl restart <serviço>
```
