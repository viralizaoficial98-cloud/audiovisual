import { pageMetadata } from "@/lib/seo";
import { SiteShell } from "@/components/layout/SiteShell";
import { PageHero } from "@/components/pages/PageHero";
import { Crumbs } from "@/components/pages/ServicePageView";
import { CtaBand } from "@/components/pages/CtaBand";
import { Portfolio } from "@/components/sections/Portfolio";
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
        <Portfolio />
        <CtaBand primary={{ href: "/estudio#pacotes", label: "Ver pacotes" }} />
      </div>
    </SiteShell>
  );
}
