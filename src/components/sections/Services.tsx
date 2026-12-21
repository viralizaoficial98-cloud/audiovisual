import Image from "next/image";
import Link from "next/link";
import { podcast, estudio, fotografia, cobertura, producaoVideo, transmissao, posProducao, type ServicePage } from "@/content/pages";
import { formatKz } from "@/lib/format";
import { IconArrow } from "@/components/ui/Icons";
import { Reveal, SectionHeading } from "@/components/ui/Reveal";

const cards: ServicePage[] = [podcast, estudio, fotografia, cobertura, producaoVideo, transmissao, posProducao];

/** Resumo dos serviços na página inicial: cartões que encaminham para a página de cada serviço. */
export function Services() {
  return (
    <section id="servicos" aria-labelledby="servicos-title" className="relative px-5 py-20 md:px-10 md:py-32">
      <div className="mx-auto max-w-[1400px]">
        <SectionHeading
          eyebrow="Serviços audiovisuais"
          title={
            <span id="servicos-title">
              PRODUZIMOS EXPERIÊNCIAS. <span className="mark-gold">CONTAMOS HISTÓRIAS.</span>
            </span>
          }
          intro="Podcast, vídeo, fotografia e eventos para empresas e instituições em Angola. Escolha o serviço e veja preços e pacotes."
        />
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((s, i) => (
            <Reveal as="li" key={s.slug} delay={(i % 4) * 80} className="h-full">
              <article className="card group relative flex h-full flex-col overflow-hidden transition-[border-color,transform] duration-500 hover:-translate-y-1 hover:border-[#c79c00]" data-service={s.slug}>
                <div className="relative aspect-[16/10] overflow-hidden">
                  <Image src={s.heroImage} alt="" fill sizes="(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="font-display text-xl leading-tight font-semibold">
                    <Link href={s.path} className="after:absolute after:inset-0 after:content-['']">
                      {s.name}
                    </Link>
                  </h3>
                  <p className="text-muted mt-3 text-sm leading-relaxed">{s.heroText}</p>
                  <p className="mt-5 text-sm" data-from>
                    {s.from ? (
                      <>
                        <span className="text-faint text-[11px] font-semibold tracking-[0.2em] uppercase">A partir de </span>
                        <strong className="font-display text-lg">{formatKz(s.from.price)}</strong> <span className="text-muted">{s.from.unit}</span>
                      </>
                    ) : (
                      <span className="text-muted">Preço sob orçamento</span>
                    )}
                  </p>
                  <span className="mt-auto inline-flex items-center gap-2 pt-6 text-[13px] font-semibold tracking-[0.12em] uppercase underline decoration-brand decoration-2 underline-offset-[6px] transition group-hover:gap-3">
                    Ver serviço <IconArrow />
                  </span>
                </div>
              </article>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
