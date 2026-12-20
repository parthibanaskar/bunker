import { Text, type TextProps } from "react-native";

import { cn } from "@/lib/utils";
import { fonts } from "@/lib/theme";

/** Titles and the wordmark, in the app's display face. Sizes come from the caller's classes. */
export function Display({ className, style, medium, ...props }: TextProps & { medium?: boolean }) {
  return (
    <Text
      className={cn("text-foreground", className)}
      style={[{ fontFamily: medium ? fonts.displayMedium : fonts.display, letterSpacing: -0.4 }, style]}
      {...props}
    />
  );
}
