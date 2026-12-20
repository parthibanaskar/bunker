import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// Bunker's idea: a den at midnight — navy walls, a violet neon strip, teal glow from the window.
const night = {
    background: "#0b0d24",
    foreground: "#f1efff",
    card: "#15183a",
    cardForeground: "#f1efff",
    primary: "#7c4df0",
    primaryForeground: "#ffffff",
    secondary: "#1e2250",
    secondaryForeground: "#f1efff",
    muted: "#1e2250",
    mutedForeground: "#a6a3cc",
    accent: "#2dd4bf",
    accentForeground: "#061e22",
    destructive: "#ff6b81",
    destructiveForeground: "#2b060e",
    border: "#2a2e5c",
    input: "#1a1d45",
  } as const;

export const palette = { light: night, dark: night } as const;

// Display face for titles and the wordmark; body text stays the system face.
export const fonts = { display: "BricolageGrotesque_700Bold", displayMedium: "BricolageGrotesque_600SemiBold" } as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// Bunker is a room at night: it is dark in both of the phone's appearances.
export function useAppColorScheme(): ColorScheme {
  return "dark";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
