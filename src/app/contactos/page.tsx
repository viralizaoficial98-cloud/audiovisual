import { pageMetadata } from "@/lib/seo";
import { site } from "@/config/site";
import { whatsappLink } from "@/lib/whatsapp";
import { SiteShell } from "@/components/layout/SiteShell";
import { PageHero } from "@/components/pages/PageHero";
import { Crumbs } from "@/components/pages/ServicePageView";
import { Contact } from "@/components/sections/Contact";
import { IconWhatsApp } from "@/components/ui/Icons";

export const metadata = pageMetadata({
  title: "Contactos e localização",
  description: "Contacte a Viraliza Audiovisual & Podcast em Luanda, Angola: WhatsApp +244 973 581 978, e-mail comercial e formulário de contacto.",
  path: "/contactos",
});

export default function Contactos() {
  return (
    <SiteShell>
      <PageHero eyebrow="Contactos" title="Fale com a equipa Viraliza" text={`Estamos em Luanda, ${site.areaServed}. Resposta directa por WhatsApp.`} image="/images/recepcao-showcase.webp" alt="Área de recepção da Viraliza (visualização conceptual)" crumbs={<Crumbs name="Contactos" />}>
        <a href={whatsappLink("Olá, VIRALIZA! Gostaria de falar com a equipa.")} target="_blank" rel="noopener noreferrer" className="btn-wa">
          <IconWhatsApp /> Falar no WhatsApp
        </a>
      </PageHero>
      <div className="theme-silver">
        <Contact />
        <section aria-labelledby="local-title" className="px-5 pb-20 md:px-10 md:pb-28">
          <div className="card mx-auto max-w-[1400px] p-8 md:p-10">
            <h2 id="local-title" className="font-display text-2xl font-bold md:text-3xl">
              Localização
            </h2>
            <p className="mt-3 text-lg">Luanda, Angola</p>
            <p className="text-muted mt-2 max-w-2xl text-sm">A morada e as indicações de acesso ao estúdio são enviadas pela equipa ao confirmar a sua reserva. Contacte-nos por WhatsApp ou e-mail para mais informações.</p>
          </div>
        </section>
      </div>
    </SiteShell>
  );
}
