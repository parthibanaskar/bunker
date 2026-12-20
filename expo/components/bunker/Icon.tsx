import { type AndroidSymbol, type SFSymbol, SymbolView } from "expo-symbols";
import type { ColorValue } from "react-native";

import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** A system symbol on every platform; pass `android` where the SF name has no Material match in lib/symbols. */
export function Icon({ sf, android, size = 22, color }: { sf: string; android?: string; size?: number; color?: ColorValue }) {
  const c = useThemeColors();
  return (
    <SymbolView
      {...symbolProps(sf as SFSymbol, android ? { android: android as AndroidSymbol } : {})}
      size={size}
      tintColor={color ?? c.foreground}
    />
  );
}
