import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { Display } from "@/components/bunker/Display";
import { Text } from "@/components/ui/Text";
import { palette } from "@/lib/theme";

const ENTER_BG = require("../../assets/enter-bg.jpg");

type EntranceTransitionProps = {
  bunkerName: string;
  durationMs?: number;
  onFinish: () => void;
};

/** Smooth starry-night entrance transition that safely completes without blacking out. */
export function EntranceTransition({ bunkerName, durationMs = 8000, onFinish }: EntranceTransitionProps) {
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const bgScale = useSharedValue(1);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(10);

  useEffect(() => {
    bgScale.value = withTiming(1.22, { duration: durationMs, easing: Easing.inOut(Easing.cubic) });
    textOpacity.value = withDelay(150, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
    textTranslateY.value = withDelay(150, withTiming(0, { duration: 950, easing: Easing.out(Easing.cubic) }));

    const timer = setTimeout(() => {
      onFinishRef.current();
    }, durationMs);
    return () => clearTimeout(timer);
  }, [bgScale, durationMs, textOpacity, textTranslateY]);

  const bgStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bgScale.value }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.dark.background, zIndex: 50 }]}>
      <Animated.View style={[StyleSheet.absoluteFill, bgStyle]}>
        <Image source={ENTER_BG} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" />
        <LinearGradient
          colors={["rgba(11, 13, 36, 0.28)", "rgba(11, 13, 36, 0.56)", "rgba(11, 13, 36, 0.22)"]}
          locations={[0, 0.48, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <View className="flex-1 items-center justify-center px-margin">
        <Animated.View style={[{ alignItems: "center" }, textStyle]}>
          <Display className="text-center text-[48px] leading-[56px]">{bunkerName}</Display>
          <Text className="mt-2 text-center text-[17px] leading-[24px] text-foreground/85">
            Hello Dear, Come Near
          </Text>
        </Animated.View>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => onFinishRef.current()}
        className="absolute bottom-8 self-center rounded-full px-5 py-2.5 active:opacity-70"
        style={{ backgroundColor: "rgba(15, 16, 40, 0.65)", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }}
      >
        <Text className="text-[13px] font-medium text-foreground">Skip →</Text>
      </Pressable>
    </View>
  );
}
