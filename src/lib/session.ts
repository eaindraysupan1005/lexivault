import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "./db";

export type CurrentUser = {
  id: string;
  email: string;
  name: string | null;
  timezone: string;
  streakCount: number;
  lastActiveAt: Date | null;
};

/** The signed-in user, or a redirect to /signin. Deduplicated per request. */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) redirect("/signin");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) redirect("/signin");
  return {
    id: user.id,
    email: user.email ?? "",
    name: user.name,
    timezone: user.timezone,
    streakCount: user.streakCount,
    lastActiveAt: user.lastActiveAt,
  };
});
