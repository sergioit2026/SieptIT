import type { MetadataRoute } from "next";

/**
 * QA-01: enquanto o site não estiver aprovado para o público, nada é
 * indexável. Não lista caminhos (Disallow: / cobre tudo).
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
