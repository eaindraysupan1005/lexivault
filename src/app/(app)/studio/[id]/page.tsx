import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getLearnedPool } from "@/lib/pool";
import { topicName } from "@/lib/topics";
import { MindMapSchema, PalaceSchema } from "@/lib/ai-schema";
import { PageSuspense } from "@/components/PageSuspense";
import { MindMapView } from "@/components/MindMapView";
import { PalaceView } from "@/components/PalaceView";
import { RegenerateButton } from "@/components/RegenerateButton";

export const metadata: Metadata = { title: "Studio", robots: { index: false } };

async function ArtifactContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const a = await prisma.aiArtifact.findFirst({ where: { id, userId: user.id } });
  if (!a) notFound();
  const pool = await getLearnedPool(user.id, { wordIds: a.wordIds });
  const words = Object.fromEntries(pool.map((p) => [p.wordId, { word: p.word, sentence: p.sentence, sentiment: p.sentiment }]));

  let body: React.ReactNode;
  if (a.type === "MIND_MAP") {
    const parsed = MindMapSchema.safeParse(a.payload);
    body = parsed.success ? <MindMapView map={parsed.data} /> : null;
  } else {
    const parsed = PalaceSchema.safeParse(a.payload);
    body = parsed.success ? <PalaceView palace={parsed.data} words={words} /> : null;
  }

  return (
    <>
      <Link href="/studio" className="text-sm text-ink-soft hover:text-ink">
        ← Studio
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold">
          {a.type === "MIND_MAP" ? "Mind map" : "Mind palace"}
          {a.topicTag ? `: ${topicName(a.topicTag)}` : ""}
        </h1>
        <RegenerateButton type={a.type} wordIds={a.wordIds} topicTag={a.topicTag} />
      </div>
      <p className="mt-1 text-sm text-ink-soft">{pool.map((p) => p.word).join(", ")}</p>
      <div className="mt-6">{body ?? <p className="text-neg">This saved item can&apos;t be displayed. Regenerate it to fix it.</p>}</div>
    </>
  );
}

export default function ArtifactPage(props: PageProps<"/studio/[id]">) {
  return (
    <PageSuspense>
      <ArtifactContent params={props.params} />
    </PageSuspense>
  );
}
