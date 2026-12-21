import type { Faq } from "@/content/pages";
import { SectionHeading } from "@/components/ui/Reveal";

export function FaqList({ faqs, id = "faq" }: { faqs: Faq[]; id?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="px-5 py-16 md:px-10 md:py-24">
      <div className="mx-auto max-w-4xl">
        <SectionHeading eyebrow="Perguntas frequentes" title={<span id={`${id}-title`}>TIRE AS SUAS <span className="mark-gold">DÚVIDAS.</span></span>} />
        <div className="space-y-3">
          {faqs.map((f) => (
            <details key={f.q} className="faq card group rounded-2xl">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold md:px-6 md:text-lg">
                {f.q}
                <span aria-hidden className="faq-plus">+</span>
              </summary>
              <p className="text-muted px-5 pb-5 leading-relaxed md:px-6">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
