import type { gsap } from "gsap";
import { HERO_DURATION_S, sceneToTime } from "./phases";
import { heroState } from "./heroState";

/**
 * Leitor da sequência cinematográfica — totalmente automático. A montagem começa sozinha
 * assim que a cena está pronta e avança no TEMPO (≈ 18.5 s), independentemente do scroll da
 * página (que é sempre nativo e livre) e de qualquer interacção:
 *  - o tempo continua a contar mesmo com o banner fora do ecrã (só o desenho 3D é suspenso):
 *    ao regressar, a sequência está na fase correspondente ou no estado final;
 *  - só pausa com o separador do navegador escondido;
 *  - termina no estado final e fica lá — sem loop, sem desmontar; recomeça ao recarregar;
 *  - "Saltar introdução" vai para o estado final sem mover a página;
 *  - se a fase seguinte ainda não estiver preparada na GPU, é a ANIMAÇÃO que espera uns
 *    instantes na fronteira da fase — nunca o scroll do utilizador.
 * Um único ciclo de requestAnimationFrame, parado quando não há nada a animar.
 */
export type HeroPlayer = {
  /** A cena está pronta: a sequência pode começar. */
  start: () => void;
  /** Banner visível ou não (informativo: o tempo continua a contar fora do ecrã). */
  setVisible: (v: boolean) => void;
  /** Pausa explícita (diagnóstico e testes). */
  setPaused: (v: boolean) => void;
  /** A sequência chegou ao fim (estado final, sem loop). */
  readonly finished: boolean;
  skip: () => void;
  /** Volta ao início e reproduz de novo (botão "Rever introdução"). */
  restart: () => void;
  /** Fracção do tempo (0–1) — usado por testes e diagnóstico. */
  seek: (u: number) => void;
  readonly time: number;
  destroy: () => void;
};

/** Fronteiras de fase (cena) que exigem o estágio da GPU preparado. */
const GATES: Array<[number, number]> = [
  [0.3985, 1], // kit de iluminação
  [0.549, 2], // estúdio
];

/** Tempo máximo (s) desde o início até ao estado final, aconteça o que acontecer (pausas incluídas). */
export const HERO_DEADLINE_S = 18.5;
/** Espera acumulada máxima (s) por fases por preparar na GPU antes de desistir do 3D. */
const MAX_GATE_WAIT_S = 3.5;
/** Duração (s) da deslizamento final quando o prazo se esgota com tudo preparado. */
const FINISH_GLIDE_S = 0.6;

export function createHeroPlayer(
  tl: gsap.core.Timeline,
  opts: {
    gated: boolean;
    duration?: number;
    introHold?: number;
    /** A GPU não preparou a tempo uma fase (espera acumulada ou prazo): passar à composição final. */
    onStall?: () => void;
  },
): HeroPlayer {
  const duration = opts.duration ?? HERO_DURATION_S;
  // pausa inicial no título de abertura (legível) antes de a montagem começar
  const introHold = (opts.introHold ?? 1.5) * 1000;
  // relógio da sequência: tempo REAL de reprodução (sem a pausa do separador escondido) — os
  // aparelhos lentos não alongam a sequência: saltam frames em vez de demorar mais
  let elapsed = 0;
  let gateWait = 0;
  let glide: { from: number; start: number } | null = null;
  let stalled = false;
  let holdUntil = 0;
  let started = false;
  let paused = false;
  let raf = 0;
  let last = 0;
  let u = heroState.time;

  const limit = () => {
    if (!opts.gated) return 1;
    for (const [p, stage] of GATES) if (heroState.prepared < stage) return sceneToTime(p);
    return 1;
  };
  const apply = () => {
    heroState.time = u;
    tl.progress(u);
  };
  const playing = () => started && !paused && u < 1 && !document.hidden;

  const tick = (now: number) => {
    raf = 0;
    if (!playing()) return;
    const dt = last ? Math.min(0.5, (now - last) / 1000) : 0; // sem saltos depois de pausas
    last = now;
    elapsed += dt;
    if (glide) {
      // deslize final (prazo esgotado, tudo preparado): suave até ao estado final
      const k = Math.min(1, (now - glide.start) / (FINISH_GLIDE_S * 1000));
      u = glide.from + (1 - glide.from) * (k * k * (3 - 2 * k));
      apply();
      if (k < 1) raf = requestAnimationFrame(tick);
      else glide = null;
      return;
    }
    if (now < holdUntil) {
      raf = requestAnimationFrame(tick);
      return;
    }
    // prazo: a sequência TERMINA sempre — com o 3D preparado desliza para o fim; senão
    // (GPU lenta) pede a composição final estática
    if (elapsed >= HERO_DEADLINE_S && u < 1) {
      if (opts.gated && heroState.prepared < 2) {
        if (!stalled) {
          stalled = true;
          opts.onStall?.();
        }
      } else {
        glide = { from: u, start: now };
        raf = requestAnimationFrame(tick);
      }
      return;
    }
    // a fronteira de uma fase por preparar só impede de AVANÇAR (nunca faz recuar)
    const lim = limit();
    if (u >= lim && u < 1) {
      gateWait += dt;
      if (gateWait > MAX_GATE_WAIT_S && !stalled) {
        stalled = true;
        opts.onStall?.();
        return;
      }
    }
    const next = u >= lim ? u : Math.min(lim, u + dt / duration);
    if (next !== u) {
      u = next;
      apply();
    }
    raf = requestAnimationFrame(tick);
  };
  const kick = () => {
    if (raf || !playing()) return;
    last = 0;
    raf = requestAnimationFrame(tick);
  };
  const onVis = () => kick();
  document.addEventListener("visibilitychange", onVis);
  apply();

  return {
    start() {
      if (started) return;
      started = true;
      if (u === 0) holdUntil = performance.now() + introHold;
      kick();
    },
    setVisible() {
      kick();
    },
    setPaused(v) {
      paused = v;
      kick();
    },
    get finished() {
      return u >= 1;
    },
    skip() {
      glide = null;
      u = 1;
      apply();
    },
    restart() {
      u = 0;
      elapsed = 0;
      gateWait = 0;
      glide = null;
      stalled = false;
      apply();
      holdUntil = performance.now() + introHold;
      started = true;
      kick();
    },
    seek(t) {
      u = Math.max(0, Math.min(1, t));
      apply();
      kick();
    },
    get time() {
      return u;
    },
    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}
