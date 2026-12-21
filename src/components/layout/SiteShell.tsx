import type { ReactNode } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { WhatsAppFab } from "./WhatsAppFab";
import { QuoteModal } from "@/components/forms/QuoteModal";

/** Estrutura comum das páginas internas (sem animação 3D). */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <main id="conteudo">{children}</main>
      <div className="theme-silver">
        <Footer />
      </div>
      <WhatsAppFab />
      <QuoteModal />
    </>
  );
}
