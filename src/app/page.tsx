import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { WhatsAppFab } from "@/components/layout/WhatsAppFab";
import { CinematicHero } from "@/components/hero/CinematicHero";
import { QuoteModal } from "@/components/forms/QuoteModal";
import { Services } from "@/components/sections/Services";
import { HomePackages } from "@/components/sections/HomePackages";
import { Differentials } from "@/components/sections/Differentials";
import { PortfolioHighlights } from "@/components/sections/PortfolioHighlights";
import { CtaBand } from "@/components/pages/CtaBand";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Estúdio de Podcast em Luanda e Cobertura de Eventos",
  description: "Sala de podcast em Luanda a partir de 40.000 Kz/hora, pacotes de vídeo com edição, sessões de fotografia a partir de 25.000 Kz e cobertura audiovisual de eventos corporativos em Angola.",
  path: "/",
});

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <CinematicHero />
        <div className="silver-transition" />
        <div id="conteudo" className="theme-silver">
          <Services />
          <HomePackages />
          <Differentials />
          <PortfolioHighlights />
          <CtaBand title="Reserve o seu estúdio hoje" text="Escolha um pacote e peça a reserva, ou fale directamente com a equipa pelo WhatsApp." primary={{ href: "/podcast#pacotes", label: "Reservar agora" }} />
        </div>
      </main>
      <div className="theme-silver">
        <Footer />
      </div>
      <WhatsAppFab />
      <QuoteModal />
    </>
  );
}
