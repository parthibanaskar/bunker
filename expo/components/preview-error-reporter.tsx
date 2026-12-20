import type { ReactNode } from "react";

/** Native pass-through: only the web build reports runtime errors to the Lovable editor. */
export function PreviewErrorReporter({ children }: { children: ReactNode }) {
  return children;
}
