/**
 * Modo do site (QA-01), lido no servidor a cada pedido (proxy).
 *
 *  - "demo-only": só a página neutra em `/`, `/robots.txt` e `/demonstracao/*`.
 *    Tudo o resto dá 404. É o PREDEFINIDO em produção (falha fechada).
 *  - "full": comportamento de desenvolvimento (landing, /criar, /preview…).
 *
 * SIEPT_SITE_MODE: "demo-only" | "full". Valor desconhecido → "demo-only".
 * Sem a variável: produção → "demo-only"; desenvolvimento → "full".
 */
export type SiteMode = "demo-only" | "full";

export function getSiteMode(): SiteMode {
  const v = (process.env.SIEPT_SITE_MODE ?? "").trim().toLowerCase();
  if (v === "full") return "full";
  if (v) return "demo-only";
  return process.env.NODE_ENV === "production" ? "demo-only" : "full";
}

/** Caminhos fora de /demonstracao que ficam acessíveis em modo demo-only. */
export const DEMO_ONLY_PUBLIC_PATHS = new Set<string>([
  "/",
  "/robots.txt",
  // Decisão pendente do Sérgio / Grok Lawyer: "/termos", "/privacidade".
]);
