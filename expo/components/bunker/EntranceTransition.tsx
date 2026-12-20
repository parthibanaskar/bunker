import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Display } from "@/components/bunker/Display";
import { Text } from "@/components/ui/Text";
import { palette } from "@/lib/theme";

const ENTER_BG = require("../../assets/enter-bg.jpg");

type FireflySpec = {
  id: string;
  top: `${number}%`;
  left: `${number}%`;
  size: number;
  color: string;
  delay: number;
  driftY: number;
  driftX: number;
};

const FIREFLIES: FireflySpec[] = [
  { id: "f1", top: "18%", left: "16%", size: 6, color: "#fde68a", delay: 200, driftY: -42, driftX: 12 },
  { id: "f2", top: "24%", left: "78%", size: 5, color: "#e9d5ff", delay: 500, driftY: -36, driftX: -14 },
  { id: "f3", top: "36%", left: "26%", size: 4, color: "#fef08a", delay: 900, driftY: -48, driftX: 10 },
  { id: "f4", top: "42%", left: "68%", size: 7, color: "#fde68a", delay: 350, driftY: -38, driftX: -10 },
  { id: "f5", top: "54%", left: "14%", size: 5, color: "#ddd6fe", delay: 1100, driftY: -44, driftX: 14 },
  { id: "f6", top: "58%", left: "82%", size: 4, color: "#fef08a", delay: 750, driftY: -32, driftX: -12 },
  { id: "f7", top: "68%", left: "32%", size: 6, color: "#fde68a", delay: 1300, driftY: -50, driftX: 8 },
  { id: "f8", top: "72%", left: "62%", size: 5, color: "#e9d5ff", delay: 600, driftY: -40, driftX: -8 },
  { id: "f9", top: "78%", left: "22%", size: 4, color: "#fef08a", delay: 1500, driftY: -36, driftX: 10 },
  { id: "f10", top: "82%", left: "74%", size: 6, color: "#fde68a", delay: 1000, driftY: -46, driftX: -12 },
];

function Firefly({ spec }: { spec: FireflySpec }) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(0);
  const translateX = useSharedValue(0);

  useEffect(() => {
    opacity.value = withDelay(
      spec.delay,
      withRepeat(
        withSequence(
          withTiming(0.9, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.2, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
    translateY.value = withDelay(
      spec.delay,
      withTiming(spec.driftY, { duration: 6800, easing: Easing.out(Easing.quad) }),
    );
    translateX.value = withDelay(
      spec.delay,
      withRepeat(
        withSequence(
          withTiming(spec.driftX, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
          withTiming(-spec.driftX * 0.5, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
  }, [opacity, spec.delay, spec.driftX, spec.driftY, translateX, translateY]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { translateX: translateX.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          top: spec.top,
          left: spec.left,
          width: spec.size,
          height: spec.size,
          borderRadius: spec.size / 2,
          backgroundColor: spec.color,
          shadowColor: spec.color,
          shadowOpacity: 0.9,
          shadowRadius: spec.size * 2,
          shadowOffset: { width: 0, height: 0 },
        },
        style,
      ]}
    />
  );
}

type EntranceTransitionProps = {
  bunkerName: string;
  durationMs?: number;
  onFinish: () => void;
};

/** 8-second starry-night camera drift and firefly animation synced to entrance.mp3. */
export function EntranceTransition({ bunkerName, durationMs = 8000, onFinish }: EntranceTransitionProps) {
  const bgScale = useSharedValue(1);
  const bgShiftY = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(10);
  const containerOpacity = useSharedValue(1);

  useEffect(() => {
    bgScale.value = withTiming(1.14, { duration: durationMs, easing: Easing.out(Easing.quad) });
    bgShiftY.value = withTiming(-16, { duration: durationMs, easing: Easing.inOut(Easing.quad) });

    textOpacity.value = withSequence(
      withDelay(200, withTiming(1, { duration: 1400, easing: Easing.out(Easing.cubic) })),
      withDelay(Math.max(0, durationMs - 2600), withTiming(0, { duration: 1000, easing: Easing.inOut(Easing.quad) })),
    );
    textTranslateY.value = withDelay(200, withTiming(0, { duration: 1600, easing: Easing.out(Easing.cubic) }));

    containerOpacity.value = withDelay(
      Math.max(0, durationMs - 900),
      withTiming(0, { duration: 900, easing: Easing.inOut(Easing.quad) }),
    );

    const timer = setTimeout(onFinish, durationMs);
    return () => clearTimeout(timer);
  }, [bgScale, bgShiftY, containerOpacity, durationMs, onFinish, textOpacity, textTranslateY]);

  const bgStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bgScale.value }, { translateY: bgShiftY.value }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  const fadeOutStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFillObject, { backgroundColor: palette.dark.background, zIndex: 50 }, fadeOutStyle]}>
      <Animated.View style={[StyleSheet.absoluteFillObject, bgStyle]}>
        <Image source={ENTER_BG} style={StyleSheet.absoluteFillObject} contentFit="cover" contentPosition="bottom" />
        <LinearGradient
          colors={["rgba(11, 13, 36, 0.28)", "rgba(11, 13, 36, 0.56)", "rgba(11, 13, 36, 0.22)"]}
          locations={[0, 0.48, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      </Animated.View>

      {FIREFLIES.map((spec) => (
        <Firefly key={spec.id} spec={spec} />
      ))}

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
        onPress={onFinish}
        className="absolute bottom-8 self-center px-4 py-2 active:opacity-70"
      >
        <Text className="text-[13px] text-foreground/60">Tap to skip</Text>
      </Pressable>
    </Animated.View>
  );
}
