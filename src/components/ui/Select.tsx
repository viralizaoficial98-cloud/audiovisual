"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

export type SelectOption = { value: string; label: string };

type Props = {
  id?: string;
  name?: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  required?: boolean;
  labelledBy?: string;
  describedBy?: string;
  className?: string;
};

/**
 * Select reutilizável e acessível (padrão ARIA "select-only combobox").
 * Campo fechado e lista aberta: fundo branco, texto escuro, bordas cinzentas claras, destaque
 * amarelo #FCBE09. Altura mínima 44 px (campo e opções). Teclado: ↑ ↓ Home End Enter Espaço Esc
 * e pesquisa por letra; toque: opções de 44 px; leitores de ecrã: role combobox + listbox.
 */
export function Select({ id, name, options, value, onChange, placeholder = "Seleccione…", invalid, disabled, required, labelledBy, describedBy, className }: Props) {
  const auto = useId();
  const baseId = id ?? auto;
  const listId = `${baseId}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [up, setUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", t: 0 });

  const selected = options.findIndex((o) => o.value === value);
  const current = selected >= 0 ? options[selected] : undefined;

  const show = useCallback(() => {
    if (disabled) return;
    const r = btn.current?.getBoundingClientRect();
    if (r) {
      const need = Math.min(288, options.length * 44 + 8);
      setUp(r.bottom + need > window.innerHeight && r.top > need);
    }
    setActive(selected >= 0 ? selected : 0);
    setOpen(true);
  }, [disabled, options.length, selected]);

  const close = useCallback((focus = true) => {
    setOpen(false);
    if (focus) btn.current?.focus();
  }, []);

  const choose = (i: number) => {
    const o = options[i];
    if (o) onChange(o.value);
    close();
  };

  // fecha ao clicar/tocar fora
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  // mantém a opção activa visível
  useEffect(() => {
    if (open && active >= 0) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const typeahead = (ch: string) => {
    const t = typed.current;
    const now = Date.now();
    t.text = now - t.t > 600 ? ch : t.text + ch;
    t.t = now;
    const q = t.text.toLowerCase();
    const start = t.text.length === 1 ? (open ? active : selected) + 1 : open ? active : selected;
    for (let k = 0; k < options.length; k++) {
      const i = (start + k + options.length) % options.length;
      if (options[i].label.toLowerCase().startsWith(q)) {
        if (open) setActive(i);
        else onChange(options[i].value);
        return;
      }
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const n = options.length;
    if (!n) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) typeahead(e.key);
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((a) => Math.min(n - 1, a + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((a) => Math.max(0, a - 1));
        break;
      case "Home":
        e.preventDefault();
        setActive(0);
        break;
      case "End":
        e.preventDefault();
        setActive(n - 1);
        break;
      case "PageDown":
        e.preventDefault();
        setActive((a) => Math.min(n - 1, a + 5));
        break;
      case "PageUp":
        e.preventDefault();
        setActive((a) => Math.max(0, a - 5));
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        choose(active);
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
      case "Tab":
        setOpen(false);
        break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) typeahead(e.key);
    }
  };

  return (
    <div ref={root} className={cn("sel", className)} data-open={open || undefined}>
      <button
        ref={btn}
        id={baseId}
        name={name}
        type="button"
        role="combobox"
        className="sel-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${baseId}-o${active}` : undefined}
        aria-labelledby={labelledBy ? `${labelledBy} ${baseId}` : undefined}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        disabled={disabled}
        data-value={value}
        data-placeholder={current ? undefined : "true"}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={onKeyDown}
      >
        <span className="sel-value">{current?.label ?? placeholder}</span>
        <svg className="sel-icon" width="18" height="18" viewBox="0 0 20 20" aria-hidden>
          <path d="M5 7.5l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      </button>
      <ul ref={list} id={listId} role="listbox" aria-labelledby={labelledBy} hidden={!open} className={cn("sel-list", up && "sel-up")} tabIndex={-1}>
        {options.map((o, i) => (
          <li
            key={o.value}
            id={`${baseId}-o${i}`}
            role="option"
            aria-selected={i === selected}
            data-active={i === active || undefined}
            className="sel-opt"
            onPointerDown={(e) => e.preventDefault()}
            onPointerEnter={() => setActive(i)}
            onClick={() => choose(i)}
          >
            <span>{o.label}</span>
            {i === selected && (
              <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden className="shrink-0">
                <path d="M4.5 10.5l3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </svg>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
