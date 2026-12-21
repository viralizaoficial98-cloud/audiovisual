/**
 * Conteúdo das páginas de serviço. Textos baseados no que já existia no site e nos valores
 * fornecidos pela Viraliza. NÃO acrescentar preços, clientes, depoimentos nem condições
 * comerciais que não tenham sido confirmados.
 */
import { site } from "@/config/site";
import { formatKz } from "@/lib/format";
import type { BookableService } from "./offers";
import { RAW_HOURLY } from "./pricing";
import { PHOTO_UNIT_PRICE, PHOTO_MIN } from "./photography";

export type Faq = { q: string; a: string };
export type Benefit = { title: string; text: string };

export type ServicePage = {
  slug: string;
  path: string;
  /** nome curto, usado em menus, cartões e breadcrumbs */
  name: string;
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  heroTitle: string;
  heroText: string;
  heroImage: string;
  heroAlt: string;
  intro: string;
  benefits: Benefit[];
  items: string[];
  includes: string[];
  faqs: Faq[];
  /** com preços e reserva por pacote */
  bookable?: BookableService;
  /** serviço para o pedido de orçamento (páginas sem tabela de preços) */
  quoteService?: string;
  quoteKind?: "evento" | "servico";
  /** "a partir de" para os cartões */
  from?: { price: number; unit: string };
  whatsappText: string;
  /** imagens adicionais do estúdio */
  gallery: Array<{ src: string; alt: string }>;
};

const CONCEITO = "(visualização conceptual)";

const faqReserva: Faq = {
  q: "Como faço a reserva?",
  a: "Escolha o pacote, preencha os seus dados e envie o pedido pelo WhatsApp. A equipa Viraliza responde para confirmar a disponibilidade — a reserva só fica confirmada depois dessa resposta.",
};
const faqPrecos: Faq = {
  q: "Os valores apresentados são finais?",
  a: "Os valores são os preços dos pacotes indicados. Outras condições comerciais são confirmadas pela equipa antes da reserva.",
};
const faqLocal: Faq = { q: "Onde fica o estúdio?", a: "Em Luanda, Angola. Os detalhes de localização e acesso são enviados pela equipa ao confirmar a sua reserva." };

export const estudio: ServicePage = {
  slug: "estudio",
  path: "/estudio",
  name: "Estúdio",
  metaTitle: "Estúdio profissional para gravação de vídeo em Luanda",
  metaDescription: `Grave vídeo no estúdio Viraliza em Luanda: gravação bruta a partir de ${formatKz(RAW_HOURLY)}/hora ou pacotes de gravação com edição profissional. Reserve online.`,
  eyebrow: "Estúdio · Luanda",
  heroTitle: "Estúdio profissional para gravar o seu vídeo",
  heroText: "Câmaras 4K, iluminação de estúdio e áudio dedicado. Grave por hora ou escolha um pacote com edição incluída.",
  heroImage: "/images/estudio-completo.webp",
  heroAlt: `Área de gravação e recepção do estúdio Viraliza ${CONCEITO}`,
  intro: "Um espaço preparado para vídeo: captação em 4K, painéis LED, softboxes e ring light, e equipa que opera o equipamento por si.",
  benefits: [
    { title: "Captação em 4K", text: "Equipamento profissional de captação, montado e operado pela equipa Viraliza." },
    { title: "Iluminação de estúdio", text: "Painéis LED, softboxes e ring light para uma imagem consistente." },
    { title: "Áudio dedicado", text: "Captação de áudio profissional para voz clara em cada gravação." },
    { title: "Preços claros", text: "Gravação bruta por hora ou pacotes com preço fixo e edição profissional." },
  ],
  items: ["Vídeos institucionais", "Conteúdo para redes sociais", "Entrevistas e depoimentos", "Formações e apresentações"],
  includes: ["Gravação pela equipa Viraliza", "Edição profissional (nos pacotes)", "Entrega dos vídeos editados (nos pacotes)"],
  faqs: [
    faqReserva,
    { q: "A edição está incluída?", a: "Nos pacotes, sim: a gravação é feita pela equipa Viraliza e inclui edição profissional e a entrega do número de vídeos indicado. A gravação bruta não inclui edição, montagem, pós-produção nem finalização." },
    { q: "Posso gravar mais horas?", a: `Sim. A hora adicional custa ${formatKz(RAW_HOURLY)} e acresce a qualquer duração.` },
    { q: "Qual a duração dos vídeos, revisões e prazos de entrega?", a: "São condições confirmadas pela equipa comercial antes da reserva." },
    faqLocal,
  ],
  bookable: "estudio",
  from: { price: RAW_HOURLY, unit: "/ hora" },
  whatsappText: "Olá, VIRALIZA! Gostaria de informações sobre gravação de vídeo no estúdio.",
  gallery: [
    { src: "/images/camera/parte3-montada.webp", alt: `Equipamento de filmagem 4K ${CONCEITO}` },
    { src: "/images/iluminacao/parte2-montada.webp", alt: `Iluminação profissional do estúdio ${CONCEITO}` },
    { src: "/images/estudio-recepcao.webp", alt: `Mesa de produção e identidade visual do estúdio ${CONCEITO}` },
  ],
};

export const podcast: ServicePage = {
  slug: "podcast",
  path: "/podcast",
  name: "Podcast",
  metaTitle: "Aluguer de sala de podcast em Luanda",
  metaDescription: "Sala de podcast em Luanda a partir de 40.000 Kz/hora. Grave em áudio e vídeo com equipa profissional e escolha pacotes com edição incluída.",
  eyebrow: "Sala de podcast · Luanda",
  heroTitle: "O seu podcast merece um estúdio profissional",
  heroText: "Grave entrevistas, conversas e programas num ambiente preparado, a partir de 40.000 Kz por hora.",
  heroImage: "/images/estudio-podcast.webp",
  heroAlt: `Sala de podcast Viraliza com duas cadeiras, microfones, câmaras e iluminação ${CONCEITO}`,
  intro: "Grave o seu podcast num ambiente profissional, preparado para entrevistas, conversas, programas e criação de conteúdos audiovisuais.",
  benefits: [
    { title: "Set para duas pessoas", text: "Sala de podcast com microfones, câmaras e iluminação de estúdio." },
    { title: "Multicâmara", text: "Produção multicâmara para podcasts em vídeo." },
    { title: "Áudio profissional", text: "Captação de áudio dedicada para uma voz clara e consistente." },
    { title: "Com ou sem edição", text: "Alugue a sala por hora ou escolha um pacote com edição profissional." },
  ],
  items: ["Gravação de podcasts", "Podcasts em vídeo", "Entrevistas", "Produção multicâmara", "Captação de áudio profissional", "Edição e pós-produção"],
  includes: ["Gravação pela equipa Viraliza", "Edição profissional (nos pacotes)", "Entrega dos vídeos editados (nos pacotes)"],
  faqs: [
    faqReserva,
    { q: "Quanto custa gravar um podcast?", a: "A gravação bruta custa 40.000 Kz por hora (1 hora 40.000 Kz, 2 horas 80.000 Kz, 3 horas 120.000 Kz). Há também pacotes de gravação com edição profissional, de 100.000 a 400.000 Kz." },
    { q: "A gravação bruta inclui edição?", a: "Não. Os valores da gravação bruta incluem apenas a gravação no estúdio, sem edição, montagem, pós-produção ou finalização pela equipa Viraliza." },
    { q: "Posso gravar em vídeo e em áudio?", a: "Sim. A sala está preparada para podcasts em áudio e em vídeo." },
    { q: "Qual a duração dos vídeos, revisões e prazos de entrega?", a: "São condições confirmadas pela equipa comercial antes da reserva." },
    faqLocal,
  ],
  bookable: "podcast",
  from: { price: RAW_HOURLY, unit: "/ hora" },
  whatsappText: "Olá, VIRALIZA! Gostaria de informações sobre a sala de podcast.",
  gallery: [
    { src: "/images/estudio-completo.webp", alt: `Área de gravação e recepção ${CONCEITO}` },
    { src: "/images/camera/parte3-montada.webp", alt: `Equipamento de filmagem ${CONCEITO}` },
    { src: "/images/iluminacao/parte2-montada.webp", alt: `Iluminação profissional ${CONCEITO}` },
  ],
};

export const fotografia: ServicePage = {
  slug: "fotografia",
  path: "/fotografia",
  name: "Fotografia",
  metaTitle: "Sessões fotográficas profissionais no estúdio em Luanda",
  metaDescription: `Sessões fotográficas individuais no estúdio Viraliza, em Luanda: a partir de ${PHOTO_MIN} fotografias editadas a ${formatKz(PHOTO_UNIT_PRICE)} cada. Edição incluída. Reserve online.`,
  eyebrow: "Fotografia · Estúdio",
  heroTitle: "Sessões fotográficas profissionais no estúdio",
  heroText: `Fotografias editadas a ${formatKz(PHOTO_UNIT_PRICE)} cada, com edição incluída. Sessões a partir de ${PHOTO_MIN} fotografias.`,
  heroImage: "/images/iluminacao/parte2-montada.webp",
  heroAlt: `Iluminação profissional do estúdio de fotografia Viraliza ${CONCEITO}`,
  intro: "Imagens com direcção, luz controlada e tratamento profissional. Escolha quantas fotografias quer e receba-as já editadas.",
  benefits: [
    { title: "Edição incluída", text: "Todos os pacotes incluem edição das fotografias — já está no preço." },
    { title: "Luz controlada", text: "Painéis LED, softboxes e ring light para resultados consistentes." },
    { title: "Preço por fotografia", text: `${formatKz(PHOTO_UNIT_PRICE)} por fotografia editada, sem surpresas.` },
    { title: "Sessão individual", text: "Sessões no estúdio, a partir de 10 fotografias." },
  ],
  items: ["Retratos profissionais", "Fotografia corporativa", "Fotografia de produtos", "Fotografia publicitária"],
  includes: ["Sessão individual no estúdio", "Edição fotográfica", "Entrega das fotografias editadas"],
  faqs: [
    faqReserva,
    { q: "A edição das fotografias está incluída?", a: "Sim. Todos os pacotes incluem edição das fotografias e a edição já está incluída no preço de 2.500 Kz por fotografia." },
    { q: "Qual o mínimo de fotografias?", a: "As sessões começam a partir de 10 fotografias (Pacote Mínimo, 25.000 Kz). Há também os pacotes de 20 fotografias (50.000 Kz) e 30 fotografias (75.000 Kz)." },
    { q: "Prazos de entrega e outras condições?", a: "São confirmados pela equipa comercial antes da sessão." },
    faqLocal,
  ],
  bookable: "fotografia",
  from: { price: PHOTO_MIN * PHOTO_UNIT_PRICE, unit: `· ${PHOTO_MIN} fotografias` },
  whatsappText: "Olá, VIRALIZA! Gostaria de informações sobre as sessões fotográficas no estúdio.",
  gallery: [
    { src: "/images/estudio-kit.webp", alt: `Equipamento do estúdio ${CONCEITO}` },
    { src: "/images/camera/parte3-montada.webp", alt: `Equipamento de captação ${CONCEITO}` },
    { src: "/images/estudio-recepcao.webp", alt: `Mesa de produção e identidade visual ${CONCEITO}` },
  ],
};

export const cobertura: ServicePage = {
  slug: "cobertura",
  path: "/cobertura",
  name: "Cobertura",
  metaTitle: "Cobertura audiovisual de eventos corporativos em Angola",
  metaDescription: "Cobertura audiovisual de conferências, seminários, lançamentos e eventos empresariais em Angola: fotografia, vídeo, multicâmara e streaming. Peça a sua proposta.",
  eyebrow: "Eventos corporativos",
  heroTitle: "O seu evento merece ser eternizado",
  heroText: "Registo completo de eventos empresariais, com equipa e equipamento profissional. Peça uma proposta adaptada ao seu evento.",
  heroImage: "/images/recepcao-showcase.webp",
  heroAlt: `Área de recepção da Viraliza ${CONCEITO}`,
  intro: "Cobrimos conferências, seminários, congressos, workshops, lançamentos e cerimónias institucionais. Os valores dependem do âmbito do evento — respondemos com uma proposta.",
  benefits: [
    { title: "Equipa profissional", text: "Equipa e equipamento profissional para o registo completo do evento." },
    { title: "Foto e vídeo", text: "Fotografia de eventos, videografia e captação multicâmara." },
    { title: "Para quem não está na sala", text: "Streaming e transmissão ao vivo para plataformas digitais." },
    { title: "Proposta à medida", text: "Cada evento é diferente: recebe uma proposta adaptada ao seu âmbito." },
  ],
  items: ["Conferências", "Seminários", "Congressos", "Workshops", "Lançamentos de produtos", "Eventos empresariais", "Cerimónias institucionais", "Reuniões e apresentações corporativas"],
  includes: ["Fotografia de eventos", "Videografia", "Captação multicâmara", "Entrevistas", "Streaming", "Aftermovie / vídeo de resumo"],
  faqs: [
    { q: "Quanto custa a cobertura de um evento?", a: "O valor depende do âmbito do evento (duração, equipa, entregáveis). Peça uma proposta e respondemos com um orçamento adaptado." },
    { q: "O que posso pedir?", a: "Fotografia de eventos, videografia, captação multicâmara, entrevistas, streaming, aftermovie, vídeo de resumo e conteúdo para comunicação institucional." },
    { q: "Como peço a proposta?", a: "Clique em “Pedir proposta”, descreva o evento e envie pelo WhatsApp ou e-mail. A equipa responde com a proposta." },
  ],
  quoteService: "Cobertura de Eventos Corporativos",
  quoteKind: "evento",
  whatsappText: "Olá, VIRALIZA! Gostaria de uma proposta para a cobertura de um evento.",
  gallery: [
    { src: "/images/estudio-recepcao.webp", alt: `Produção ao vivo e identidade visual ${CONCEITO}` },
    { src: "/images/camera/parte3-montada.webp", alt: `Equipamento de filmagem ${CONCEITO}` },
    { src: "/images/estudio-kit.webp", alt: `Equipamento do estúdio ${CONCEITO}` },
  ],
};

export const producaoVideo: ServicePage = {
  slug: "producao-video",
  path: "/producao-video",
  name: "Produção de vídeo",
  metaTitle: "Produção de vídeo institucional e publicitário em Luanda",
  metaDescription: "Do guião à entrega final: vídeos institucionais, publicitários, promocionais, entrevistas e conteúdos para redes sociais em Angola. Peça o seu orçamento.",
  eyebrow: "Produção de vídeo",
  heroTitle: "Vídeos que comunicam a sua marca com clareza",
  heroText: "Do guião à entrega final. Peça um orçamento adaptado ao seu projecto.",
  heroImage: "/images/estudio-kit.webp",
  heroAlt: `Equipamento de produção de vídeo do estúdio ${CONCEITO}`,
  intro: "Produzimos vídeos para empresas e instituições que precisam de comunicar com qualidade profissional.",
  benefits: [
    { title: "Processo claro", text: "Briefing, planeamento, execução e entrega." },
    { title: "Equipa e equipamento", text: "Captação 4K, iluminação e áudio profissionais." },
    { title: "Vários formatos", text: "Institucional, publicitário, promocional, documental e redes sociais." },
    { title: "Orçamento à medida", text: "Os valores dependem do âmbito do projecto." },
  ],
  items: ["Vídeos institucionais", "Vídeos publicitários", "Vídeos promocionais", "Entrevistas", "Depoimentos", "Documentários empresariais", "Conteúdos para redes sociais"],
  includes: ["Briefing e planeamento", "Captação pela equipa Viraliza", "Edição e entrega nos formatos certos"],
  faqs: [
    { q: "Quanto custa um vídeo?", a: "Depende do âmbito do projecto. Peça um orçamento e respondemos com uma proposta adaptada." },
    { q: "Como é o processo?", a: "Briefing, planeamento (equipa, equipamento, guião e calendário), execução e entrega." },
    { q: "Posso gravar no vosso estúdio?", a: "Sim. Veja a página do Estúdio, com gravação por hora e pacotes com edição." },
  ],
  quoteService: "Produção de Vídeo",
  quoteKind: "servico",
  whatsappText: "Olá, VIRALIZA! Gostaria de um orçamento para produção de vídeo.",
  gallery: [
    { src: "/images/camera/parte3-montada.webp", alt: `Câmara 4K ${CONCEITO}` },
    { src: "/images/iluminacao/parte2-montada.webp", alt: `Iluminação ${CONCEITO}` },
    { src: "/images/estudio-completo.webp", alt: `Estúdio Viraliza ${CONCEITO}` },
  ],
};

export const transmissao: ServicePage = {
  slug: "transmissao-ao-vivo",
  path: "/transmissao-ao-vivo",
  name: "Transmissão ao vivo",
  metaTitle: "Transmissão ao vivo de eventos e conferências em Angola",
  metaDescription: "Lives corporativas, conferências online, webinars e eventos híbridos com qualidade de produção. Peça o seu orçamento de transmissão ao vivo.",
  eyebrow: "Transmissão ao vivo",
  heroTitle: "Leve o seu evento a quem não está na sala",
  heroText: "Transmissões ao vivo com qualidade de produção. Peça um orçamento.",
  heroImage: "/images/estudio-recepcao.webp",
  heroAlt: `Mesa de produção ao vivo da Viraliza ${CONCEITO}`,
  intro: "Streaming para plataformas digitais, com mesa de produção, multicâmara e equipa técnica.",
  benefits: [
    { title: "Qualidade de produção", text: "Mesa de produção e captação multicâmara." },
    { title: "Vários formatos", text: "Lives, conferências online, webinars e eventos híbridos." },
    { title: "Plataformas digitais", text: "Streaming para as plataformas que utiliza." },
    { title: "Orçamento à medida", text: "Os valores dependem do âmbito do evento." },
  ],
  items: ["Lives corporativas", "Conferências online", "Webinars", "Eventos híbridos", "Streaming para plataformas digitais"],
  includes: ["Equipa técnica", "Captação multicâmara", "Transmissão para a plataforma escolhida"],
  faqs: [
    { q: "Quanto custa uma transmissão?", a: "Depende do âmbito do evento. Peça um orçamento e respondemos com uma proposta adaptada." },
    { q: "Em que plataformas posso transmitir?", a: "Fazemos streaming para plataformas digitais. Indique a plataforma pretendida no pedido." },
    { q: "Pode ser um evento híbrido?", a: "Sim. Trabalhamos eventos presenciais, online e híbridos." },
  ],
  quoteService: "Transmissão ao Vivo",
  quoteKind: "servico",
  whatsappText: "Olá, VIRALIZA! Gostaria de um orçamento para transmissão ao vivo.",
  gallery: [
    { src: "/images/estudio-completo.webp", alt: `Estúdio Viraliza ${CONCEITO}` },
    { src: "/images/camera/parte3-montada.webp", alt: `Câmara ${CONCEITO}` },
    { src: "/images/iluminacao/parte2-montada.webp", alt: `Iluminação ${CONCEITO}` },
  ],
};

export const posProducao: ServicePage = {
  slug: "pos-producao",
  path: "/pos-producao",
  name: "Pós-produção",
  metaTitle: "Edição e pós-produção de vídeo em Luanda",
  metaDescription: "Edição de vídeo, motion graphics, correcção de cor, tratamento de áudio e legendagem. Peça o seu orçamento de pós-produção.",
  eyebrow: "Produção e pós-produção",
  heroTitle: "Edição, cor, som e grafismo para um resultado final cuidado",
  heroText: "Entregue-nos o seu material ou grave connosco. Peça um orçamento.",
  heroImage: "/images/estudio-montagem.webp",
  heroAlt: `Montagem do estúdio de produção ${CONCEITO}`,
  intro: "Pós-produção completa para vídeos e conteúdos digitais.",
  benefits: [
    { title: "Edição profissional", text: "Edição de vídeo com acabamento cuidado." },
    { title: "Imagem e som", text: "Correcção de cor, tratamento de imagem e de áudio." },
    { title: "Grafismo", text: "Motion graphics e animações." },
    { title: "Legendagem", text: "Legendas para chegar a mais pessoas." },
  ],
  items: ["Edição de vídeo", "Motion graphics", "Animações", "Tratamento de imagem", "Correcção de cor", "Tratamento de áudio", "Legendagem", "Produção de conteúdos digitais"],
  includes: ["Edição de vídeo", "Tratamento de imagem e áudio", "Entrega nos formatos certos"],
  faqs: [
    { q: "Quanto custa?", a: "Depende do material e do âmbito. Peça um orçamento e respondemos com uma proposta adaptada." },
    { q: "Os pacotes do estúdio incluem edição?", a: "Sim: os pacotes de gravação do estúdio incluem edição profissional. Veja a página do Estúdio." },
  ],
  quoteService: "Produção e Pós-Produção",
  quoteKind: "servico",
  whatsappText: "Olá, VIRALIZA! Gostaria de um orçamento para edição e pós-produção.",
  gallery: [
    { src: "/images/estudio-kit.webp", alt: `Equipamento ${CONCEITO}` },
    { src: "/images/camera/parte3-montada.webp", alt: `Câmara ${CONCEITO}` },
    { src: "/images/estudio-completo.webp", alt: `Estúdio ${CONCEITO}` },
  ],
};

export const servicePages = [estudio, podcast, fotografia, cobertura, producaoVideo, transmissao, posProducao];

export const siteUrlFor = (path: string) => `${site.url}${path === "/" ? "" : path}`;
