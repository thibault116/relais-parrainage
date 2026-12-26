import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/site";
// Public pages are open to search engines and AI assistants; private or technical areas are not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        // Les images des articles restent lisibles par les robots, le reste de /api/ non.
        allow: ["/", "/api/blog/images/"],
        disallow: ["/api/", "/administration", "/membres/", "/newsletter/", "/mot-de-passe-oublie", "/nouveau-mot-de-passe"],
      },
    ],
    sitemap: SITE_ORIGIN + "/sitemap.xml",
    host: SITE_ORIGIN,
  };
}
