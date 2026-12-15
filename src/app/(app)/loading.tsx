export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse space-y-4">
      <div className="h-8 w-48 rounded bg-line" />
      <div className="h-4 w-80 max-w-full rounded bg-line" />
      <div className="h-40 rounded-xl bg-line/60" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
