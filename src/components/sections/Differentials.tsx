import { IconCheck } from "@/components/ui/Icons";
import { Reveal, SectionHeading } from "@/components/ui/Reveal";

const items = [
  { t: "Equipamento profissional", d: "Captação em 4K, painéis LED, softboxes, ring light e áudio dedicado, operados pela nossa equipa." },
  { t: "Estúdio em Luanda", d: "Sala de podcast e estúdio preparados para vídeo, fotografia e entrevistas." },
  { t: "Edição incluída nos pacotes", d: "Os pacotes de vídeo e as sessões de fotografia incluem edição profissional no preço." },
  { t: "Preços claros", d: "Valores fixos por pacote — de 25.000 Kz (fotografia) a 400.000 Kz (vídeo)." },
  { t: "Reserva simples", d: "Escolha o pacote, envie o pedido pelo WhatsApp e a equipa confirma a disponibilidade." },
  { t: "Do estúdio ao evento", d: "Também cobrimos eventos corporativos e transmissões ao vivo, com proposta à medida." },
];

export function Differentials() {
  return (
    <section aria-labelledby="diferenciais-title" className="px-5 py-20 md:px-10 md:py-32">
      <div className="mx-auto max-w-[1400px]">
        <SectionHeading eyebrow="Porquê a Viraliza" title={<span id="diferenciais-title">TUDO O QUE PRECISA <span className="mark-gold">NUM SÓ LUGAR.</span></span>} />
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it, i) => (
            <Reveal as="li" key={it.t} delay={(i % 3) * 80} className="h-full">
              <div className="card flex h-full gap-4 p-6">
                <span className="benefit-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                  <IconCheck size={20} />
                </span>
                <div>
                  <h3 className="font-display text-lg font-semibold">{it.t}</h3>
                  <p className="text-muted mt-2 text-sm leading-relaxed">{it.d}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
