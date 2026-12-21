"use client";

import { useEffect, useRef } from "react";
import { CHAPTERS, PHASES } from "@/animation/phases";
import { onHeroProgress } from "@/animation/heroState";
import { site } from "@/config/site";
import { formatKz } from "@/lib/format";
import { openQuote } from "@/components/forms/quoteBus";

/** Divide o texto em palavras mascaradas para a animação de entrada/saída. */
function Words({ text }: { text: string }) {
  const parts = text.split(" ");
  return (
    <>
      {parts.map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
          <span data-word className="inline-block will-change-transform">
            {w}
            {i < parts.length - 1 ? " " : ""}
          </span>
        </span>
      ))}
    </>
  );
}

function Eyebrow({ n, label }: { n: string; label: string }) {
  return (
    <p data-fade className="hero-eyebrow mb-4 flex items-center gap-3 text-[11px] font-semibold tracking-[0.32em] text-brand uppercase">
      <span className="h-px w-8 bg-brand" aria-hidden />
      {n} — {label}
    </p>
  );
}

export function HeroOverlay({ onSkip, pending = false }: { onSkip: () => void; pending?: boolean }) {
  const barRef = useRef<HTMLDivElement>(null);
  const mobileBar = useRef<HTMLDivElement>(null);
  const chapterRefs = useRef<Array<HTMLLIElement | null>>([]);
  const skipRef = useRef<HTMLButtonElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);

  // indicador de capítulos e botão "saltar" — actualizados sem re-render
  useEffect(() => {
    const keys = CHAPTERS.map((c) => PHASES[c.key]);
    return onHeroProgress((p) => {
      if (barRef.current) barRef.current.style.transform = `scaleY(${p})`;
      if (mobileBar.current) mobileBar.current.style.transform = `scaleX(${p})`;
      keys.forEach((k, i) => {
        const el = chapterRefs.current[i];
        if (!el) return;
        const on = p >= k.start - 0.001 && (p < k.end || (i === keys.length - 1 && p >= k.start));
        el.dataset.active = on ? "true" : "false";
        el.dataset.done = p >= k.end ? "true" : "false";
      });
      const hint = hintRef.current;
      if (hint) hint.dataset.show = p > 0.995 ? "true" : "false";
      const sk = skipRef.current;
      if (sk) {
        const end = p > 0.995;
        const label = end ? "Rever introdução" : "Saltar introdução";
        const l = sk.querySelector("[data-skip-label]");
        if (l && l.textContent !== label) l.textContent = label;
        const ic = sk.querySelector<SVGElement>("[data-skip-icon]");
        if (ic) ic.style.transform = end ? "rotate(-90deg)" : "";
        sk.dataset.replay = end ? "true" : "false";
      }
    });
  }, []);

  return (
    <div data-pending={pending ? "true" : undefined} className="hero-ov pointer-events-none absolute inset-0 z-10 text-white">
      {/* gradientes para legibilidade sem tapar a cena */}
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-ink/80 to-transparent md:h-40" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink/85 to-transparent md:h-56" aria-hidden />
      <div data-reveal-shade className="invisible absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-ink/94 via-ink/62 to-transparent min-[1100px]:h-[46%] squat:inset-y-0 squat:right-auto squat:h-full squat:w-[62%] squat:bg-gradient-to-r squat:from-ink/90 squat:via-ink/60" aria-hidden />

      <h1 className="sr-only">VIRALIZA Audiovisual &amp; Podcast — estúdio de podcast e produção audiovisual em Luanda, Angola</h1>

      {/* FASE 1 */}
      <div data-phase="intro" className="hero-ph hero-ph-intro">
        <p data-fade className="mb-3 text-[11px] font-semibold tracking-[0.32em] text-white/70 uppercase squat:mb-1.5 squat:text-[10px]">
          Viraliza · Audiovisual &amp; Podcast
        </p>
        <p className="hero-intro-title font-display leading-[1.08] font-semibold tracking-tight">
          <Words text="CADA GRANDE PRODUÇÃO" /> <br />
          <span className="text-brand">
            <Words text="COMEÇA COM UMA VISÃO." />
          </span>
        </p>
      </div>

      {/* convite a explorar: só depois de a sequência automática terminar (durante a animação
          "deslize" confundia — não é preciso fazer nada para a ver). Escondido em ecrãs pequenos,
          onde os botões ocupam o fundo. */}
      <div ref={hintRef} data-scroll-hint aria-hidden className="pointer-events-none absolute right-14 bottom-10 hidden flex-col items-center gap-2 opacity-0 transition-opacity duration-700 data-[show=true]:opacity-100 min-[900px]:flex squat:hidden">
        <ScrollBadge />
      </div>

      {/* FASE 2 */}
      <div data-phase="camera" className="hero-ph hero-ph-camera hero-scrim invisible">
        <Eyebrow n="01" label="Câmara" />
        <h2 className="hero-h2 font-display leading-[1.02] font-bold tracking-tight">
          <Words text="TECNOLOGIA QUE" /> <span className="text-brand"><Words text="TRANSFORMA IDEIAS" /></span> <Words text="EM IMAGENS." />
        </h2>
        <p data-fade className="mt-5 max-w-sm text-sm leading-relaxed text-white/80 squat:mt-2 squat:text-xs md:text-base">
          Equipamento profissional de captação em 4K, montado e operado pela nossa equipa.
        </p>
      </div>

      {/* FASE 3 */}
      <div data-phase="lights" className="hero-ph hero-ph-lights hero-scrim invisible">
        <Eyebrow n="02" label="Iluminação" />
        <h2 className="hero-h2 ml-auto font-display leading-[1.02] font-bold tracking-tight">
          <Words text="A LUZ CERTA" /> <span className="text-brand"><Words text="TRANSFORMA" /></span> <Words text="CADA HISTÓRIA." />
        </h2>
      </div>

      {/* FASE 4 */}
      <div data-phase="studio" className="hero-ph hero-ph-studio hero-scrim invisible">
        <Eyebrow n="03" label="Estúdio" />
        <h2 className="hero-h2 font-display leading-[1.02] font-bold tracking-tight">
          <Words text="UM ESPAÇO PREPARADO PARA" /> <span className="text-brand"><Words text="DAR VOZ ÀS SUAS IDEIAS." /></span>
        </h2>
      </div>

      {/* FASE 5 — revelação */}
      <div data-phase="reveal" className="hero-ph hero-ph-reveal invisible">
        <p data-fade className="mb-3 text-[11px] font-semibold tracking-[0.36em] text-brand uppercase squat:mb-1 squat:text-[10px]">
          Luanda · Angola
        </p>
        <h2 id="hero-title" tabIndex={-1} className="hero-reveal-title font-display leading-[0.98] font-extrabold tracking-tight outline-none">
          <Words text="VIRALIZA" />
          <br className="min-[640px]:max-[1099px]:hidden" /> <span className="text-brand">
            <Words text="AUDIOVISUAL & PODCAST" />
          </span>
        </h2>
        <p data-fade className="mt-3 max-w-xl text-[0.95rem] text-white/85 short:mt-2 short:text-sm squat:mt-1.5 squat:text-xs md:text-lg">
          Transformamos momentos em experiências memoráveis.
        </p>
        <div className="pointer-events-auto mt-5 flex w-full max-w-md flex-col gap-3 sm:max-w-none sm:flex-row sm:flex-wrap sm:justify-center squat:mt-2.5 squat:max-w-none squat:justify-start squat:gap-2">
          <a data-reveal-cta href="#reserva" className="btn-primary invisible min-h-12 short:min-h-11 short:py-2.5 short:text-[12px] squat:min-h-10 squat:px-4 squat:py-2 squat:text-[11px]">
            Reservar sala de podcast
          </a>
          <button data-reveal-cta type="button" onClick={() => openQuote("evento")} className="btn-ghost invisible min-h-12 short:min-h-11 short:py-2.5 short:text-[12px] squat:min-h-10 squat:px-4 squat:py-2 squat:text-[11px]">
            Solicitar cobertura de evento
          </button>
        </div>
        <p data-reveal-cta className="invisible mt-3 text-xs tracking-wide text-white/70 squat:mt-1.5 squat:text-[10px]">
          Sala de podcast a partir de <strong className="text-white">{formatKz(site.podcast.hourlyRate)}</strong> / hora
        </p>
      </div>

      {/* capítulos (só com espaço: largura ≥ 1280 e altura ≥ 700) */}
      <nav aria-label="Progresso da introdução" className="hero-nav absolute top-1/2 right-6 hidden -translate-y-1/2 items-stretch gap-4 [text-shadow:0_1px_12px_rgb(0_0_0/0.7)]">
        <ol className="flex flex-col justify-between gap-5 text-right text-[10px] font-semibold tracking-[0.28em] uppercase">
          {CHAPTERS.map((c, i) => (
            <li
              key={c.key}
              ref={(el) => {
                chapterRefs.current[i] = el;
              }}
              data-active={i === 0 ? "true" : "false"}
              className="text-white/45 transition-colors duration-500 data-[active=true]:text-brand data-[done=true]:text-white/75"
            >
              {c.label}
            </li>
          ))}
        </ol>
        <div className="relative w-px bg-white/15">
          <div ref={barRef} className="absolute inset-0 origin-top scale-y-0 bg-brand" />
        </div>
      </nav>
      <div className="absolute inset-x-0 top-0 h-[2px] bg-white/10" aria-hidden>
        <div ref={mobileBar} className="h-full origin-left scale-x-0 bg-brand" />
      </div>

      {/* saltar introdução (no fim passa a "Rever introdução": a animação pode voltar a ser vista) */}
      <button
        ref={skipRef}
        type="button"
        onClick={onSkip}
        className="hero-skip pointer-events-auto absolute flex items-center gap-2 rounded-full border border-white/20 bg-ink/55 px-4 py-2 text-[11px] font-semibold tracking-[0.22em] text-white/85 uppercase backdrop-blur-md transition-[opacity,color,border-color] duration-300 hover:border-brand hover:text-brand"
      >
        <span data-skip-label>Saltar introdução</span>
        <svg data-skip-icon width="12" height="12" viewBox="0 0 12 12" aria-hidden>
          <path d="M6 1v9M2 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" />
        </svg>
      </button>
    </div>
  );
}

/** Selo circular rotativo "EXPLORE O SITE" (só no fim da sequência). */
function ScrollBadge() {
  return (
    <div className="relative h-24 w-24 md:h-28 md:w-28">
      <svg viewBox="0 0 120 120" className="animate-spin-slow absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <path id="circlePath" d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0" />
        </defs>
        <text fill="currentColor" className="text-white/80" style={{ fontSize: 10.5, letterSpacing: "0.32em", fontWeight: 600 }}>
          <textPath href="#circlePath">EXPLORE O SITE • EXPLORE O SITE • EXPLORE O SITE •</textPath>
        </text>
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="flex h-11 w-7 justify-center rounded-full border border-brand/80 pt-2">
          <span className="animate-scroll-dot h-2 w-1 rounded-full bg-brand" />
        </span>
      </div>
    </div>
  );
}
