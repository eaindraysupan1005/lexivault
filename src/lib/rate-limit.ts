import "server-only";
import { prisma } from "./db";

export type Limit = { max: number; windowMs: number };

const MINUTE = 60_000;

/** See docs/superpowers/specs/2026-12-16-abuse-protection-design.md. */
export const LIMITS = {
  /** Failed password attempts for one email. */
  signinEmail: { max: 5, windowMs: 15 * MINUTE },
  /** Failed password attempts from one IP (several accounts). */
  signinIp: { max: 30, windowMs: 15 * MINUTE },
  /** New accounts from one IP. High on purpose: a classroom shares one IP. */
  signupIp: { max: 20, windowMs: 60 * MINUTE },
  /** Grammar checks of learner sentences for one account (see src/lib/grammar-check.ts). */
  grammarUser: { max: 30, windowMs: 10 * MINUTE },
} satisfies Record<string, Limit>;

/**
 * The visitor's IP. Vercel sets x-real-ip to the client address. x-forwarded-for comes second: behind some
 * proxies its first entry can be whatever the visitor sent, which would let a bot dodge per-IP limits.
 */
export function clientIp(headers: Headers): string {
  return (
    headers.get("x-real-ip")?.trim() || headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
  );
}

export async function isLimited(key: string, limit: Limit): Promise<boolean> {
  const hits = await prisma.rateLimitHit.count({
    where: { key, createdAt: { gte: new Date(Date.now() - limit.windowMs) } },
  });
  return hits >= limit.max;
}

export async function recordHit(key: string): Promise<void> {
  await prisma.rateLimitHit.create({ data: { key } });
  // Every window is at most a day, so anything older than a day can go.
  await prisma.rateLimitHit.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * MINUTE) } } });
}
