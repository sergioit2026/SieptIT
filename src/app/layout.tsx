import type { Metadata } from "next";
import "./globals.css";
import { getSiteMode } from "@/lib/site-mode";

const FULL_METADATA: Metadata = {
  title: "Siept IT — O seu site, simples e contínuo",
  description:
    "Siept IT é a forma sóbria e moderna de ter presença na web. Escolha, personalize e fique online após a assinatura.",
  openGraph: {
    title: "Siept IT",
    description: "Websites por assinatura. Simples, contínuo, português.",
    locale: "pt_PT",
    type: "website",
  },
  // QA-01: noindex global enquanto o site não estiver aprovado para o público.
  robots: { index: false, follow: false },
};

/** Modo demo-only: metadados neutros, sem oferta nem preços. */
const NEUTRAL_METADATA: Metadata = {
  title: "Siept IT",
  description: "Siept IT — em preparação.",
  robots: { index: false, follow: false, nocache: true },
};

// Avaliado no build para páginas estáticas: um build de produção sem
// SIEPT_SITE_MODE=full fica com os metadados neutros (falha fechada).
export function generateMetadata(): Metadata {
  return getSiteMode() === "demo-only" ? NEUTRAL_METADATA : FULL_METADATA;
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT">
      <body>{children}</body>
    </html>
  );
}
