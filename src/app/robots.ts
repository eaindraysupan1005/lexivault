import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/jsonld";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/words/", "/topics/"], disallow: ["/app", "/learn", "/vault", "/studio", "/practice", "/api/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
