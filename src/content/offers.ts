/**
 * Ofertas reserváveis (uma lista única por serviço). Os preços vêm de pricing.ts e photography.ts —
 * nada é inventado aqui. Usado pelas páginas de serviço, pelo formulário e pela mensagem de WhatsApp.
 */
import { PACKAGE_INCLUDES, editPackages, rawRecording } from "./pricing";
import { PHOTO_INCLUDES, photoPackages } from "./photography";

export type BookableService = "estudio" | "podcast" | "fotografia";

export type Offer = {
  id: string;
  service: BookableService;
  /** nome curto, usado nos botões e no resumo */
  name: string;
  price: number;
  /** "pacote" = preço fixo; "hora" = gravação bruta por hora */
  kind: "pacote" | "hora";
  includes: string[];
  featured?: boolean;
  /** descrição da quantidade, ex.: "3 vídeos editados" */
  quantity: string;
};

export const serviceNames: Record<BookableService, string> = {
  estudio: "Estúdio e gravação de vídeo",
  podcast: "Gravação de podcast",
  fotografia: "Sessão fotográfica no estúdio",
};

const videoOffers = (service: "estudio" | "podcast"): Offer[] => [
  ...rawRecording
    .filter((r) => !r.extra)
    .map<Offer>((r) => ({
      id: r.id,
      service,
      name: `Gravação bruta — ${r.hours} ${r.hours === 1 ? "hora" : "horas"}`,
      price: r.price,
      kind: "hora",
      includes: ["Gravação bruta no estúdio", "Sem edição de vídeo"],
      quantity: `${r.hours} ${r.hours === 1 ? "hora" : "horas"} de gravação`,
    })),
  ...editPackages.map<Offer>((p) => ({
    id: p.id,
    service,
    name: p.name,
    price: p.price,
    kind: "pacote",
    includes: PACKAGE_INCLUDES(p.videos),
    featured: p.featured,
    quantity: `${p.videos} vídeos editados`,
  })),
];

export const offersByService: Record<BookableService, Offer[]> = {
  estudio: videoOffers("estudio"),
  podcast: videoOffers("podcast"),
  fotografia: photoPackages.map<Offer>((p) => ({
    id: p.id,
    service: "fotografia",
    name: p.name,
    price: p.price,
    kind: "pacote",
    includes: PHOTO_INCLUDES(p.photos),
    featured: p.featured,
    quantity: `${p.photos} fotografias editadas`,
  })),
};

export const findOffer = (service: BookableService, id: string | null | undefined) => offersByService[service].find((o) => o.id === id);
