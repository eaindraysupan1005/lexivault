import { Suspense } from "react";
import Loading from "@/app/(app)/loading";

/** Every authed page renders its per-user data inside this boundary (required for instant navigation with Cache Components). */
export function PageSuspense({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<Loading />}>{children}</Suspense>;
}
