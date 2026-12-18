import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/site";
// Public pages are open to search engines and AI assistants; private or technical areas are not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/administration", "/membres/", "/newsletter/", "/mot-de-passe-oublie", "/nouveau-mot-de-passe"],
      },
    ],
    sitemap: SITE_ORIGIN + "/sitemap.xml",
    host: SITE_ORIGIN,
  };
}
