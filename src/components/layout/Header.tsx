"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { nav } from "@/config/site";
import { cn } from "@/lib/cn";
import { IconClose } from "@/components/ui/Icons";

/**
 * Header discreto: transparente sobre o banner, fundo preto semitransparente depois
 * da animação. Menu móvel acessível (focus trap simples, Esc fecha, aria-expanded).
 */
export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  // nas páginas internas o cabeçalho é sempre sólido; na inicial fica transparente sobre o banner
  const solid = scrolled || pathname !== "/";
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  useEffect(() => {
    // o limite só muda com o tamanho da janela: medi-lo em cada evento de scroll forçava
    // um cálculo de layout síncrono a meio do gesto
    let limit = 80;
    const measure = () => {
      const hero = document.getElementById("inicio");
      limit = hero ? hero.offsetTop + hero.offsetHeight - window.innerHeight * 0.6 : 80;
      onScroll();
    };
    const onScroll = () => setScrolled(window.scrollY > limit);
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    // volta a medir quando o layout muda (resize, modo estático do banner, imagens…)
    const ro = new ResizeObserver(measure);
    ro.observe(document.documentElement);
    return () => {
      window.removeEventListener("scroll", onScroll);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const first = panel.current?.querySelector<HTMLElement>("a,button");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "Tab" && panel.current) {
        const els = Array.from(panel.current.querySelectorAll<HTMLElement>("a,button"));
        const [f, l] = [els[0], els[els.length - 1]];
        if (e.shiftKey && document.activeElement === f) {
          e.preventDefault();
          l.focus();
        } else if (!e.shiftKey && document.activeElement === l) {
          e.preventDefault();
          f.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      toggle.current?.focus();
    };
  }, [open]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,backdrop-filter,border-color] duration-500",
        solid ? "border-b border-white/8 bg-ink/90 backdrop-blur-xl" : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between pr-[max(1.25rem,env(safe-area-inset-right))] pl-[max(1.25rem,env(safe-area-inset-left))] md:h-20 md:pr-[max(2.5rem,env(safe-area-inset-right))] md:pl-[max(2.5rem,env(safe-area-inset-left))] squat:h-11 min-[1920px]:max-w-[1680px]">
        <Link
          href="/"
          className="flex items-center"
          aria-label="VIRALIZA Audiovisual & Podcast — início"
          onClick={(e) => {
            // já na página inicial: volta ao topo sem recarregar nem reiniciar a animação
            if (pathname === "/") {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
        >
          <Image src="/brand/viraliza-logo.png" alt="VIRALIZA" width={1162} height={248} sizes="140px" priority className="h-6 w-auto md:h-7 squat:h-5" />
          <span className="ml-3 hidden border-l border-white/20 pl-3 text-[10px] font-semibold tracking-[0.28em] text-white/60 uppercase sm:inline">
            Audiovisual &amp; Podcast
          </span>
        </Link>

        <nav aria-label="Navegação principal" className="hidden xl:block">
          <ul className="flex items-center gap-6 text-[13px] font-medium text-white/75">
            {nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} aria-current={isActive(n.href) ? "page" : undefined} className={cn("relative py-2 transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:bg-brand after:transition-transform hover:text-white hover:after:scale-x-100", isActive(n.href) ? "text-white after:scale-x-100" : "after:scale-x-0")}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <Link href="/podcast#pacotes" className="hidden rounded-full bg-brand px-5 py-2.5 text-[12px] squat:py-1.5 squat:text-[11px] font-bold tracking-[0.14em] text-ink uppercase transition hover:bg-white sm:inline-flex">
            Reservar podcast
          </Link>
          <button
            ref={toggle}
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-ink/40 backdrop-blur-md squat:h-9 squat:w-9 xl:hidden"
            aria-expanded={open}
            aria-controls="menu-movel"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="relative block h-3 w-5" aria-hidden>
              <span className={cn("absolute left-0 h-[1.5px] w-5 bg-white transition", open ? "top-1.5 rotate-45" : "top-0")} />
              <span className={cn("absolute left-0 h-[1.5px] w-5 bg-white transition", open ? "top-1.5 -rotate-45" : "top-3")} />
            </span>
          </button>
        </div>
      </div>

      {open &&
        createPortal(
        <div id="menu-movel" ref={panel} role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-ink/97 px-6 pt-6 pb-10 backdrop-blur-xl xl:hidden">
          <div className="flex items-center justify-between">
            <Image src="/brand/viraliza-logo.png" alt="VIRALIZA" width={1162} height={248} sizes="140px" className="h-6 w-auto" />
            <button type="button" onClick={() => setOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15" aria-label="Fechar menu">
              <IconClose />
            </button>
          </div>
          <nav aria-label="Navegação móvel" className="mt-8 flex-1">
            <ul className="space-y-2">
              {nav.map((n, i) => (
                <li key={n.href}>
                  <Link href={n.href} onClick={() => setOpen(false)} aria-current={isActive(n.href) ? "page" : undefined} className={cn("flex min-h-11 items-baseline gap-4 py-2 font-display text-2xl font-semibold", isActive(n.href) && "text-brand")}>
                    <span className="text-xs text-brand">0{i + 1}</span>
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <Link href="/podcast#pacotes" onClick={() => setOpen(false)} className="btn-primary w-full">
            Reservar podcast
          </Link>
        </div>,
          document.body,
        )}
    </header>
  );
}
