import Image from "next/image";
import Link from "next/link";
import { moreServices, nav, site } from "@/config/site";
import { whatsappLink } from "@/lib/whatsapp";
import { IconWhatsApp } from "@/components/ui/Icons";

export function Footer() {
  return (
    <footer className="site-footer border-t border-[#252525]/10 px-5 pt-16 pb-10 md:px-10">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-10 md:flex-row md:items-start md:justify-between">
        <div>
          <span className="footer-logo inline-flex rounded-2xl px-5 py-3.5">
            <Image src="/brand/viraliza-logo.png" alt="VIRALIZA" width={1162} height={248} className="h-6 w-auto" />
          </span>
          <p className="mt-4 text-muted max-w-sm text-sm">{site.tagline} Estúdio de podcast e produção audiovisual em Luanda, Angola.</p>
        </div>
        <nav aria-label="Rodapé" className="grid grid-cols-2 gap-x-10 gap-y-8 text-sm sm:gap-x-16">
          <ul className="text-soft space-y-3">
            {nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="inline-flex min-h-6 hover:text-gold-deep hover:underline">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="text-soft space-y-3">
            <li className="text-faint text-[11px] font-semibold tracking-[0.2em] uppercase">Serviços</li>
            <li>
              <Link href="/podcast#pacotes" className="hover:text-gold-deep hover:underline">
                Reservar podcast
              </Link>
            </li>
            <li>
              <Link href="/fotografia#pacotes" className="hover:text-gold-deep hover:underline">
                Reservar sessão de fotografia
              </Link>
            </li>
            {moreServices.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="hover:text-gold-deep hover:underline">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="text-soft text-sm">
          <a href={`mailto:${site.email}`} className="block hover:text-gold-deep hover:underline">
            {site.email}
          </a>
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="mt-2 flex items-center gap-2 hover:text-gold-deep hover:underline">
            <IconWhatsApp size={16} /> {site.whatsapp.display}
          </a>
          <a href={site.institutionalUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block hover:text-gold-deep hover:underline">
            {site.institutionalLabel}
          </a>
        </div>
      </div>
      <p className="mx-auto mt-14 max-w-[1400px] text-faint border-t border-[#252525]/10 pt-6 text-xs">
        © {new Date().getFullYear()} Viraliza — Audiovisual &amp; Podcast. Angola. Imagens do estúdio: visualizações conceptuais.
      </p>
    </footer>
  );
}
