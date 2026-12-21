import Image from "next/image";
import Link from "next/link";
import { gallery } from "@/content/studio";
import { projects } from "@/content/portfolio";
import { Reveal, SectionHeading } from "@/components/ui/Reveal";

/**
 * Destaques na página inicial. Enquanto o portfólio não tiver projectos publicados, mostra o
 * estúdio (visualizações conceptuais, identificadas como tal) — nunca projectos ou clientes inventados.
 */
export function PortfolioHighlights() {
  const real = projects.slice(0, 3);
  return (
    <section aria-labelledby="destaques-title" className="silver-band px-5 py-20 md:px-10 md:py-32">
      <div className="mx-auto max-w-[1400px]">
        <SectionHeading eyebrow={real.length ? "Portfólio" : "O estúdio"} title={<span id="destaques-title">{real.length ? <>PROJECTOS QUE <span className="mark-gold">FALAM POR SI.</span></> : <>CONHEÇA O <span className="mark-gold">NOSSO ESPAÇO.</span></>}</span>} />
        <ul className="grid gap-5 md:grid-cols-3">
          {(real.length ? real.map((p) => ({ src: p.thumbnail, title: p.title, caption: p.description, tag: "" })) : gallery.slice(0, 3).map((g) => ({ src: g.src, title: g.title, caption: g.caption, tag: "Visualização conceptual" }))).map((g, i) => (
            <Reveal as="li" key={g.src} delay={i * 90}>
              <figure className="photo-frame relative overflow-hidden rounded-3xl">
                <Image src={g.src} alt={`${g.title}${g.tag ? " (visualização conceptual)" : ""}`} width={1536} height={1024} sizes="(min-width: 768px) 33vw, 100vw" className="aspect-[4/3] w-full object-cover" />
                {g.tag && <span className="absolute top-4 left-4 rounded-full bg-ink/70 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-white/85 uppercase backdrop-blur">{g.tag}</span>}
                <figcaption className="bg-white/80 p-4 text-sm">
                  <strong className="block">{g.title}</strong>
                  <span className="text-muted">{g.caption}</span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </ul>
        <div className="mt-10">
          <Link href="/portfolio" className="btn-ghost">
            Ver portfólio
          </Link>
        </div>
      </div>
    </section>
  );
}
