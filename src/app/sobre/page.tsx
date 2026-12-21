import Link from "next/link";
import { site } from "@/config/site";
import { pageMetadata } from "@/lib/seo";
import { SiteShell } from "@/components/layout/SiteShell";
import { PageHero } from "@/components/pages/PageHero";
import { Crumbs } from "@/components/pages/ServicePageView";
import { CtaBand } from "@/components/pages/CtaBand";
import { Differentials } from "@/components/sections/Differentials";
import { Process } from "@/components/sections/Process";
import { StudioGallery } from "@/components/sections/StudioGallery";
import { Reveal } from "@/components/ui/Reveal";

export const metadata = pageMetadata({
  title: "Sobre a Viraliza Audiovisual & Podcast",
  description: "Conheça a Viraliza Audiovisual & Podcast: estúdio de podcast e produção audiovisual em Luanda, com equipa e equipamento profissional para empresas e instituições em Angola.",
  path: "/sobre",
});

export default function Sobre() {
  return (
    <SiteShell>
      <PageHero eyebrow="Sobre nós" title="Transformamos momentos em experiências memoráveis" text="Estúdio de podcast e produção audiovisual em Luanda, Angola." image="/images/estudio-completo.webp" alt="Área de gravação e recepção do estúdio Viraliza (visualização conceptual)" crumbs={<Crumbs name="Sobre" />}>
        <Link href="/contactos" className="btn-primary">
          Falar com a equipa
        </Link>
        <Link href="/estudio#pacotes" className="btn-ghost-dark">
          Ver pacotes
        </Link>
      </PageHero>
      <div className="theme-silver">
        <section aria-labelledby="quem-title" className="px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto grid max-w-[1400px] gap-10 lg:grid-cols-2">
            <Reveal>
              <h2 id="quem-title" className="section-title">
                QUEM <span className="mark-gold">SOMOS.</span>
              </h2>
            </Reveal>
            <Reveal delay={100} className="space-y-5 text-lg leading-relaxed">
              <p>{site.description}</p>
              <p className="text-muted">Equipa, equipamento e processo para empresas e instituições que precisam de comunicar com qualidade profissional em Angola.</p>
              <p className="text-muted">A Viraliza Audiovisual & Podcast faz parte do universo Viraliza — <a className="font-semibold underline decoration-brand decoration-2" href={site.institutionalUrl} target="_blank" rel="noopener noreferrer">{site.institutionalLabel}</a>.</p>
            </Reveal>
          </div>
        </section>
        <Differentials />
        <Process />
        <StudioGallery />
        <CtaBand primary={{ href: "/contactos", label: "Contactar a equipa" }} />
      </div>
    </SiteShell>
  );
}
