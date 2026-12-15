import type { Palace } from "@/lib/ai-schema";

const MOOD = {
  bright: { bg: "linear-gradient(160deg, #fff7cc 0%, #ffe9a8 55%, #fde2b6 100%)", icon: "☀️", label: "Bright room" },
  gloomy: { bg: "linear-gradient(160deg, #dfe3ee 0%, #c5cbdb 60%, #b3bacd 100%)", icon: "🌧", label: "Gloomy room" },
  calm: { bg: "linear-gradient(160deg, #eef3f8 0%, #e2ebf3 100%)", icon: "🕯", label: "Calm room" },
} as const;

type WordInfo = { word: string; sentence: string; sentiment: string | null };

export function PalaceView({ palace, words }: { palace: Palace; words: Record<string, WordInfo> }) {
  return (
    <div className="space-y-6">
      {palace.title && <p className="prose-entry text-xl">{palace.title}</p>}
      <ol className="space-y-6">
        {palace.rooms.map((room, ri) => {
          const m = MOOD[room.mood];
          return (
            <li key={ri} className="overflow-hidden rounded-2xl border border-line" style={{ background: m.bg }}>
              <div className="p-6">
                <p className="text-sm font-medium text-ink-soft">
                  <span aria-hidden>{m.icon}</span> {m.label} · stop {ri + 1} of {palace.rooms.length}
                </p>
                <h2 className="mt-1 text-2xl font-bold">{room.name}</h2>
                <p className="prose-entry mt-2 max-w-[44rem]">{room.description}</p>
                <ol className="mt-5 grid gap-3 md:grid-cols-2">
                  {room.stations.map((s, si) => {
                    const w = words[s.wordId];
                    return (
                      <li key={si} className="rounded-xl bg-card/90 p-4 backdrop-blur-sm">
                        <p className="text-sm text-ink-soft">{s.object}</p>
                        <p className="mt-0.5 text-lg font-bold">
                          <span className="hl">{w?.word ?? "?"}</span>
                        </p>
                        <p className="prose-entry mt-2">{s.story}</p>
                        {w?.sentence && <p className="mt-2 border-l-4 border-hl pl-3 text-sm text-ink-soft">{w.sentence}</p>}
                      </li>
                    );
                  })}
                </ol>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
