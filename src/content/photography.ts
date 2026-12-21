/**
 * Fotografia — sessões individuais no estúdio.
 * Valores fornecidos pela Viraliza: 2.500 Kz por fotografia editada; sessões a partir de 10 fotografias.
 * A edição está SEMPRE incluída no preço. Não acrescentar prazos, durações ou extras não confirmados.
 */
export type PhotoPackage = { id: string; name: string; photos: number; price: number; featured?: boolean };

export const PHOTO_UNIT_PRICE = 2500;
export const PHOTO_MIN = 10;

export const photoPackages: PhotoPackage[] = [
  { id: "minimo", name: "Pacote Mínimo", photos: 10, price: 10 * PHOTO_UNIT_PRICE },
  { id: "medio", name: "Pacote Médio", photos: 20, price: 20 * PHOTO_UNIT_PRICE, featured: true },
  { id: "maximo", name: "Pacote Máximo", photos: 30, price: 30 * PHOTO_UNIT_PRICE },
];

export const PHOTO_INCLUDES = (photos: number) => [`${photos} fotografias editadas`, "Edição fotográfica incluída no preço", "Sessão individual no estúdio"];

export const PHOTO_NOTES = [
  "Todos os pacotes incluem edição das fotografias.",
  "As sessões começam a partir de 10 fotografias.",
  "A edição já está incluída no preço de 2.500 Kz por fotografia.",
];
