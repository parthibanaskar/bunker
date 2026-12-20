import type { UnoColor } from "@/lib/uno";

export type UnoEffectCommand = {
  seq: number;
  kind: "deal" | "play" | "draw" | "skip" | "reverse" | "draw2" | "wild" | "wild4" | "caught" | "win";
  color?: UnoColor;
  targetNorm?: { x: number; y: number };
};

/** Native fallback for UNO 60fps particle effects overlay. */
export function UnoEffects(_props: { command: UnoEffectCommand | null }) {
  return null;
}
