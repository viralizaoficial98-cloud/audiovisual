import { pageMetadata } from "@/lib/seo";
import { SiteShell } from "@/components/layout/SiteShell";
import { PageHero } from "@/components/pages/PageHero";
import { Crumbs } from "@/components/pages/ServicePageView";
import { CtaBand } from "@/components/pages/CtaBand";
import { Portfolio } from "@/components/sections/Portfolio";
import { AccordionGallery } from "@/components/ui/AccordionGallery";
import { SectionHeading } from "@/components/ui/Reveal";
import { portfolioGallery } from "@/content/portfolioGallery";
import { QuoteButton } from "@/components/pages/QuoteButton";

export const metadata = pageMetadata({
  title: "Portfólio de produção audiovisual",
  description: "Portfólio da Viraliza Audiovisual & Podcast: eventos corporativos, podcasts, vídeos institucionais, publicidade, fotografia e transmissões ao vivo.",
  path: "/portfolio",
});

export default function PortfolioPage() {
  return (
    <SiteShell>
      <PageHero eyebrow="Portfólio" title="Projectos que falam por si" text="Eventos, podcasts, vídeos institucionais, publicidade, fotografia e transmissões ao vivo." image="/images/estudio-recepcao.webp" alt="Mesa de produção e identidade visual do estúdio (visualização conceptual)" crumbs={<Crumbs name="Portfólio" />}>
        <QuoteButton kind="geral">Pedir orçamento</QuoteButton>
      </PageHero>
      <div className="theme-silver">
        <section aria-labelledby="galeria-title" className="px-5 pt-16 pb-4 md:px-10 md:pt-24">
          <div className="mx-auto max-w-[1400px]">
            <SectionHeading
              eyebrow="Galeria"
              title={<span id="galeria-title">O NOSSO <span className="mark-gold">UNIVERSO AUDIOVISUAL.</span></span>}
              intro="Explore as áreas de trabalho da Viraliza. As imagens são visualizações conceptuais do estúdio e do equipamento — não são projectos realizados. Os projectos concluídos serão publicados abaixo."
            />
            <AccordionGallery items={portfolioGallery.map((g) => ({ id: g.id, label: g.label, caption: g.caption, src: g.src, alt: g.alt, tag: g.kind === "conceito" ? "Visualização conceptual" : undefined }))} ariaLabel="Galeria de categorias de serviço" />
          </div>
        </section>
        <Portfolio />
        <CtaBand primary={{ href: "/estudio#pacotes", label: "Ver pacotes" }} />
      </div>
    </SiteShell>
  );
}
