import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";

/** Padding for a tab screen's scroll content: iOS insets it natively, Android needs the top, Quick view both. */
export function useTabPadding(): { paddingTop: number; paddingBottom: number } {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  return { paddingTop: Platform.OS === "ios" ? 0 : insets.top, paddingBottom: Platform.OS === "web" ? clearance : 0 };
}
