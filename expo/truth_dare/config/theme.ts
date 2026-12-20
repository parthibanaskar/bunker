export type TruthDareModeId = "normal" | "flirty" | "dark";
export type TruthDareIntensity = "mild" | "medium" | "spicy";

export interface ModeThemeSpec {
  id: TruthDareModeId;
  title: string;
  subtitle: string;
  ageLabel: "13+" | "18+";
  requiresAgeGate: boolean;
  icon: string;
  background: string;
  gradient: readonly [string, string, string];
  panel: string;
  panelBorder: string;
  primary: string;
  primaryDark: string;
  secondary: string;
  tertiary: string;
  text: string;
  muted: string;
  glow: string;
  allowedIntensities: readonly TruthDareIntensity[];
}

export const TD_FONTS = {
  heading: "'Space Grotesk', ui-sans-serif, system-ui, sans-serif",
  body: "Inter, ui-sans-serif, system-ui, sans-serif",
} as const;

export const MODE_THEMES: Readonly<Record<TruthDareModeId, ModeThemeSpec>> = {
  normal: {
    id: "normal",
    title: "Normal",
    subtitle: "Lighthearted fun, chaotic impressions & laugh-out-loud moments",
    ageLabel: "13+",
    requiresAgeGate: false,
    icon: "✨",
    background: "#14123A",
    gradient: ["#1B1754", "#14123A", "#0D0B29"],
    panel: "rgba(31, 28, 84, 0.72)",
    panelBorder: "rgba(255, 201, 60, 0.35)",
    primary: "#FFC93C",
    primaryDark: "#C7920C",
    secondary: "#3DA5FF",
    tertiary: "#2ED47A",
    text: "#FFFFFF",
    muted: "#B8B5E0",
    glow: "rgba(255, 201, 60, 0.38)",
    allowedIntensities: ["mild", "medium", "spicy"],
  },
  flirty: {
    id: "flirty",
    title: "Flirty",
    subtitle: "Warm nightlife charm, romantic teasing & zero awkward pressure",
    ageLabel: "18+",
    requiresAgeGate: true,
    icon: "💘",
    background: "#2A0F24",
    gradient: ["#401435", "#2A0F24", "#170614"],
    panel: "rgba(62, 20, 52, 0.72)",
    panelBorder: "rgba(255, 92, 138, 0.4)",
    primary: "#FF5C8A",
    primaryDark: "#C22756",
    secondary: "#FF9EC4",
    tertiary: "#FFD1A9",
    text: "#FFFFFF",
    muted: "#E3B8CA",
    glow: "rgba(255, 92, 138, 0.42)",
    allowedIntensities: ["mild", "medium", "spicy"],
  },
  dark: {
    id: "dark",
    title: "Dark & Spicy",
    subtitle: "Bold 18+ chemistry, velvet-lounge dares & fearless late-night confessions",
    ageLabel: "18+",
    requiresAgeGate: true,
    icon: "🔥",
    background: "#0A0A0F",
    gradient: ["#1A0812", "#0A0A0F", "#12081E"],
    panel: "rgba(20, 14, 24, 0.82)",
    panelBorder: "rgba(255, 46, 99, 0.45)",
    primary: "#B3122E",
    primaryDark: "#700619",
    secondary: "#6A0DAD",
    tertiary: "#FF2E63",
    text: "#FFFFFF",
    muted: "#C0C0C8",
    glow: "rgba(255, 46, 99, 0.45)",
    allowedIntensities: ["mild", "medium", "spicy"],
  },
};

export const MODE_LIST: readonly ModeThemeSpec[] = [
  MODE_THEMES.normal,
  MODE_THEMES.flirty,
  MODE_THEMES.dark,
];
