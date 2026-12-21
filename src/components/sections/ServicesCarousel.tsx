"use client";

import { Children, useCallback, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { IconChevron, IconPause, IconPlay } from "@/components/ui/Icons";

/** Velocidade do movimento automático (px/s): lenta e contínua. */
const SPEED = 36;
const STEP_MS = 520;
const RESUME_DELAY = 900;

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

type State = {
  x: number;
  f: number; // factor de velocidade (0 → parado, 1 → velocidade normal), com rampa suave
  step: number;
  W: number;
  raf: number;
  last: number;
  resumeAt: number;
  tween: null | { from: number; to: number; t0: number };
  drag: null | { id: number; startX: number; startPos: number; moved: boolean };
  userPaused: boolean;
  hover: boolean;
  focus: boolean;
  inView: boolean;
  reduced: boolean;
  blockClick: boolean;
};

/**
 * Carrossel horizontal infinito e automático (sem dependências). Um único carril com os cartões
 * duplicados (a cópia é inerte e escondida das tecnologias de apoio); o movimento é uma translação
 * periódica, por isso o regresso do último ao primeiro serviço não tem salto nem espaço vazio.
 * O ciclo requestAnimationFrame só corre quando é preciso: pára fora do ecrã, com o separador
 * escondido, com o rato/foco sobre os cartões, em pausa e com movimento reduzido.
 */
export function ServicesCarousel({ heading, children }: { heading: ReactNode; children: ReactNode }) {
  const items = Children.toArray(children);
  const count = items.length;
  const root = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const [userPaused, setUserPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const k = useRef<State>({ x: 0, f: 0, step: 0, W: 0, raf: 0, last: 0, resumeAt: 0, tween: null, drag: null, userPaused: false, hover: false, focus: false, inView: false, reduced: false, blockClick: false });
  const tick = useRef<(now: number) => void>(() => {});

  const measure = useCallback(() => {
    const li = track.current?.children;
    if (!li || li.length <= count) return;
    const a = li[0] as HTMLElement;
    k.current.step = (li[1] as HTMLElement).offsetLeft - a.offsetLeft;
    k.current.W = (li[count] as HTMLElement).offsetLeft - a.offsetLeft;
  }, [count]);

  const render = useCallback(() => {
    const s = k.current;
    if (!s.W || !track.current) return;
    const r = ((s.x % s.W) + s.W) % s.W;
    track.current.style.transform = `translate3d(${-r}px,0,0)`;
  }, []);

  const wanted = () => {
    const s = k.current;
    return !s.userPaused && !s.hover && !s.focus && !s.reduced && !s.drag && !s.tween;
  };
  const running = () => {
    const s = k.current;
    return s.inView && !document.hidden && (!!s.tween || !!s.drag || s.f > 0.001 || wanted());
  };
  const kick = useCallback(() => {
    const s = k.current;
    if (s.raf || !running()) return;
    s.last = performance.now();
    s.raf = requestAnimationFrame((t) => tick.current(t));
    if (root.current) root.current.dataset.raf = "1";
  }, []);

  tick.current = (now: number) => {
    const s = k.current;
    s.raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - s.last) / 1000));
    s.last = now;
    if (s.tween) {
      const p = Math.min(1, (now - s.tween.t0) / STEP_MS);
      s.x = s.tween.from + (s.tween.to - s.tween.from) * ease(p);
      if (p >= 1) {
        s.tween = null;
        s.resumeAt = now + RESUME_DELAY;
        s.f = 0;
      }
    } else if (!s.drag) {
      const want = wanted() && now >= s.resumeAt ? 1 : 0;
      s.f += (want - s.f) * Math.min(1, dt * 3.5); // arranca e pára com rampa suave
      if (want === 0 && s.f < 0.002) s.f = 0;
      s.x += SPEED * s.f * dt;
    }
    if (s.W) s.x = ((s.x % s.W) + s.W) % s.W;
    render();
    // enquanto espera pelo fim da pausa de retoma, volta a verificar
    if (running() || (s.inView && !document.hidden && wanted() && now < s.resumeAt)) s.raf = requestAnimationFrame((t) => tick.current(t));
    else if (root.current) root.current.dataset.raf = "0"; // ciclo parado: sem custo em repouso
  };

  const slideTo = useCallback(
    (to: number) => {
      const s = k.current;
      measure();
      if (s.reduced) {
        s.x = to;
        s.resumeAt = Infinity;
        s.tween = null;
        render();
        return;
      }
      s.tween = { from: s.x, to, t0: performance.now() };
      kick();
    },
    [kick, measure, render],
  );

  const go = useCallback(
    (dir: 1 | -1) => {
      const s = k.current;
      measure();
      if (!s.step) return;
      const base = s.tween ? s.tween.to : s.x;
      slideTo((Math.round(base / s.step) + dir) * s.step);
    },
    [measure, slideTo],
  );

  // ciclo de vida: medidas, visibilidade, separador, movimento reduzido
  useEffect(() => {
    const s = k.current;
    measure();
    render();
    const ro = new ResizeObserver(() => {
      measure();
      render();
    });
    if (view.current) ro.observe(view.current);
    const io = new IntersectionObserver(([e]) => {
      s.inView = e.isIntersecting;
      if (e.isIntersecting) kick();
    });
    if (root.current) io.observe(root.current);
    const vis = () => (document.hidden ? undefined : kick());
    document.addEventListener("visibilitychange", vis);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqf = () => {
      s.reduced = mq.matches;
      setReduced(mq.matches);
      kick();
    };
    mqf();
    mq.addEventListener("change", mqf);
    return () => {
      cancelAnimationFrame(s.raf);
      s.raf = 0;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
      mq.removeEventListener("change", mqf);
    };
  }, [kick, measure, render]);

  const togglePause = () => {
    const s = k.current;
    s.userPaused = !s.userPaused;
    setUserPaused(s.userPaused);
    if (!s.userPaused) s.resumeAt = 0;
    kick();
  };

  // ---- rato: pausa ao passar; toque: sem pausa (gestos) ----
  const onPointerEnter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    k.current.hover = true;
    kick();
  };
  const onPointerLeave = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const s = k.current;
    s.hover = false;
    s.resumeAt = performance.now() + 300;
    kick();
  };

  // ---- deslizar (toque, caneta e rato) ----
  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const s = k.current;
    measure();
    s.tween = null;
    s.drag = { id: e.pointerId, startX: e.clientX, startPos: s.x, moved: false };
    kick();
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = k.current.drag;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      view.current?.setPointerCapture(e.pointerId);
    }
    if (d.moved) {
      k.current.x = d.startPos - dx;
      render();
    }
  };
  const endDrag = (e: PointerEvent) => {
    const s = k.current;
    const d = s.drag;
    if (!d || d.id !== e.pointerId) return;
    s.drag = null;
    if (d.moved) {
      s.blockClick = true;
      window.setTimeout(() => (s.blockClick = false), 60);
      if (s.W) s.x = ((s.x % s.W) + s.W) % s.W;
    }
    s.f = 0;
    s.resumeAt = performance.now() + RESUME_DELAY;
    kick();
  };

  // ---- teclado e foco ----
  const onFocus = (e: FocusEvent<HTMLElement>) => {
    const s = k.current;
    if (view.current) view.current.scrollLeft = 0; // o navegador não deve deslocar o carril à mão
    const t = e.target as HTMLElement;
    if (!t.matches(":focus-visible")) return;
    s.focus = true;
    const li = t.closest<HTMLElement>("[data-svc-item]");
    if (li && view.current && view.current.contains(li)) {
      measure();
      const left = li.offsetLeft;
      const r = ((s.x % s.W) + s.W) % s.W;
      const vw = view.current.clientWidth;
      if (left - r < -1 || left - r + li.offsetWidth > vw + 1) slideTo(left + Math.round((s.x - left) / s.W) * s.W);
    }
    kick();
  };
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    if (root.current?.contains(e.relatedTarget as Node)) return;
    const s = k.current;
    s.focus = false;
    s.resumeAt = performance.now() + RESUME_DELAY;
    kick();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    }
  };

  const playing = !userPaused && !reduced;

  return (
    <section
      ref={root}
      id="servicos"
      aria-roledescription="carousel"
      aria-label="Serviços audiovisuais"
      data-testid="svc-carousel"
      data-state={playing ? "playing" : "paused"}
      className="relative px-5 py-20 md:px-10 md:py-32"
      onKeyDown={onKeyDown}
      onFocusCapture={onFocus}
      onBlurCapture={onBlur}
    >
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-10 flex flex-col gap-6 md:mb-14 md:flex-row md:items-end md:justify-between">
          {heading}
          <div className="flex shrink-0 items-center gap-3 self-end" role="group" aria-label="Controlos do carrossel">
            {!reduced && (
              <button type="button" className="svc-btn svc-btn-ghost" onClick={togglePause} aria-pressed={userPaused} aria-label={userPaused ? "Retomar reprodução automática" : "Pausar reprodução automática"} data-testid="svc-pause">
                {userPaused ? <IconPlay size={16} /> : <IconPause size={16} />}
              </button>
            )}
            <button type="button" className="svc-btn" onClick={() => go(-1)} aria-label="Serviço anterior" data-testid="svc-prev">
              <IconChevron dir="left" size={22} />
            </button>
            <button type="button" className="svc-btn" onClick={() => go(1)} aria-label="Serviço seguinte" data-testid="svc-next">
              <IconChevron size={22} />
            </button>
          </div>
        </div>

        <div
          ref={view}
          className="svc-view"
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDragStart={(e) => e.preventDefault()}
          onClickCapture={(e) => {
            if (k.current.blockClick) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
        >
          <ul ref={track} className="svc-track" data-testid="svc-track">
            {items.map((it, i) => (
              <li key={`a${i}`} data-svc-item className="svc-item">
                {it}
              </li>
            ))}
            {items.map((it, i) => (
              <li key={`b${i}`} className="svc-item" aria-hidden="true" {...({ inert: true } as object)} data-svc-clone>
                {it}
              </li>
            ))}
          </ul>
        </div>
        <p className="sr-only" aria-live="polite">
          {playing ? "Reprodução automática activa." : "Reprodução automática em pausa."}
        </p>
      </div>
    </section>
  );
}
