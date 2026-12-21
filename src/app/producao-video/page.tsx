import { producaoVideo as page } from "@/content/pages";
import { pageMetadata } from "@/lib/seo";
import { ServicePageView } from "@/components/pages/ServicePageView";

export const metadata = pageMetadata({ title: page.metaTitle, description: page.metaDescription, path: page.path, imageAlt: page.heroAlt });

export default function Page() {
  return <ServicePageView page={page} />;
}
