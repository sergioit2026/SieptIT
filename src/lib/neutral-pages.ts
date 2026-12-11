/**
 * Páginas mínimas servidas directamente pelo proxy no modo demo-only (QA-01).
 * HTML estático, sem JavaScript, sem preços, sem oferta, sem links para a demo.
 * (Servidas pelo proxy em vez de rewrite: um rewrite pode ser tratado como
 * proxy HTTP externo se o host do pedido não coincidir com o do servidor.)
 *
 * RASCUNHO do texto da página neutra — a aprovar pelo Sérgio.
 */
export const NEUTRAL_CONTACT_EMAIL = "contacto@siept.com";

const STYLE = `
*{box-sizing:border-box}html,body{margin:0}
body{min-height:100vh;display:grid;place-items:center;padding:2rem 1.25rem;
background:#f4f8fc;color:#1a2b3d;text-align:center;
font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
.brand{margin:0 0 1rem;font-size:.85rem;font-weight:560;letter-spacing:.14em;text-transform:uppercase}
h1{margin:0 0 .75rem;font-size:1.6rem;font-weight:600}
p{margin:0;color:#4a6074}a{color:#2c5f8f}`;

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="pt-PT"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive">
<title>${title}</title><style>${STYLE}</style></head>
<body><main>${body}</main></body></html>`;
}

export function neutralHomeHtml(): string {
  return page(
    "Siept IT",
    `<p class="brand">Siept IT</p><h1>Em preparação</h1>
<p>Contacto: <a href="mailto:${NEUTRAL_CONTACT_EMAIL}">${NEUTRAL_CONTACT_EMAIL}</a></p>`
  );
}

export function notFoundHtml(): string {
  return page(
    "Página não encontrada — Siept IT",
    `<p class="brand">Siept IT</p><h1>Página não encontrada</h1>`
  );
}
