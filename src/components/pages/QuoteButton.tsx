"use client";

import { openQuote, type QuoteKind } from "@/components/forms/quoteBus";
import { cn } from "@/lib/cn";

export function QuoteButton({ kind = "servico", service, className = "btn-primary", children }: { kind?: QuoteKind; service?: string; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={cn(className)} onClick={() => openQuote(kind, service)}>
      {children}
    </button>
  );
}
