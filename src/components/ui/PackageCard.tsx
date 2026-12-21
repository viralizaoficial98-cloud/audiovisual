"use client";

import Link from "next/link";
import { formatKz } from "@/lib/format";
import { cn } from "@/lib/cn";
import { IconCheck, IconPhoto, IconVideo } from "@/components/ui/Icons";
import { Reveal } from "@/components/ui/Reveal";

/**
 * Cartão de pacote — ÚNICO componente para pacotes de vídeo e de fotografia
 * (mesmo design, tipografia, espaçamento, estilo de preço e botões).
 * `onReserve` abre o formulário na própria página; `href` encaminha para a página do serviço.
 */
export function PackageCard({
  name,
  price,
  includes,
  featured,
  icon = "video",
  cta,
  ctaLabel,
  onReserve,
  href,
  delay = 0,
  level = 4,
}: {
  name: string;
  price: number;
  includes: string[];
  featured?: boolean;
  icon?: "video" | "photo";
  /** texto visível do botão */
  cta: string;
  /** nome acessível do botão (por defeito, o texto visível) */
  ctaLabel?: string;
  onReserve?: () => void;
  href?: string;
  delay?: number;
  /** nível do título (h3/h4) conforme os títulos que o antecedem na página */
  level?: 3 | 4;
}) {
  const Heading = level === 3 ? "h3" : "h4";
  const Icon = icon === "photo" ? IconPhoto : IconVideo;
  const btnClass = cn("w-full", featured ? "btn-primary" : "btn-reserve btn-reserve-block");
  return (
    <Reveal as="li" delay={delay} className="h-full">
      <article className={cn("package group relative flex h-full flex-col rounded-3xl p-6 md:p-7", featured && "package-featured")} aria-label={`${name}, ${formatKz(price)}`} data-package={name}>
        {featured && <span className="package-badge">Recomendado</span>}
        <span className="package-icon flex h-12 w-12 items-center justify-center rounded-2xl">
          <Icon size={24} />
        </span>
        <Heading className="mt-5 font-display text-xl font-semibold">{name}</Heading>
        <p className="mt-3 flex items-baseline gap-1">
          <span className="package-price font-display text-4xl font-extrabold tracking-tight">{formatKz(price).replace(" Kz", "")}</span>
          <span className="text-lg font-semibold opacity-75">Kz</span>
        </p>
        <ul className="mt-6 space-y-3 text-sm">
          {includes.map((it) => (
            <li key={it} className="flex items-start gap-2.5">
              <IconCheck size={18} className="package-check mt-px shrink-0" />
              {it}
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-8">
          {href ? (
            <Link href={href} className={btnClass} aria-label={ctaLabel}>
              {cta}
            </Link>
          ) : (
            <button type="button" className={btnClass} onClick={onReserve} aria-label={ctaLabel}>
              {cta}
            </button>
          )}
        </div>
      </article>
    </Reveal>
  );
}
