import type { Metadata } from "next";
import { site } from "@/config/site";

/** Metadados por página: título, descrição, canónico, Open Graph e Twitter. */
export function pageMetadata({ title, description, path, image = "/og-image.jpg", imageAlt }: { title: string; description: string; path: string; image?: string; imageAlt?: string }): Metadata {
  const full = `${title} | VIRALIZA Audiovisual`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: site.locale,
      url: `${site.url}${path === "/" ? "" : path}`,
      siteName: site.name,
      title: full,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: imageAlt ?? "Estúdio VIRALIZA (visualização conceptual)" }],
    },
    twitter: { card: "summary_large_image", title: full, description, images: [image] },
  };
}

export const breadcrumbLd = (items: Array<{ name: string; path: string }>) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${site.url}${it.path === "/" ? "" : it.path}` })),
});
