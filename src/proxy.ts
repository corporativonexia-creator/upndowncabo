import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

import { publicOnline } from "@/lib/storefront/availability";

function isOperationalRoute(pathname: string) {
  return ["/vista-previa", "/admin", "/admin-afiliados", "/login", "/unauthorized", "/pos", "/vendedor", "/api", "/_next", "/assets"]
    .some((route) => pathname === route || pathname.startsWith(route + "/"));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isStaticFile = /\.(?:css|js|map|mp4|webm|ico|woff2?|ttf|svg|png|jpg|jpeg|gif|webp|txt|xml)$/i.test(pathname);

  if (pathname === "/proximamente" || isStaticFile || pathname.startsWith("/assets/") || pathname.startsWith("/_next/")) {
    return NextResponse.next();
  }

  if (!isOperationalRoute(pathname) && !(await publicOnline())) {
    return new NextResponse(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tienda en mantenimiento · UP AND DOWN</title><body style="margin:0;background:#fafaf7;color:#123c33;font:18px system-ui;min-height:100vh;display:grid;place-items:center"><main style="max-width:36rem;padding:2rem"><b>UP AND DOWN · CABO GOLF SHOP</b><h1>Volvemos pronto.</h1><p>La tienda está en mantenimiento. Si necesitas ayuda, <a href="https://wa.me/526243554700">escríbenos por WhatsApp</a>.</p></main></body></html>`, {
      status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "300" }
    });
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
