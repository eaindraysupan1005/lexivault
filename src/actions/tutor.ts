"use server";
import { requireUser } from "@/lib/session";
import { aiConfigured, tutorCheck } from "@/lib/ai";
import { releaseAiUse, reserveAiUse } from "@/lib/ai-usage";

type Kind = "COLLOCATION" | "SYNONYM" | "SENTENCE";

export async function askTutor(kind: Kind, word: string, input: string): Promise<{ ok: boolean; feedback: string }> {
  const user = await requireUser();
  if (!aiConfigured()) return { ok: false, feedback: "The AI tutor isn't set up on this site yet." };
  if (!["COLLOCATION", "SYNONYM", "SENTENCE"].includes(kind) || !input.trim() || input.length > 500 || word.length > 60)
    return { ok: false, feedback: "Enter something for the tutor to check." };
  const reservation = await reserveAiUse(user.id, `TUTOR_${kind}`);
  if (!reservation.ok)
    return {
      ok: false,
      feedback:
        reservation.reason === "SITE"
          ? "The AI tools have reached today's limit for the whole site. They reset at midnight UTC."
          : "You've used today's 10 AI checks. They reset at midnight UTC.",
    };
  try {
    return await tutorCheck(kind, word, input);
  } catch (e) {
    console.error("[tutor]", e);
    await releaseAiUse(reservation.id);
    return { ok: false, feedback: "The tutor couldn't answer just now. Try again in a moment." };
  }
}
