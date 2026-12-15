export type SortPair = "LIKE" | "AGREE";

export type Topic = {
  slug: string;
  name: string;
  sortPair: SortPair;
  blurb: string;
  emoji: string;
};

export const TOPICS: Topic[] = [
  {
    slug: "food",
    name: "Food",
    sortPair: "LIKE",
    emoji: "🍜",
    blurb: "Talk about meals, cooking and eating habits with natural, band-7+ vocabulary.",
  },
  {
    slug: "technology",
    name: "Technology",
    sortPair: "LIKE",
    emoji: "💻",
    blurb: "Describe gadgets, the internet and digital life precisely.",
  },
  {
    slug: "environment",
    name: "Environment",
    sortPair: "AGREE",
    emoji: "🌱",
    blurb: "Give opinions on climate, pollution and conservation.",
  },
  {
    slug: "education",
    name: "Education",
    sortPair: "AGREE",
    emoji: "🎓",
    blurb: "Discuss schools, learning styles and university life.",
  },
  {
    slug: "travel",
    name: "Travel",
    sortPair: "LIKE",
    emoji: "✈️",
    blurb: "Describe trips, places and tourism vividly.",
  },
  {
    slug: "work",
    name: "Work",
    sortPair: "AGREE",
    emoji: "💼",
    blurb: "Talk about jobs, careers and the modern workplace.",
  },
];

export function getTopic(slug: string): Topic | undefined {
  return TOPICS.find((t) => t.slug === slug);
}

export function topicName(slug: string): string {
  return getTopic(slug)?.name ?? slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export type SortLabel = "LOVE_IT" | "DISLIKE_IT" | "AGREE" | "DISAGREE" | "NEUTRAL";

export function sortLabelsFor(pair: SortPair): { positive: SortLabel; negative: SortLabel; pos: string; neg: string } {
  return pair === "LIKE"
    ? { positive: "LOVE_IT", negative: "DISLIKE_IT", pos: "I love it", neg: "I dislike it" }
    : { positive: "AGREE", negative: "DISAGREE", pos: "I agree / support it", neg: "I disagree / oppose it" };
}
