import Image from "next/image";
import type { ReactNode } from "react";

/**
 * Banner leve das páginas internas: imagem + título comercial + botões. Sem 3D
 * (a animação cinematográfica existe só na página inicial).
 */
export function PageHero({ eyebrow, title, text, image, alt, children, crumbs }: { eyebrow: string; title: string; text: string; image: string; alt: string; children?: ReactNode; crumbs?: ReactNode }) {
  return (
    <section data-page-hero className="relative isolate overflow-hidden bg-ink text-white">
      <Image src={image} alt={alt} fill priority sizes="100vw" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink/92 via-ink/70 to-ink/35" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-t from-ink/70 to-transparent" aria-hidden />
      <div className="mx-auto max-w-[1400px] px-5 pt-32 pb-16 md:px-10 md:pt-44 md:pb-24">
        {crumbs}
        <p className="eyebrow mb-5">
          <span className="h-px w-8 bg-brand" aria-hidden />
          {eyebrow}
        </p>
        <h1 className="max-w-3xl font-display text-[2rem] leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl md:text-6xl">{title}</h1>
        <p className="mt-5 max-w-xl text-base text-white/85 md:text-lg">{text}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">{children}</div>
      </div>
    </section>
  );
}
