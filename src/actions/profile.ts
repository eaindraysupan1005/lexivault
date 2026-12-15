"use server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { normalizeTimezone } from "@/lib/streak";

/** Store the browser's IANA time zone so streaks and the daily rescue quiz follow the learner's own day. */
export async function setTimezone(tz: string): Promise<void> {
  const user = await requireUser();
  const zone = normalizeTimezone(String(tz ?? ""));
  if (!zone || zone === user.timezone) return;
  await prisma.user.update({ where: { id: user.id }, data: { timezone: zone } });
}
