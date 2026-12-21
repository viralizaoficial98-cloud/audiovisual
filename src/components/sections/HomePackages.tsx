import Link from "next/link";
import { offersByService } from "@/content/offers";
import { PHOTO_NOTES } from "@/content/photography";
import { PackageCard } from "@/components/ui/PackageCard";
import { Reveal, SectionHeading } from "@/components/ui/Reveal";

/** Pacotes principais na página inicial. "Reservar" abre a página do serviço com o pacote seleccionado. */
export function HomePackages() {
  const video = offersByService.estudio.filter((o) => o.kind === "pacote");
  const photo = offersByService.fotografia;
  return (
    <section id="pacotes" aria-labelledby="pacotes-title" className="silver-band px-5 py-20 md:px-10 md:py-32">
      <div className="mx-auto max-w-[1400px]">
        <SectionHeading eyebrow="Pacotes e preços" title={<span id="pacotes-title">PREÇOS CLAROS. <span className="mark-gold">SEM SURPRESAS.</span></span>} intro="Pacotes de vídeo com gravação e edição profissional, e sessões fotográficas com edição incluída. Escolha um e peça a reserva." />

        <Reveal className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-display text-2xl font-bold tracking-tight md:text-3xl">Vídeo e podcast</h3>
          <Link href="/estudio#pacotes" className="text-sm font-semibold underline decoration-brand decoration-2 underline-offset-4">
            Ver gravação por hora e detalhes
          </Link>
        </Reveal>
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4" data-grid="home-video">
          {video.map((o, i) => (
            <PackageCard key={o.id} name={o.name} price={o.price} featured={o.featured} includes={o.includes} cta={`Reservar ${o.name.replace("Pacote ", "")}`} href={`/estudio?pacote=${o.id}#reserva`} delay={i * 80} />
          ))}
        </ul>

        <Reveal className="mt-16 mb-6 flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-display text-2xl font-bold tracking-tight md:text-3xl">Fotografia no estúdio</h3>
          <Link href="/fotografia#pacotes" className="text-sm font-semibold underline decoration-brand decoration-2 underline-offset-4">
            Ver detalhes
          </Link>
        </Reveal>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-grid="home-photo">
          {photo.map((o, i) => (
            <PackageCard
              key={o.id}
              name={o.name}
              price={o.price}
              featured={o.featured}
              icon="photo"
              includes={[`${o.quantity} (2.500 Kz cada)`, ...o.includes.slice(1)]}
              cta="Reservar sessão"
              ctaLabel={`Reservar sessão — ${o.name}`}
              href={`/fotografia?pacote=${o.id}#reserva`}
              delay={i * 80}
            />
          ))}
        </ul>
        <p className="text-muted mt-6 text-sm">{PHOTO_NOTES.slice(0, 2).join(" ")}</p>
      </div>
    </section>
  );
}
