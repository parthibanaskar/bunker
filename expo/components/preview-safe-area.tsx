import type { ReactNode } from "react";

export const isEmbeddedWeb: boolean = false;

/** Native pass-through: only the web build takes emulated safe-area insets from the Lovable editor. */
export function PreviewSafeArea({ children }: { children: ReactNode }) {
  return children;
}
