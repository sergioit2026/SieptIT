import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE, DEMO_LOGIN_PATH, verifyDemoToken } from "@/lib/demo/session";
import { DEMO_ONLY_PUBLIC_PATHS, getSiteMode } from "@/lib/site-mode";
import { neutralHomeHtml, notFoundHtml } from "@/lib/neutral-pages";

/**
 * 1) /demonstracao/*: sem sessão válida, tudo redirecciona para a entrada.
 * 2) Server Actions só dentro de /demonstracao (as únicas da app são do demo).
 * 3) Modo "demo-only" (predefinido em produção, QA-01): fora da demo só existem
 *    a página neutra em `/` e o robots.txt; o resto dá 404, com ou sem sessão
 *    (o cookie demo tem Path=/demonstracao e nem chega a essas rotas).
 */
function harden(res: NextResponse): NextResponse {
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.headers.set("Cache-Control", "no-store, max-age=0");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Frame-Options", "DENY");
  return res;
}

function noIndex(res: NextResponse): NextResponse {
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}

function html(body: string, status: number): NextResponse {
  return harden(
    new NextResponse(body, {
      status,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    })
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const inDemo = pathname === "/demonstracao" || pathname.startsWith("/demonstracao/");

  if (!inDemo) {
    if (request.headers.has("next-action")) {
      return harden(new NextResponse("Pedido recusado.", { status: 403 }));
    }
    if (getSiteMode() === "full") return NextResponse.next();

    // ---- demo-only ----
    if (!DEMO_ONLY_PUBLIC_PATHS.has(pathname)) return html(notFoundHtml(), 404);
    if (pathname === "/") {
      // Só GET/HEAD; a query (ex.: ?c=) é ignorada.
      if (request.method !== "GET" && request.method !== "HEAD") return html(notFoundHtml(), 404);
      return html(neutralHomeHtml(), 200);
    }
    return noIndex(NextResponse.next());
  }

  const isLogin = pathname === DEMO_LOGIN_PATH || pathname === `${DEMO_LOGIN_PATH}/`;
  if (isLogin) return harden(NextResponse.next());

  const session = verifyDemoToken(request.cookies.get(DEMO_COOKIE)?.value);
  if (!session) {
    const url = request.nextUrl.clone();
    url.pathname = DEMO_LOGIN_PATH;
    url.search = "";
    const res = NextResponse.redirect(url, 303);
    if (request.cookies.has(DEMO_COOKIE)) res.cookies.delete({ name: DEMO_COOKIE, path: "/demonstracao" });
    return harden(res);
  }
  return harden(NextResponse.next());
}

export const config = {
  // Todas as rotas, excepto ficheiros estáticos do build e o favicon.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
