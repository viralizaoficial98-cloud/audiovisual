"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { findOffer, offersByService, serviceNames, type BookableService } from "@/content/offers";
import { PACKAGE_CONDITIONS, RAW_DISCLAIMER, RAW_NOTE, rawRecording } from "@/content/pricing";
import { PHOTO_NOTES } from "@/content/photography";
import { formatKz } from "@/lib/format";
import { emptyReservation, reservationMessage, validateReservation, type ReservationData } from "@/lib/reservation";
import { todayIso, type Errors } from "@/lib/validation";
import { openExternal, whatsappLink } from "@/lib/whatsapp";
import { SelectField, TextArea, TextField } from "@/components/forms/Field";
import { IconInfo, IconMic, IconPhoto, IconCut, IconWhatsApp } from "@/components/ui/Icons";
import { PackageCard } from "@/components/ui/PackageCard";
import { Reveal } from "@/components/ui/Reveal";

const PARAM = "pacote";

/**
 * Pacotes + pedido de reserva de uma página de serviço. O formulário só aparece depois de o
 * cliente escolher um pacote (botão "Reservar" ou ?pacote=<id> no endereço, vindo da página
 * inicial). O pedido é enviado por WhatsApp e NUNCA é apresentado como confirmado.
 */
export function ServiceBooking({ service }: { service: BookableService }) {
  const offers = offersByService[service];
  const [offerId, setOfferId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const setParam = (id: string | null) => {
    const u = new URL(window.location.href);
    if (id) u.searchParams.set(PARAM, id);
    else u.searchParams.delete(PARAM);
    window.history.replaceState(window.history.state, "", `${u.pathname}${u.search}${u.hash}`);
  };

  const choose = useCallback((id: string) => {
    setOfferId(id);
    setParam(id);
  }, []);

  // pacote vindo do endereço (?pacote=profissional) — também ao carregar / recarregar
  useEffect(() => {
    const read = () => {
      const id = new URLSearchParams(window.location.search).get(PARAM);
      setOfferId(findOffer(service, id) ? id : null);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [service]);

  // leva o cliente ao formulário quando um pacote é seleccionado
  useEffect(() => {
    if (!offerId) return;
    const t = window.setTimeout(() => {
      const f = formRef.current;
      if (!f) return;
      f.scrollIntoView({ behavior: "smooth", block: "start" });
      f.querySelector<HTMLElement>('[name="name"]')?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(t);
  }, [offerId]);

  const isPhoto = service === "fotografia";
  const packs = offers.filter((o) => o.kind === "pacote");

  return (
    <>
      <section id="pacotes" aria-labelledby="pacotes-title" className="scroll-mt-20 px-5 py-16 md:px-10 md:py-24">
        <div className="mx-auto max-w-[1400px]">
          <Reveal className="mb-10 max-w-3xl">
            <p className="eyebrow mb-5">
              <span className="h-px w-8 bg-brand" aria-hidden />
              Pacotes e preços
            </p>
            <h2 id="pacotes-title" className="section-title">
              {isPhoto ? (
                <>
                  ESCOLHA O NÚMERO DE <span className="mark-gold">FOTOGRAFIAS.</span>
                </>
              ) : (
                <>
                  ESCOLHA COMO QUER <span className="mark-gold">GRAVAR.</span>
                </>
              )}
            </h2>
          </Reveal>

          {!isPhoto && (
            <Reveal className="mb-14 md:mb-20">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h3 className="font-display text-2xl font-bold tracking-tight md:text-4xl">Gravação bruta</h3>
                  <p className="text-muted mt-2 max-w-xl">Gravação profissional no estúdio, sem edição de vídeo.</p>
                </div>
                <span className="pill-tag">
                  <IconMic size={16} /> Sem edição
                </span>
              </div>
              <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                <table className="price-table w-full text-left">
                  <caption className="sr-only">Preços da gravação bruta no estúdio</caption>
                  <thead>
                    <tr>
                      <th scope="col">Serviço</th>
                      <th scope="col" className="text-right">Preço</th>
                      <th scope="col" className="hidden w-48 sm:table-cell">
                        <span className="sr-only">Acção</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rawRecording.map((r) => (
                      <tr key={r.id}>
                        <th scope="row" className="font-medium">
                          {r.label}
                          {r.extra && <span className="text-muted block text-xs font-normal">acresce a qualquer duração</span>}
                          {!r.extra && (
                            <button type="button" className="btn-reserve mt-3 whitespace-nowrap sm:hidden" onClick={() => choose(r.id)}>
                              Reservar {r.hours} {r.hours === 1 ? "hora" : "horas"}
                            </button>
                          )}
                        </th>
                        <td className="text-right font-display text-lg font-bold whitespace-nowrap sm:text-xl md:text-2xl">{formatKz(r.price)}</td>
                        <td className="hidden text-right sm:table-cell">
                          {!r.extra && (
                            <button type="button" className="btn-reserve" onClick={() => choose(r.id)} aria-label={`Reservar ${r.label}`}>
                              Reservar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
              <div className="notice mt-5 flex gap-3 rounded-2xl p-5" role="note">
                <IconInfo size={20} className="mt-0.5 shrink-0" />
                <div className="text-sm leading-relaxed">
                  <p className="font-semibold">{RAW_DISCLAIMER}</p>
                  <p className="text-muted mt-1">{RAW_NOTE}</p>
                </div>
              </div>
            </Reveal>
          )}

          {!isPhoto && (
            <Reveal className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl font-bold tracking-tight md:text-4xl">Gravação + edição profissional</h3>
                <p className="text-muted mt-2 max-w-xl">Gravamos e editamos por si. Recebe os vídeos prontos a publicar.</p>
              </div>
              <span className="pill-tag">
                <IconCut size={16} /> Com edição
              </span>
            </Reveal>
          )}

          <ul className={isPhoto ? "grid gap-5 sm:grid-cols-2 lg:grid-cols-3" : "grid gap-5 sm:grid-cols-2 xl:grid-cols-4"} data-grid={service}>
            {packs.map((p, i) => (
              <PackageCard
                key={p.id}
                name={p.name}
                price={p.price}
                featured={p.featured}
                icon={isPhoto ? "photo" : "video"}
                includes={isPhoto ? [`${p.quantity} (2.500 Kz cada)`, ...p.includes.slice(1)] : p.includes}
                cta={isPhoto ? "Reservar sessão" : `Reservar ${p.name.replace("Pacote ", "")}`}
                ctaLabel={isPhoto ? `Reservar sessão — ${p.name}` : undefined}
                onReserve={() => choose(p.id)}
                delay={i * 90}
                level={isPhoto ? 3 : 4}
              />
            ))}
          </ul>

          {isPhoto ? (
            <div className="notice mt-8 rounded-2xl p-5 text-sm font-medium" role="note">
              <ul className="space-y-1.5">
                {PHOTO_NOTES.map((n) => (
                  <li key={n} className="flex gap-2.5">
                    <IconPhoto size={18} className="mt-0.5 shrink-0" /> {n}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-muted mt-6 flex items-start gap-2 text-sm">
              <IconInfo size={18} className="mt-0.5 shrink-0" />
              {PACKAGE_CONDITIONS}
            </p>
          )}
        </div>
      </section>

      {offerId && (
        <section id="reserva" aria-label="Pedido de reserva" className="scroll-mt-20 px-5 pb-16 md:px-10 md:pb-24">
          <div className="mx-auto max-w-4xl">
            <ReservationForm
              key={service}
              service={service}
              offerId={offerId}
              formRef={formRef}
              onOffer={(id) => choose(id)}
              onCancel={() => {
                setOfferId(null);
                setParam(null);
                document.getElementById("pacotes")?.scrollIntoView({ behavior: "smooth" });
              }}
            />
          </div>
        </section>
      )}
    </>
  );
}

function ReservationForm({ service, offerId, formRef, onOffer, onCancel }: { service: BookableService; offerId: string; formRef: React.RefObject<HTMLFormElement | null>; onOffer: (id: string) => void; onCancel: () => void }) {
  const [d, setD] = useState<ReservationData>(emptyReservation(offerId));
  const [errors, setErrors] = useState<Errors<keyof ReservationData>>({});
  const [sent, setSent] = useState<string | null>(null);
  const offer = findOffer(service, offerId);
  const options = offersByService[service];

  const set = <K extends keyof ReservationData>(k: K, v: ReservationData[K]) => {
    setD((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = { ...d, offerId };
    const errs = validateReservation(data);
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) {
      e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    const link = whatsappLink(reservationMessage(service, data));
    openExternal(link);
    setSent(link);
  };

  if (!offer) return null;
  return (
    <form ref={formRef} onSubmit={submit} noValidate className="card relative p-6 md:p-8" aria-labelledby="reserva-form-title" data-testid="reservation-form">
      <h3 id="reserva-form-title" className="font-display text-xl font-semibold md:text-2xl">
        Pedido de reserva
      </h3>
      <p className="text-muted mt-2 text-sm">Preencha os dados e envie o pedido pelo WhatsApp. A equipa Viraliza confirma a disponibilidade consigo.</p>

      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <span className="field-label">Serviço</span>
          <p className="font-semibold" data-testid="service-name">
            {serviceNames[service]}
          </p>
        </div>
        <SelectField
          label="Pacote seleccionado"
          name="offerId"
          options={options.map((o) => o.id)}
          optionLabels={Object.fromEntries(options.map((o) => [o.id, `${o.name} — ${formatKz(o.price)}`]))}
          value={offerId}
          onChange={(v) => {
            set("offerId", v);
            onOffer(v);
          }}
          error={errors.offerId}
          className="sm:col-span-2"
        />
        <TextField label="Nome completo" name="name" autoComplete="name" required value={d.name} onChange={(e) => set("name", e.target.value)} error={errors.name} className="sm:col-span-2" />
        <TextField label="Telefone / WhatsApp" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="9XX XXX XXX" required value={d.phone} onChange={(e) => set("phone", e.target.value)} error={errors.phone} />
        <TextField label="E-mail" name="email" type="email" optional autoComplete="email" value={d.email} onChange={(e) => set("email", e.target.value)} error={errors.email} />
        <TextField label="Data pretendida" name="date" type="date" min={todayIso()} required value={d.date} onChange={(e) => set("date", e.target.value)} error={errors.date} />
        <TextField label="Hora pretendida" name="time" type="time" step={900} required value={d.time} onChange={(e) => set("time", e.target.value)} error={errors.time} />
        <TextArea label="Observações adicionais" name="notes" optional rows={3} value={d.notes} onChange={(e) => set("notes", e.target.value)} className="sm:col-span-2" placeholder="Necessidades, convidados, detalhes da sessão…" />
      </div>

      {/* resumo do pedido */}
      <div className="booking-summary mt-7 flex flex-col gap-5 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between" data-testid="summary">
        <div aria-live="polite">
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase opacity-70">Resumo do pedido</p>
          <p className="text-muted text-sm font-semibold" data-testid="plan-name">
            {offer.name}
          </p>
          <p className="font-display text-3xl font-bold whitespace-nowrap" data-testid="estimate">
            {formatKz(offer.price)}
          </p>
          <p className="text-muted mt-1 text-xs">{offer.quantity}</p>
        </div>
        <button type="submit" className="btn-wa shrink-0">
          <IconWhatsApp />
          Enviar pedido pelo WhatsApp
        </button>
      </div>

      <p className="text-muted mt-4 text-xs leading-relaxed">
        {service === "fotografia" ? PHOTO_NOTES.join(" ") : offer.kind === "hora" ? RAW_DISCLAIMER : PACKAGE_CONDITIONS} Este formulário envia um <strong>pedido de reserva</strong>, sujeito à confirmação de disponibilidade pela
        equipa Viraliza. Nenhuma data ou horário fica reservado automaticamente.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="text-sm font-semibold underline decoration-brand decoration-2 underline-offset-4" onClick={onCancel}>
          Escolher outro pacote
        </button>
      </div>
      {sent && (
        <p className="booking-sent mt-4 rounded-xl p-4 text-sm" role="status">
          Abrimos o WhatsApp com o seu pedido. <strong>A reserva só fica confirmada quando a equipa Viraliza responder.</strong> Se o WhatsApp não abriu,{" "}
          <a className="font-semibold underline" href={sent} target="_blank" rel="noopener noreferrer">
            clique aqui
          </a>
          .
        </p>
      )}
    </form>
  );
}
