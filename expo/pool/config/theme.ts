export const POOL_PALETTE = {
  felt: "#0E6B4A",
  feltBright: "#15845C",
  feltDark: "#073E2A",
  cushion: "#0A5238",
  rail: "#4A2C1A",
  railHighlight: "#683F26",
  railShadow: "#2A170D",
  brass: "#C9A24B",
  brassLight: "#E8C975",
  brassDark: "#8B6B22",
  background: "#0B0F14",
  panel: "rgba(26, 34, 44, 0.85)",
  panelSolid: "#1A222C",
  accent: "#FFC93C",
  accentDark: "#C79310",
  text: "#FFFFFF",
  muted: "#9AA7B8",
  pocket: "#07090C",
  pocketInner: "#12171E",
  cueBall: "#F4EFE3",
} as const;

export const POOL_FONTS = {
  heading: "Rajdhani, ui-sans-serif, system-ui, sans-serif",
  body: "Inter, ui-sans-serif, system-ui, sans-serif",
} as const;

/** Logical coordinate system for the 2:1 regulation landscape slate table. */
export const POOL_TABLE_SPEC = {
  viewWidth: 1000,
  viewHeight: 540,
  railThickness: 48,
  cushionInset: 14,
  cornerPocketR: 25,
  sidePocketR: 23,
  ballRadius: 15.5,
  headStringX: 270,
  footSpotX: 730,
  centerY: 270,
} as const;

export const BALL_COLORS: Readonly<Record<number, string>> = {
  0: POOL_PALETTE.cueBall,
  1: "#F4BE2A",
  2: "#2167D4",
  3: "#DA2B38",
  4: "#6E35B8",
  5: "#F06423",
  6: "#178C56",
  7: "#8C222D",
  8: "#171A21",
  9: "#F4BE2A",
  10: "#2167D4",
  11: "#DA2B38",
  12: "#6E35B8",
  13: "#F06423",
  14: "#178C56",
  15: "#8C222D",
};
