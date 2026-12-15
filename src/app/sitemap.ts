import type { MetadataRoute } from "next";
import { TOPICS } from "@/lib/topics";
import { getAllWordSlugs } from "@/lib/words";
import { siteUrl } from "@/lib/jsonld";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const words = await getAllWordSlugs();
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/topics`, changeFrequency: "weekly", priority: 0.8 },
    ...TOPICS.map((t) => ({ url: `${base}/topics/${t.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...words.map((w) => ({ url: `${base}/words/${w.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
