/**
 * Galeria da página /portfolio. IMPORTANTE: o projecto ainda não tem fotografias de trabalhos
 * realizados — todas as imagens abaixo são renders/visualizações conceptuais do estúdio e do
 * equipamento e são identificadas como tal no site. Quando existirem fotografias reais de projectos,
 * substitua `src`/`alt`, mude `kind` para "projecto" e acrescente o projecto em `portfolio.ts`.
 */
export type GalleryCategory = {
  id: string;
  label: string;
  caption: string;
  src: string;
  alt: string;
  kind: "conceito" | "projecto";
};

export const portfolioGallery: GalleryCategory[] = [
  { id: "podcast", label: "Podcast", caption: "Set para duas pessoas, multicâmara e iluminação de estúdio.", src: "/images/estudio-podcast.webp", alt: "Sala de podcast Viraliza com duas cadeiras, microfones, câmaras e iluminação", kind: "conceito" },
  { id: "estudio", label: "Gravação em estúdio", caption: "Área de gravação e recepção preparada para vídeo.", src: "/images/estudio-completo.webp", alt: "Área de gravação e recepção do estúdio Viraliza", kind: "conceito" },
  { id: "fotografia", label: "Fotografia", caption: "Painéis LED, softboxes e ring light para sessões fotográficas.", src: "/images/iluminacao/parte2-montada.webp", alt: "Iluminação profissional do estúdio de fotografia Viraliza", kind: "conceito" },
  { id: "producao-video", label: "Produção de vídeo", caption: "Captação em 4K com áudio dedicado.", src: "/images/camera/parte3-montada.webp", alt: "Câmara de filmagem 4K com a marca Viraliza", kind: "conceito" },
  { id: "cobertura", label: "Cobertura audiovisual", caption: "Equipa e equipamento para o registo de eventos corporativos.", src: "/images/recepcao-showcase.webp", alt: "Área de recepção e showcase da Viraliza", kind: "conceito" },
  { id: "transmissao", label: "Transmissão ao vivo", caption: "Mesa de produção ao vivo e identidade visual do espaço.", src: "/images/estudio-recepcao.webp", alt: "Mesa de produção ao vivo da Viraliza", kind: "conceito" },
  { id: "pos-producao", label: "Pós-produção", caption: "Edição, cor, som e grafismo para um resultado final cuidado.", src: "/images/estudio-montagem.webp", alt: "Montagem do estúdio de produção Viraliza", kind: "conceito" },
];
