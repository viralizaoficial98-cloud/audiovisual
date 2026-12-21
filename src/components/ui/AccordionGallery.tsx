"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { IconChevron, IconClose } from "@/components/ui/Icons";

export type AccordionItem = {
  id: string;
  label: string;
  caption?: string;
  src: string;
  alt: string;
  /** etiqueta sobre a imagem activa (ex.: "Visualização conceptual") */
  tag?: string;
};

export type AccordionGalleryProps = {
  items: AccordionItem[];
  defaultIndex?: number;
  /** fracção da dimensão do contentor ocupada pela imagem activa */
  expandRatio?: number;
  /** em ecrãs pequenos (disposição vertical) */
  stackRatio?: number;
  trigger?: "hover" | "click";
  accentColor?: string;
  overlayColor?: string;
  textColor?: string;
  grayscale?: boolean;
  showLabels?: boolean;
  /** segundos */
  duration?: number;
  ease?: string;
  /** 0–1: deslocação da imagem em relação ao rato */
  parallax?: number;
  /** inclinação 3D máxima (graus) */
  tilt?: number;
  /** atraso entre painéis na entrada (s) */
  stagger?: number;
  height?: number;
  gap?: number;
  radius?: number;
  ariaLabel?: string;
};

type G = typeof import("gsap").gsap;
type Setters = { rx: (v: number) => void; ry: (v: number) => void; px: (v: number) => void; py: (v: number) => void };

/**
 * Galeria "accordion": painéis lado a lado (em linha no ecrã largo, em coluna nos pequenos) em que um
 * fica expandido. Rato: expande ao passar; toque: expande ao tocar; teclado: setas, Enter abre a lightbox.
 * GSAP (já usado no hero) é carregado sob demanda e anima flex-grow, entrada, parallax e inclinação 3D.
 * Com movimento reduzido tudo é instantâneo e sem parallax/inclinação.
 */
export function AccordionGallery({
  items,
  defaultIndex = 2,
  expandRatio = 0.52,
  stackRatio = 0.5,
  trigger = "hover",
  accentColor = "#FCBE09",
  overlayColor = "#0b0b0c",
  textColor = "#ffffff",
  grayscale = true,
  showLabels = true,
  duration = 0.6,
  ease = "power3.out",
  parallax = 0.5,
  tilt = 8,
  stagger = 0.06,
  height = 460,
  gap = 10,
  radius = 16,
  ariaLabel = "Galeria de categorias",
}: AccordionGalleryProps) {
  const n = items.length;
  const start = Math.min(Math.max(defaultIndex, 0), n - 1);
  const [active, setActive] = useState(start);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const root = useRef<HTMLUListElement>(null);
  const lis = useRef<Array<HTMLLIElement | null>>([]);
  const btns = useRef<Array<HTMLButtonElement | null>>([]);
  const imgs = useRef<Array<HTMLDivElement | null>>([]);
  const gs = useRef<G | null>(null);
  /** o painel já estava activo quando o ponteiro foi premido? (o foco activa o painel antes do click) */
  const wasActive = useRef<boolean | null>(null);
  const setters = useRef<Array<Setters | null>>([]);
  // flex-grow inicial (SSR) fixo: depois do arranque só o GSAP escreve este estilo (o React não o repõe)
  const [initialGrow] = useState(() => items.map((_, i) => (i === start ? expandRatio : (1 - expandRatio) / Math.max(1, n - 1))));
  const st = useRef({ active: start, stacked: false, reduced: false, first: true, introDone: false });

  /** tamanhos-alvo (px) de cada painel: o activo ocupa `ratio` do eixo, os outros repartem o resto */
  const targets = useCallback(
    (a: number) => {
      const el = root.current;
      const s = st.current;
      const L = el ? (s.stacked ? el.clientHeight : el.clientWidth) : 1000;
      const ratio = s.stacked ? stackRatio : expandRatio;
      const act = ratio * L;
      const other = Math.max(0, (L - (n - 1) * gap - act) / (n - 1));
      // flex-grow normalizado (soma 1) para o conjunto preencher sempre o contentor
      const free = Math.max(1, L - (n - 1) * gap);
      return items.map((_, i) => (i === a ? act : other) / free);
    },
    [expandRatio, stackRatio, gap, items, n],
  );

  const apply = useCallback(
    (a: number, animate: boolean) => {
      const g = gs.current;
      const t = targets(a);
      if (!g || !animate || st.current.reduced) {
        lis.current.forEach((li, i) => li && (g ? g.set(li, { flexGrow: t[i] }) : (li.style.flexGrow = String(t[i]))));
        return;
      }
      g.to(lis.current.filter(Boolean), { flexGrow: (i: number) => t[i], duration, ease, overwrite: "auto" });
    },
    [targets, duration, ease],
  );

  // GSAP sob demanda, medidas, movimento reduzido, entrada com stagger
  useEffect(() => {
    let dead = false;
    const el = root.current;
    const s = st.current;
    const mqS = window.matchMedia("(max-width: 767px)");
    const mqR = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      s.stacked = mqS.matches;
      s.reduced = mqR.matches;
      apply(s.active, false);
    };
    sync();
    mqS.addEventListener("change", sync);
    mqR.addEventListener("change", sync);
    const ro = new ResizeObserver(() => apply(s.active, false));
    if (el) ro.observe(el);
    let io: IntersectionObserver | undefined;
    import("gsap").then(({ gsap }) => {
      if (dead) return;
      gs.current = gsap;
      gsap.defaults({ overwrite: "auto" });
      apply(s.active, false);
      if (el && !s.reduced) {
        io = new IntersectionObserver(([e]) => {
          if (!e.isIntersecting || s.introDone) return;
          s.introDone = true;
          io?.disconnect();
          const items = lis.current.filter(Boolean);
          gsap.fromTo(items, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration, ease, stagger, clearProps: "opacity,y" });
        });
        io.observe(el);
      }
    });
    return () => {
      dead = true;
      mqS.removeEventListener("change", sync);
      mqR.removeEventListener("change", sync);
      ro.disconnect();
      io?.disconnect();
    };
  }, [apply, duration, ease, stagger]);

  const activate = useCallback(
    (i: number) => {
      if (i === st.current.active) return;
      st.current.active = i;
      setActive(i);
      apply(i, true);
    },
    [apply],
  );

  // ---- parallax + inclinação 3D (só rato, só painel activo) ----
  const getSetters = (i: number): Setters | null => {
    const g = gs.current;
    const b = btns.current[i];
    const im = imgs.current[i];
    if (!g || !b || !im) return null;
    if (!setters.current[i]) {
      g.set(b, { transformPerspective: 900 });
      const o = { duration: 0.5, ease: "power3.out" };
      setters.current[i] = { rx: g.quickTo(b, "rotationX", o), ry: g.quickTo(b, "rotationY", o), px: g.quickTo(im, "x", o), py: g.quickTo(im, "y", o) };
    }
    return setters.current[i];
  };
  const onMove = (i: number, e: PointerEvent<HTMLButtonElement>) => {
    const s = st.current;
    if (e.pointerType !== "mouse" || s.reduced || s.stacked || i !== s.active) return;
    const q = getSetters(i);
    if (!q) return;
    const r = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    const amp = parallax * 16;
    q.ry(nx * 2 * tilt);
    q.rx(-ny * 2 * tilt * 0.7);
    q.px(-nx * 2 * amp);
    q.py(-ny * 2 * amp);
  };
  const resetFx = (i: number) => {
    const q = setters.current[i];
    if (q) {
      q.rx(0);
      q.ry(0);
      q.px(0);
      q.py(0);
    }
  };
  useEffect(() => {
    // o painel que deixa de estar activo volta à posição neutra
    setters.current.forEach((_, i) => i !== active && resetFx(i));
  }, [active]);

  const onKey = (i: number, e: KeyboardEvent) => {
    const fwd = e.key === "ArrowRight" || e.key === "ArrowDown";
    const back = e.key === "ArrowLeft" || e.key === "ArrowUp";
    if (fwd || back || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const j = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (i + (fwd ? 1 : -1) + n) % n;
      activate(j);
      btns.current[j]?.focus();
    }
  };

  const style = {
    "--acc-h": `${height}px`,
    "--acc-hm": `${Math.round(height * 1.25)}px`,
    "--acc-gap": `${gap}px`,
    "--acc-radius": `${radius}px`,
    "--acc-accent": accentColor,
    "--acc-overlay": overlayColor,
    "--acc-text": textColor,
    "--acc-dur": `${duration}s`,
  } as CSSProperties;

  return (
    <>
      <ul ref={root} className="acc" style={style} aria-label={ariaLabel} data-testid="accordion-gallery" data-grayscale={grayscale || undefined} data-labels={showLabels || undefined}>
        {items.map((it, i) => {
          const on = i === active;
          return (
            <li key={it.id} ref={(el) => void (lis.current[i] = el)} className="acc-item" style={{ flexGrow: initialGrow[i] }} data-acc-item data-active={on || undefined}>
              <button
                ref={(el) => void (btns.current[i] = el)}
                type="button"
                className="acc-panel"
                aria-expanded={on}
                aria-haspopup={on ? "dialog" : undefined}
                aria-label={on ? `${it.label} — abrir imagem em ecrã grande` : `${it.label} — expandir`}
                tabIndex={on ? 0 : -1}
                onPointerEnter={(e) => trigger === "hover" && e.pointerType === "mouse" && activate(i)}
                onPointerMove={(e) => onMove(i, e)}
                onPointerLeave={() => resetFx(i)}
                onFocus={() => activate(i)}
                onKeyDown={(e) => onKey(i, e)}
                onPointerDown={() => (wasActive.current = i === st.current.active)}
                onClick={() => {
                  const was = wasActive.current ?? i === st.current.active; // teclado: sem ponteiro
                  wasActive.current = null;
                  if (was) setLightbox(i);
                  else activate(i);
                }}
              >
                <div ref={(el) => void (imgs.current[i] = el)} className="acc-img">
                  <Image src={it.src} alt="" fill sizes="(min-width: 768px) 55vw, 100vw" className="object-cover" />
                </div>
                <span className="acc-grad" aria-hidden />
                {it.tag && (
                  <span className="acc-tag" aria-hidden>
                    {it.tag}
                  </span>
                )}
                {showLabels && (
                  <>
                    <span className="acc-vlabel" aria-hidden>
                      {it.label}
                    </span>
                    <span className="acc-info" aria-hidden>
                      <span className="acc-num">{String(i + 1).padStart(2, "0")}</span>
                      <span className="acc-title">{it.label}</span>
                      {it.caption && <span className="acc-cap">{it.caption}</span>}
                      <span className="acc-open">Ver em ecrã grande</span>
                    </span>
                  </>
                )}
                <span className="acc-bar" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      {lightbox !== null && <Lightbox items={items} index={lightbox} onIndex={setLightbox} onClose={() => setLightbox(null)} />}
    </>
  );
}

function Lightbox({ items, index, onIndex, onClose }: { items: AccordionItem[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLElement | null>(null);
  const n = items.length;
  const it = items[index];
  const go = useCallback((d: number) => onIndex((index + d + n) % n), [index, n, onIndex]);

  useEffect(() => {
    last.current = document.activeElement as HTMLElement;
    document.body.style.overflow = "hidden";
    box.current?.querySelector<HTMLElement>("[data-lb-close]")?.focus();
    return () => {
      document.body.style.overflow = "";
      last.current?.focus?.();
    };
  }, []);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Tab" && box.current) {
        const els = Array.from(box.current.querySelectorAll<HTMLElement>("button"));
        const [f, l] = [els[0], els[els.length - 1]];
        if (e.shiftKey && document.activeElement === f) (e.preventDefault(), l.focus());
        else if (!e.shiftKey && document.activeElement === l) (e.preventDefault(), f.focus());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onClose]);

  return createPortal(
    <div className="acc-lb" role="dialog" aria-modal="true" aria-label={it.label} data-testid="gallery-lightbox" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className="acc-lb-box">
        <button type="button" data-lb-close className="acc-lb-btn acc-lb-close" onClick={onClose} aria-label="Fechar">
          <IconClose />
        </button>
        <div className="acc-lb-img">
          <Image key={it.src} src={it.src} alt={it.alt} fill sizes="100vw" className="object-contain" priority />
        </div>
        <div className="acc-lb-bar">
          <button type="button" className="acc-lb-btn" onClick={() => go(-1)} aria-label="Imagem anterior">
            <IconChevron dir="left" />
          </button>
          <div className="acc-lb-text">
            <p className="acc-lb-title">{it.label}</p>
            {it.caption && <p className="acc-lb-cap">{it.caption}</p>}
            {it.tag && <p className="acc-lb-tag">{it.tag}</p>}
          </div>
          <button type="button" className="acc-lb-btn" onClick={() => go(1)} aria-label="Imagem seguinte">
            <IconChevron />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
