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
  {
    slug: "society",
    name: "Society",
    sortPair: "AGREE",
    emoji: "🏙️",
    blurb: "Discuss people, communities, behaviour and social change.",
  },
  {
    slug: "science",
    name: "Science",
    sortPair: "LIKE",
    emoji: "🔬",
    blurb: "Explain how nature, space and the physical world work.",
  },
  {
    slug: "history-culture",
    name: "History & Culture",
    sortPair: "LIKE",
    emoji: "🏛️",
    blurb: "Talk about the past, the arts, ideas and languages.",
  },
  {
    slug: "government",
    name: "Government & Law",
    sortPair: "AGREE",
    emoji: "⚖️",
    blurb: "Give opinions on politics, laws, rights and public policy.",
  },
  {
    slug: "health",
    name: "Health",
    sortPair: "AGREE",
    emoji: "🩺",
    blurb: "Discuss medicine, wellbeing and public health.",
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

/** Academic dataset themes grouped into site topics (keys are lower-case). */
const THEME_GROUPS: Record<string, string[]> = {
  society: ["sociology", "psychology", "anthropology", "criminology", "communication studies", "media studies", "urban planning", "ethics", "religious studies"],
  science: ["biology", "physics", "chemistry", "astronomy", "geology", "earth science", "oceanography", "meteorology", "materials science", "acoustics", "neuroscience", "scientific research", "philosophy of science", "mathematics", "statistics", "research methodology", "systems theory", "logic", "logic and reasoning"],
  "history-culture": ["history", "art history", "archaeology", "literature", "arts & literature", "philosophy", "linguistics", "rhetoric", "military history", "maritime history", "theater arts", "musicology", "architecture", "publishing"],
  government: ["political science", "law", "law and ethics", "law/political science", "public policy", "military science"],
  health: ["medicine", "medicine/biology", "health sciences", "public health", "pharmacology", "nutrition"],
  work: ["economics", "business", "business administration", "business studies", "management", "project management"],
  environment: ["environmental science", "ecology", "agriculture", "agricultural science", "geography"],
  education: ["education", "higher education", "academia", "academic writing", "education technology", "library science", "general academic"],
  technology: ["technology", "computer science", "engineering", "cybersecurity"],
  food: ["culinary arts"],
};

const THEME_TO_TOPIC = new Map(Object.entries(THEME_GROUPS).flatMap(([topic, themes]) => themes.map((t) => [t, topic] as const)));

/** The site topic for a dataset theme, or undefined if it isn't grouped. */
export function topicForTheme(theme: string): string | undefined {
  return THEME_TO_TOPIC.get(theme.trim().toLowerCase());
}
