"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { HeroPlayer } from "@/animation/heroPlayer";
import { heroState, onHeroProgress } from "@/animation/heroState";
import { detectTier, detectWebGL, isSlowConnection, isTierForced, isWeakDevice, lowerTier, prefersReducedMotion, rememberTierCap, type QualityTier } from "@/lib/quality";
import { SceneBoundary } from "./SceneBoundary";
import { HeroOverlay } from "./HeroOverlay";
import { HeroLoader, HeroPoster } from "./HeroLoader";
import { ImageSequenceFallback, StaticFade, StaticHero } from "./HeroFallback";
import { GoldParticles } from "./GoldParticles";

// o motor 3D (three.js + cena) é um chunk à parte, carregado em segundo plano
const loadScene = () => import("@/scene/HeroScene");
const HeroScene = dynamic(loadScene, { ssr: false, loading: () => null });
// GSAP + timeline + leitor: só carregam quando há animação (não entram no JS inicial)
const loadTimeline = () => Promise.all([import("@/animation/heroTimeline"), import("@/animation/heroPlayer")]);

type Mode = "pending" | "webgl" | "fallback" | "static";

/** A introdução já foi vista neste separador (sessão): ao regressar vai direta ao estado final. */
const SEEN_KEY = "viraliza:intro-seen";
const introSeen = () => {
  try {
    if (new URLSearchParams(window.location.search).get("intro") === "1") return false;
    return window.sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
};
const markIntroSeen = () => {
  try {
    window.sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    /* modo privado / armazenamento bloqueado: a introdução volta a tocar, sem problema */
  }
};

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Banner cinematográfico com a altura de UM ecrã. A montagem 3D (câmara → luzes → estúdio →
 * revelação) é reproduzida no tempo enquanto o banner está visível — o scroll da página é
 * 100% nativo: um gesto normal passa logo para a secção seguinte, a animação nunca retém o
 * utilizador. (Antes: secção de 1120vh/905svh com o palco "sticky" e a animação presa ao
 * scroll — era preciso fazer scroll ~10 ecrãs para sair do banner.)
 */
export function CinematicHero() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const player = useRef<HeroPlayer | null>(null);
  const stallRef = useRef<(() => void) | null>(null);
  const [mode, setMode] = useState<Mode>("pending");
  const [tier, setTier] = useState<QualityTier>("medium");
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);
  // regresso na mesma sessão: o estado final (título e botões) aparece logo; a cena 3D surge por
  // baixo de uma cortina escura assim que o estúdio está preparado na GPU
  const [curtain, setCurtain] = useState(false);
  const [resume, setResume] = useState(false);
  const [tlReady, setTlReady] = useState(false);

  // decide o modo no cliente: WebGL (todos os aparelhos capazes, desktop e mobile); sequência
  // de imagens (sem WebGL); ou composição final estática (movimento reduzido, ou aparelho que
  // não consegue reproduzir a animação adequadamente — pela capacidade real, não pela largura)
  useIsoLayoutEffect(() => {
    setResume(introSeen());
    if (prefersReducedMotion()) return setMode("static");
    if (isSlowConnection() && !isTierForced()) return setMode("static");
    if (!detectWebGL()) return setMode("fallback");
    if (isWeakDevice() && !isTierForced()) return setMode("static");
    const t = detectTier();
    setTier(t);
    // o motor 3D (JS pesado) só arranca depois de o primeiro ecrã (poster, textos, menu) estar
    // pintado e a página carregada: não compete com o LCP nem com a interacção inicial,
    // sobretudo em telemóveis modestos. O poster e os botões já funcionam entretanto.
    let cancelled = false;
    const go = () => {
      if (cancelled) return;
      loadScene();
      loadTimeline();
      setMode("webgl");
    };
    const idle = () => {
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) ric(go, { timeout: 1200 });
      else window.setTimeout(go, 150);
    };
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", idle);
    };
  }, []);

  // salvaguarda: se o script inicial marcou "static" mas o cliente decidiu outra coisa, a marca sai
  // (senão a composição 3D ficaria escondida por CSS e o banner vazio)
  useIsoLayoutEffect(() => {
    if (mode !== "pending" && mode !== "static") document.documentElement.removeAttribute("data-hero");
  }, [mode]);

  // timeline (textos + progresso da cena) conduzida pelo leitor no tempo. GSAP é carregado
  // à parte (import dinâmico) — fora do JavaScript inicial da página.
  useEffect(() => {
    if (mode !== "webgl" && mode !== "fallback") return;
    const stg = stage.current;
    if (!stg) return;
    let cancelled = false;
    let teardown = () => {};
    const w = window as unknown as { __viralizaPlayer?: HeroPlayer };
    loadTimeline().then(([{ buildHeroTimeline }, { createHeroPlayer }]) => {
      if (cancelled) return;
      const tl = buildHeroTimeline(stg);
      const pl = createHeroPlayer(tl, { gated: mode === "webgl", onStall: () => stallRef.current?.() });
      player.current = pl;
      const seen = introSeen();
      if (seen) {
        pl.skip();
        if (mode === "webgl") setCurtain(true);
      } else if (mode === "fallback") {
        // sem WebGL não há nada a preparar: a sequência de imagens começa já
        pl.start();
      }
      const offProgress = onHeroProgress((p) => p >= 0.999 && markIntroSeen());
      w.__viralizaPlayer = pl;
      setTlReady(true);
      teardown = () => {
        offProgress();
        pl.destroy();
        tl.kill();
        player.current = null;
        if (w.__viralizaPlayer === pl) delete w.__viralizaPlayer;
        setTlReady(false);
      };
    });
    return () => {
      cancelled = true;
      teardown();
    };
  }, [mode]);

  // a cena 3D não chegou a desenhar o 1.º frame em 8 s (rede/aparelho lentos): em vez de deixar o
  // visitante à espera, passa já à composição final (transição suave, botões a funcionar)
  useEffect(() => {
    if (mode !== "webgl" || ready) return;
    const t = window.setTimeout(() => stallRef.current?.(), 8000);
    return () => window.clearTimeout(t);
  }, [mode, ready]);

  // a cena 3D desenhou o 1.º frame real → a sequência começa
  useEffect(() => {
    if (ready && tlReady) player.current?.start();
  }, [ready, tlReady, mode]);

  // cortina de regresso: sobe quando o estúdio está preparado (ou ao fim de 20 s, em último caso)
  useEffect(() => {
    if (!curtain || !ready) return;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      if (heroState.prepared >= 2 || performance.now() - t0 > 20000) {
        window.clearInterval(id);
        requestAnimationFrame(() => requestAnimationFrame(() => setCurtain(false)));
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [curtain, ready]);

  // visibilidade: o render WebGL pára fora do ecrã; a sequência pausa com < 35% visível
  useEffect(() => {
    const sec = section.current;
    if (!sec) return;
    const io = new IntersectionObserver(
      ([e]) => {
        heroState.visible = e.isIntersecting;
        setActive(e.isIntersecting);
        player.current?.setVisible(e.intersectionRatio >= 0.35);
      },
      { threshold: [0, 0.35] },
    );
    io.observe(sec);
    return () => io.disconnect();
  }, [mode]);

  const skip = useCallback(() => {
    // no fim da sequência o botão passa a "Rever introdução"
    if (player.current?.finished) {
      player.current.restart();
      return;
    }
    player.current?.skip();
    // leva o foco para o título final (acessibilidade) sem mover a página
    requestAnimationFrame(() => document.getElementById("hero-title")?.focus({ preventScroll: true }));
  }, []);

  const onReady = useCallback(() => setReady(true), []);
  // Falha/lentidão do 3D (erro, contexto perdido, aparelho que não aguenta): transição suave para a
  // composição final estática — a imagem aparece por cima da cena (fade) e só depois a cena sai.
  // Nunca há ecrã preto: o último frame (ou a própria imagem) está sempre visível.
  const [fading, setFading] = useState(false);
  const fadingRef = useRef(false);
  const toStatic = useCallback(() => {
    if (fadingRef.current) return;
    fadingRef.current = true;
    setFading(true);
    player.current?.skip(); // textos no estado final
    window.setTimeout(() => setMode("static"), 900);
  }, []);
  // salvaguarda de prazo: não se aplica com ?quality forçado (diagnóstico e testes), salvo ?failsafe
  stallRef.current = () => {
    if (isTierForced() && !/[?&]failsafe\b/.test(window.location.search)) return;
    toStatic();
  };
  // nível de qualidade: nunca muda a meio da sequência (recompilar shaders congelava a animação);
  // se mesmo à resolução mínima o ritmo não chega, vai para a composição estática e fica
  // registado para a sessão (as visitas seguintes começam num nível mais baixo)
  const onDowngrade = useCallback(() => {
    if (isTierForced()) return;
    rememberTierCap(lowerTier(tier));
    toStatic();
  }, [tier, toStatic]);
  const onSceneFailure = toStatic;
  const [sceneKey] = useState(0);
  const onContextRestored = toStatic;
  const onUnacceptable = useCallback(() => {
    if (!isTierForced()) toStatic();
  }, [toStatic]);

  return (
    <>
    {/* composição estática no HTML do servidor: só aparece (por CSS) se o script inicial decidir "static" */}
    {/* (mesma posição e mesmo nó DOM em "pending" e "static": sem substituição → o LCP não recomeça) */}
    {(mode === "pending" || mode === "static") && <StaticHero ssr={mode === "pending"} />}
    {mode !== "static" && (
    <section ref={section} id="inicio" data-hero-dynamic="" aria-label="Introdução cinematográfica: montagem do universo audiovisual Viraliza" className="relative h-[100svh] min-h-[min(560px,100svh)]">
      <div ref={stage} className="relative h-full w-full overflow-hidden bg-ink" data-scene-ready={ready ? "" : undefined}>
        {/* a cena é decorativa: não captura toques nem cliques (o gesto vai sempre para a página) */}
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {mode === "webgl" && (
            <SceneBoundary onError={onSceneFailure}>
              <HeroScene key={sceneKey} tier={tier} active={active && !fading} onReady={onReady} onUnacceptable={onUnacceptable} onDowngrade={onDowngrade} onContextFailed={onSceneFailure} onContextRestored={onContextRestored} />
            </SceneBoundary>
          )}
          {mode === "fallback" && <ImageSequenceFallback />}
        </div>
        {/* 1.º ecrã imediato (render da própria cena em p = 0), POR CIMA do canvas enquanto
            este prepara os shaders — desvanece quando o primeiro frame 3D real foi desenhado */}
        {mode !== "fallback" && <HeroPoster hidden={ready} />}
        {fading && <StaticFade />}
        {/* partículas douradas em primeiro plano durante a montagem magnética */}
        {mode === "webgl" && <GoldParticles tier={tier} />}
        {mode === "webgl" && <div aria-hidden className={`pointer-events-none absolute inset-0 z-[5] bg-ink transition-opacity duration-1000 ${curtain ? "opacity-100" : "opacity-0"}`} />}
        <HeroOverlay onSkip={skip} pending={resume && !tlReady} />
        {mode !== "fallback" && <HeroLoader done={ready} />}
        <p className="sr-only">
          Animação de introdução: uma câmara profissional Viraliza é montada peça a peça, seguida do sistema de iluminação e da construção da sala
          de podcast. Pode continuar a navegar a qualquer momento ou saltar a introdução.
        </p>
      </div>
    </section>
    )}
    </>
  );
}
