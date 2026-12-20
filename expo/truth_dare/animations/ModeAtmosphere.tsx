import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Text } from "@/components/ui/Text";

import { MODE_THEMES, type TruthDareModeId } from "../config/theme";

interface AmbientSpec {
  id: string;
  xPct: number;
  yPct: number;
  size: number;
  duration: number;
  delay: number;
  glyph?: string;
}

const ORB_SPECS: readonly AmbientSpec[] = [
  { id: "p1", xPct: 10, yPct: 16, size: 12, duration: 2900, delay: 0, glyph: "♥" },
  { id: "p2", xPct: 84, yPct: 22, size: 16, duration: 3400, delay: 250, glyph: "✦" },
  { id: "p3", xPct: 24, yPct: 48, size: 10, duration: 3100, delay: 500, glyph: "♥" },
  { id: "p4", xPct: 76, yPct: 62, size: 14, duration: 3600, delay: 180, glyph: "✦" },
  { id: "p5", xPct: 16, yPct: 80, size: 18, duration: 3900, delay: 420, glyph: "♥" },
  { id: "p6", xPct: 88, yPct: 84, size: 12, duration: 3200, delay: 320, glyph: "✦" },
];

function FloatingParticle({
  spec,
  mode,
  color,
}: {
  spec: AmbientSpec;
  mode: TruthDareModeId;
  color: string;
}) {
  const drift = useSharedValue(0);

  useEffect(() => {
    drift.value = 0;
    drift.value = withDelay(
      spec.delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: spec.duration, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: spec.duration, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
  }, [drift, mode, spec.delay, spec.duration]);

  const animStyle = useAnimatedStyle(() => {
    const travelY = mode === "dark" ? -14 + drift.value * 28 : -22 + drift.value * 44;
    const travelX = (drift.value - 0.5) * (mode === "normal" ? 20 : 12);
    const scale = mode === "dark" ? 1 + drift.value * 0.45 : 0.85 + drift.value * 0.35;
    return {
      opacity: mode === "dark" ? 0.14 + drift.value * 0.14 : 0.28 + drift.value * 0.35,
      transform: [{ translateX: travelX }, { translateY: travelY }, { scale }],
    };
  });

  if (mode === "flirty") {
    return (
      <Animated.View
        pointerEvents="none"
        style={[animStyle, { position: "absolute", left: `${spec.xPct}%`, top: `${spec.yPct}%` }]}
      >
        <Text style={{ fontSize: spec.size + 4, color }}>{spec.glyph ?? "♥"}</Text>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        animStyle,
        {
          position: "absolute",
          left: `${spec.xPct}%`,
          top: `${spec.yPct}%`,
          width: mode === "dark" ? spec.size * 5.2 : spec.size,
          height: mode === "dark" ? spec.size * 5.2 : spec.size,
          borderRadius: 999,
          backgroundColor: color,
        },
      ]}
    />
  );
}

/** Per-mode atmospheric particle backdrop + mode transition ritual flash/pulse. */
export function ModeAtmosphere({
  mode,
  transitionKey,
}: {
  mode: TruthDareModeId;
  transitionKey: number;
}) {
  const theme = MODE_THEMES[mode];
  const flash = useSharedValue(0);
  const heartbeat = useSharedValue(0);

  useEffect(() => {
    if (transitionKey <= 0) return;
    flash.value = withSequence(
      withTiming(0.28, { duration: 110 }),
      withTiming(0, { duration: 480, easing: Easing.out(Easing.quad) }),
    );
  }, [flash, transitionKey]);

  useEffect(() => {
    if (mode !== "dark") {
      heartbeat.value = 0;
      return;
    }
    heartbeat.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 350, easing: Easing.out(Easing.ease) }),
        withTiming(0.15, { duration: 220 }),
        withTiming(0.8, { duration: 260 }),
        withTiming(0, { duration: 850 }),
      ),
      -1,
      false,
    );
  }, [heartbeat, mode]);

  const flashStyle = useAnimatedStyle(() => ({
    opacity: flash.value,
  }));

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: mode === "dark" ? 0.08 + heartbeat.value * 0.16 : 0.18,
  }));

  const particleColors = [theme.primary, theme.secondary, theme.tertiary];

  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" }}>
      {/* Soft top nightlife glow orb */}
      <Animated.View
        style={[
          pulseStyle,
          {
            position: "absolute",
            top: -90,
            alignSelf: "center",
            width: 340,
            height: 220,
            borderRadius: 999,
            backgroundColor: theme.primary,
          },
        ]}
      />

      {/* Per-mode floating particles */}
      {ORB_SPECS.map((spec, idx) => (
        <FloatingParticle
          key={spec.id}
          spec={spec}
          mode={mode}
          color={particleColors[idx % particleColors.length]!}
        />
      ))}

      {/* Mode switch transition ritual shimmer */}
      <Animated.View
        style={[
          flashStyle,
          {
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: theme.primary,
          },
        ]}
      />
    </View>
  );
}
