import Image from "next/image";
import Link from "next/link";
import type { ServicePage } from "@/content/pages";
import { servicePages } from "@/content/pages";
import { offersByService } from "@/content/offers";
import { site } from "@/config/site";
import { breadcrumbLd } from "@/lib/seo";
import { whatsappLink } from "@/lib/whatsapp";
import { IconCheck, IconWhatsApp } from "@/components/ui/Icons";
import { Reveal, SectionHeading } from "@/components/ui/Reveal";
import { SiteShell } from "@/components/layout/SiteShell";
import { CtaBand } from "./CtaBand";
import { FaqList } from "./FaqList";
import { PageHero } from "./PageHero";
import { QuoteButton } from "./QuoteButton";
import { ServiceBooking } from "./ServiceBooking";

export function Crumbs({ name }: { name: string }) {
  return (
    <nav aria-label="Localização" className="mb-6 text-xs text-white/70">
      <ol className="flex items-center gap-2">
        <li>
          <Link href="/" className="hover:text-brand hover:underline">
            Início
          </Link>
        </li>
        <li aria-hidden>/</li>
        <li aria-current="page" className="text-white">
          {name}
        </li>
      </ol>
    </nav>
  );
}

function serviceLd(p: ServicePage) {
  const offers = p.bookable
    ? offersByService[p.bookable].map((o) => ({
        "@type": "Offer",
        name: o.name,
        price: o.price,
        priceCurrency: site.podcast.currency,
        availability: "https://schema.org/InStock",
        url: `${site.url}${p.path}?pacote=${o.id}`,
      }))
    : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: p.metaTitle,
    description: p.metaDescription,
    url: `${site.url}${p.path}`,
    provider: { "@id": `${site.url}/#organizacao` },
    areaServed: { "@type": "Country", name: "Angola" },
    ...(offers ? { offers } : {}),
  };
}

/** Página de serviço comercial: hero, benefícios, pacotes/orçamento, incluído, galeria, FAQ e CTA. */
export function ServicePageView({ page: p }: { page: ServicePage }) {
  const related = servicePages.filter((s) => s.slug !== p.slug).slice(0, 4);
  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([serviceLd(p), breadcrumbLd([{ name: "Início", path: "/" }, { name: p.name, path: p.path }])]) }} />
      <PageHero eyebrow={p.eyebrow} title={p.heroTitle} text={p.heroText} image={p.heroImage} alt={p.heroAlt} crumbs={<Crumbs name={p.name} />}>
        {p.bookable ? (
          <a href="#pacotes" className="btn-primary">
            Ver pacotes e reservar
          </a>
        ) : (
          <QuoteButton kind={p.quoteKind} service={p.quoteService}>
            Pedir {p.quoteKind === "evento" ? "proposta" : "orçamento"}
          </QuoteButton>
        )}
        <a href={whatsappLink(p.whatsappText)} target="_blank" rel="noopener noreferrer" className="btn-wa">
          <IconWhatsApp /> Falar no WhatsApp
        </a>
      </PageHero>

      <div className="theme-silver">
        <section aria-labelledby="beneficios-title" className="px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto max-w-[1400px]">
            <SectionHeading eyebrow="Porquê a Viraliza" title={<span id="beneficios-title">{p.heroTitle.toUpperCase()}</span>} intro={p.intro} />
            <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {p.benefits.map((b, i) => (
                <Reveal as="li" key={b.title} delay={i * 80} className="h-full">
                  <div className="card h-full p-6">
                    <span className="benefit-icon flex h-11 w-11 items-center justify-center rounded-xl">
                      <IconCheck size={20} />
                    </span>
                    <h3 className="mt-5 font-display text-lg font-semibold">{b.title}</h3>
                    <p className="text-muted mt-2 text-sm leading-relaxed">{b.text}</p>
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {p.bookable && (
          <div className="silver-band">
            <ServiceBooking service={p.bookable} />
          </div>
        )}

        <section aria-labelledby="incluido-title" className="px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto grid max-w-[1400px] gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
            <Reveal>
              <h2 id="incluido-title" className="font-display text-3xl font-bold md:text-4xl">
                O que está incluído
              </h2>
              <ul className="mt-6 space-y-3">
                {p.includes.map((it) => (
                  <li key={it} className="flex items-start gap-3">
                    <IconCheck size={20} className="package-check mt-0.5 shrink-0" />
                    {it}
                  </li>
                ))}
              </ul>
              <h3 className="mt-10 font-display text-xl font-semibold">Pode pedir, por exemplo</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {p.items.map((it) => (
                  <li key={it} className="chip rounded-full px-3 py-1.5 text-xs">
                    {it}
                  </li>
                ))}
              </ul>
              {!p.bookable && (
                <div className="mt-8 flex flex-wrap gap-3">
                  <QuoteButton kind={p.quoteKind} service={p.quoteService}>
                    Pedir {p.quoteKind === "evento" ? "proposta" : "orçamento"}
                  </QuoteButton>
                  <a href={whatsappLink(p.whatsappText)} target="_blank" rel="noopener noreferrer" className="btn-wa">
                    <IconWhatsApp /> WhatsApp
                  </a>
                </div>
              )}
            </Reveal>
            <Reveal delay={100}>
              <ul className="grid grid-cols-2 gap-4">
                {p.gallery.map((g, i) => (
                  <li key={g.src} className={i === 0 ? "col-span-2" : ""}>
                    <figure className="photo-frame relative overflow-hidden rounded-3xl">
                      <Image src={g.src} alt={g.alt} width={1536} height={1024} sizes="(min-width: 1024px) 40vw, 100vw" className={i === 0 ? "aspect-[16/9] w-full object-cover" : "aspect-[4/3] w-full object-cover"} />
                    </figure>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>

        <FaqList faqs={p.faqs} />

        <section aria-labelledby="outros-title" className="px-5 pb-16 md:px-10 md:pb-24">
          <div className="mx-auto max-w-[1400px]">
            <h2 id="outros-title" className="font-display text-2xl font-bold md:text-3xl">
              Outros serviços
            </h2>
            <ul className="mt-6 flex flex-wrap gap-3">
              {related.map((s) => (
                <li key={s.slug}>
                  <Link href={s.path} className="chip inline-flex min-h-11 items-center rounded-full px-5 py-2 text-sm font-semibold hover:border-coal">
                    {s.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <CtaBand primary={p.bookable ? { href: `${p.path}#pacotes`, label: "Ver pacotes" } : { href: "/contactos", label: "Contactar a equipa" }} whatsapp={p.whatsappText} />
      </div>
    </SiteShell>
  );
}
