import type { ReactNode } from "react";
import { Pressable, type PressableProps } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { tempo } from "@/lib/motion";

/** A pressable whose content dips slightly while held. */
export function PressScale({ children, className, ...props }: Omit<PressableProps, "children" | "style"> & { children: ReactNode; className?: string }) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      onPressIn={() => {
        scale.value = withSpring(0.97, { dampingRatio: 1, duration: tempo.press });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { dampingRatio: 1, duration: tempo.press });
      }}
      {...props}
    >
      <Animated.View className={className} style={style}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
