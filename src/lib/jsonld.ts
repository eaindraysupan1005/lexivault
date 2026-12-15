import type { Topic } from "./topics";

type WordLike = { word: string; slug: string; definition: string; topicTag: string; pos?: string };

export function definedTermJsonLd(word: WordLike, siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: word.word,
    description: word.definition,
    termCode: word.pos || undefined,
    url: `${siteUrl}/words/${word.slug}`,
    inDefinedTermSet: `${siteUrl}/topics/${word.topicTag}`,
  };
}

export function definedTermSetJsonLd(topic: Topic, words: WordLike[], siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: topic.name,
    description: topic.blurb,
    url: `${siteUrl}/topics/${topic.slug}`,
    hasDefinedTerm: words.map((w) => ({
      "@type": "DefinedTerm",
      name: w.word,
      description: w.definition,
      url: `${siteUrl}/words/${w.slug}`,
    })),
  };
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
