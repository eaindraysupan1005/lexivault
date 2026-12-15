export type CompletableProgress = {
  userId: string;
  status: string;
  userCollocation: string | null;
  userSynonyms: string[];
};

/** Guards the NEW → LEARNED transition: steps 1 and 2 must already be persisted for this user. */
export function assertCanComplete(p: CompletableProgress | null, userId: string): void {
  if (!p) throw new Error("NOT_READY");
  if (p.userId !== userId) throw new Error("FORBIDDEN");
  if (p.status !== "SORTED" && p.status !== "LEARNED") throw new Error("NOT_READY");
  if (!p.userCollocation?.trim()) throw new Error("NOT_READY");
  if (p.userSynonyms.filter((s) => s.trim()).length < 2) throw new Error("NOT_READY");
}
