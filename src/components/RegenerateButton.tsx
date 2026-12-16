"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createArtifact } from "@/actions/studio";

export function RegenerateButton({ type, wordIds, topicTag }: { type: "MIND_MAP" | "MIND_PALACE"; wordIds: string[]; topicTag: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <span className="flex items-center gap-2">
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError("");
            const r = await createArtifact(type, wordIds, true, topicTag);
            if ("id" in r) router.refresh();
            else
              setError(
                r.error === "LIMIT"
                  ? "Daily AI limit reached."
                  : r.error === "SITE_LIMIT"
                    ? "The AI tools have reached today's limit for the whole site."
                    : "Couldn't regenerate. Try again.",
              );
          })
        }
        className="rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-semibold hover:border-ink disabled:opacity-50"
      >
        {pending ? "Regenerating…" : "Regenerate"}
      </button>
      {error && <span className="text-sm text-neg">{error}</span>}
    </span>
  );
}
