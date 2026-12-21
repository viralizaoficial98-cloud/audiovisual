import { findOffer, serviceNames, type BookableService } from "@/content/offers";
import { formatDatePt, formatKz } from "./format";
import { isEmail, isFutureOrToday, isPhone, type Errors } from "./validation";
import { buildMessage } from "./whatsapp";

export type ReservationData = { offerId: string; name: string; phone: string; email: string; date: string; time: string; notes: string };

export const emptyReservation = (offerId = ""): ReservationData => ({ offerId, name: "", phone: "", email: "", date: "", time: "", notes: "" });

export function validateReservation(d: ReservationData): Errors<keyof ReservationData> {
  const e: Errors<keyof ReservationData> = {};
  if (!d.offerId) e.offerId = "Escolha o pacote.";
  if (d.name.trim().length < 3) e.name = "Indique o seu nome completo.";
  if (!isPhone(d.phone)) e.phone = "Indique um número de telefone/WhatsApp válido.";
  if (d.email.trim() && !isEmail(d.email)) e.email = "O e-mail não parece válido.";
  if (!d.date) e.date = "Escolha a data pretendida.";
  else if (!isFutureOrToday(d.date)) e.date = "A data não pode estar no passado.";
  if (!/^\d{2}:\d{2}$/.test(d.time)) e.time = "Escolha a hora pretendida.";
  return e;
}

/**
 * Mensagem de WhatsApp do pedido de reserva. É sempre um PEDIDO: nada fica reservado
 * até a equipa comercial confirmar a disponibilidade.
 */
export function reservationMessage(service: BookableService, d: ReservationData): string {
  const offer = findOffer(service, d.offerId);
  return buildMessage(
    `Pedido de reserva — ${serviceNames[service]}`,
    [
      ["Serviço", serviceNames[service]],
      ["Pacote", offer?.name],
      ["Incluído", offer?.quantity],
      ["Preço", offer ? formatKz(offer.price) : ""],
      ["Nome", d.name],
      ["Telefone/WhatsApp", d.phone],
      ["E-mail", d.email],
      ["Data pretendida", d.date ? formatDatePt(d.date) : ""],
      ["Hora pretendida", d.time],
      ["Observações", d.notes],
    ],
    "Este é um pedido de reserva: aguardo a confirmação da disponibilidade pela equipa Viraliza. Obrigado!",
  );
}
