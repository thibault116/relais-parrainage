import { NextResponse, type NextRequest } from "next/server";
// Politique de sécurité du contenu (CSP) stricte. En essai : seulement sur les appareils du compte principal
// (cookie posé par /api/admin/lab), pour ne rien bloquer chez les membres avant validation.
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob:",
    `connect-src 'self' https://*.stripe.com https://*.blob.vercel-storage.com https://vercel.com${dev ? " ws:" : ""}`,
    "frame-src 'self' blob: https://*.stripe.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://*.stripe.com",
    "frame-ancestors 'self'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}
export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|\\.well-known|.*\\.(?:png|jpg|jpeg|webp|svg|ico|js|json|txt|xml|webmanifest|mp4|woff2)$).*)",
      has: [{ type: "cookie", key: "mentora-lab", value: "1" }],
    },
  ],
};
