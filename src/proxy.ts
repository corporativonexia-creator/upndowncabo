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
    return new NextResponse(`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tienda en mantenimiento · UP AND DOWN</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 50% 0%,#e6ede4 0%,transparent 55%),#f5f6f7;color:#123d32;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
  main{width:100%;max-width:560px;background:#fff;border:1px solid #e2e8e2;border-radius:28px;overflow:hidden;box-shadow:0 22px 72px rgba(18,61,50,.09);text-align:center}
  .brand{padding:38px 24px 32px;background:linear-gradient(145deg,#123d32,#0d2b24);color:#b7de45}
  .brand svg{display:block;width:clamp(126px,38vw,194px);height:auto;margin:0 auto 14px}
  .brand strong{display:block;font-size:clamp(22px,6vw,30px);font-weight:800;line-height:1.12;letter-spacing:.045em}
  .brand span{display:block;margin-top:6px;font-size:10px;letter-spacing:.19em;font-weight:650}
  .content{padding:36px 30px 40px}
  .eyebrow{display:flex;align-items:center;justify-content:center;gap:8px;margin:0 0 18px;color:#476456;font-weight:700;font-size:11px;letter-spacing:.16em;text-transform:uppercase}
  .eyebrow::before{content:"";width:8px;height:8px;border-radius:50%;background:#b7de45}
  h1{font-size:clamp(32px,7vw,44px);line-height:1.1;letter-spacing:-.045em;margin:0 0 14px}
  p{font-size:16px;line-height:1.65;color:#52645c;margin:0 auto;max-width:390px}
  .contact{display:inline-flex;justify-content:center;align-items:center;gap:10px;margin-top:25px;min-height:48px;padding:13px 22px;border-radius:999px;background:#123d32;color:#fff;text-decoration:none;font-size:15px;font-weight:700}
  .contact:hover{background:#24634e}
  .contact:focus-visible{outline:3px solid #719a16;outline-offset:4px}
  .contact svg{width:19px;height:19px;flex:none}
  .thanks{font-size:12px;margin-top:20px;color:#64746b}
  @media(max-width:400px){body{padding:16px}.brand{padding:30px 18px 26px}.content{padding:28px 18px 32px}main{border-radius:22px}}
</style>
</head>
<body>
<main>
  <header class="brand" aria-label="UP AND DOWN CABO GOLF SHOP BY COQUE">
    <svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 841.89 292.21"><path fill="currentColor" d="M487.69,0c2.11,0,4.84.51,7.24.67,19.23,1.24,37.18,3.93,54.09,14.38l19.95,12.32c7.23,4.47,14.2,8.69,21.96,12.09,10.35,4.66,21.08,6.28,32.42,6.4l23.96.23-19.01,16.47c-3.62,3.13-7.52,5.51-11.66,7.98-17.32,10.34-35.07,8.55-54.04,3.73s-38.9-5.76-58.5-2.1c-7.43,1.39-14.49,2.98-21.75,5.63v131.14s54.16,17.53,54.16,17.53l68.64,21.12c13.32,3.67,26.34,6.32,39.98,8.62,57.26,9.69,111.58,7.83,166.77-10.79,2.46-.83,4.53,2.25,4.66,3.89.2,2.48-1.01,4.22-3.46,5.14-56.31,21.08-117.16,27.27-176.73,17.8-26.3-4.18-52.32-10.57-77.62-18.8l-91.08-29.62c-12.62-4.11-25.15-7.06-38.06-10.03-35.81-8.22-72.32-10.61-109.03-7.48-32.44,2.77-64.62,8.14-96.1,16.49l-128.11,34c-16.24,4.31-32.54,7.18-49.17,8.54l-14.51,1.18c-2.24.18-3.66-2.82-3.67-4.56s1.04-4.35,3.29-4.61c20.48-2.39,40.47-5.84,60.49-10.92,9.16-2.33,17.81-4.43,26.85-7.27l92.58-29.06c10.18-3.2,20.07-5.54,30.44-8.07,21.58-5.27,43.17-9.15,65.32-11.77,32.47-3.84,64.88-3.58,97.21.82,9.86,1.34,19.13,2.61,28.74,4.94l36.28,8.8.07-22.1.09-91.09-.14-91.6h17.45Z"/></svg>
    <strong>UP AND DOWN</strong>
    <span>CABO GOLF SHOP BY COQUE</span>
  </header>
  <section class="content" aria-labelledby="maintenance-title">
    <p class="eyebrow">Estamos mejorando</p>
    <h1 id="maintenance-title">Volvemos pronto.</h1>
    <p>Estamos preparando una mejor experiencia para tu próxima ronda. Mientras tanto, seguimos a tu disposición por WhatsApp.</p>
    <a class="contact" href="https://wa.me/526243554700" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a9 9 0 0 1-13.4 7.8L3 21l1.5-4.7A9 9 0 1 1 21 11.5Z"/><path d="M8.5 8c.7 3.5 2.5 5.3 6 6l1-1.5 2 1c-.3 1.5-1 2-2.5 2-4.5-.5-7.5-3.5-8-8 0-1.5.5-2.2 2-2.5l1 2Z"/></svg> Escríbenos por WhatsApp</a>
    <p class="thanks">Gracias por tu paciencia · Los Cabos, México</p>
  </section>
</main>
</body>
</html>`, {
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
