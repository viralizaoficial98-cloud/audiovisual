import { whatsappLink } from "@/lib/whatsapp";
import { IconWhatsApp } from "@/components/ui/Icons";
import Link from "next/link";

/** Faixa final de conversão: reserva + WhatsApp. */
export function CtaBand({ title = "Pronto para avançar?", text = "Escolha um pacote ou fale directamente com a equipa pelo WhatsApp.", primary, whatsapp = "Olá, VIRALIZA! Vim pelo site e gostaria de mais informações." }: { title?: string; text?: string; primary: { href: string; label: string }; whatsapp?: string }) {
  return (
    <section aria-label="Contacto" className="px-5 pb-20 md:px-10 md:pb-28">
      <div className="cta-band mx-auto flex max-w-[1400px] flex-col items-start gap-8 rounded-[2rem] p-8 md:flex-row md:items-center md:justify-between md:p-14">
        <div>
          <h2 className="font-display text-3xl leading-tight font-bold md:text-5xl">{title}</h2>
          <p className="mt-3 max-w-xl text-white/80 md:text-lg">{text}</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Link href={primary.href} className="btn-primary">
            {primary.label}
          </Link>
          <a href={whatsappLink(whatsapp)} target="_blank" rel="noopener noreferrer" className="btn-wa">
            <IconWhatsApp /> WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
