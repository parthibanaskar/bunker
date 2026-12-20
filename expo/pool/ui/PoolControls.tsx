import { useCallback, useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { DEFAULT_POOL_PHYSICS_CONFIG, type PoolPhysicsConfig } from "@/pool/config/physicsConfig";
import { POOL_FONTS, POOL_PALETTE } from "@/pool/config/theme";

/** Chunky dark-luxury rounded button with bottom edge & press-down squash animation. */
export function PoolChunkyButton({
  label,
  color = POOL_PALETTE.accent,
  bottomColor = POOL_PALETTE.accentDark,
  textColor = "#0B0F14",
  small,
  disabled,
  onPress,
}: {
  label: string;
  color?: string;
  bottomColor?: string;
  textColor?: string;
  small?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const press = useSharedValue(0);
  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: press.value * 2.5 },
      { scaleX: 1 + press.value * 0.02 },
      { scaleY: 1 - press.value * 0.04 },
    ],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={() => {
        press.value = withSpring(1, { damping: 14, stiffness: 320 });
      }}
      onPressOut={() => {
        press.value = withSpring(0, { damping: 12, stiffness: 260 });
      }}
      onPress={onPress}
      style={{ opacity: disabled ? 0.45 : 1 }}
    >
      <Animated.View
        style={[
          animStyle,
          {
            backgroundColor: color,
            borderBottomWidth: small ? 3 : 5,
            borderBottomColor: bottomColor,
            borderRadius: small ? 12 : 16,
            paddingHorizontal: small ? 12 : 22,
            paddingVertical: small ? 7 : 12,
            alignItems: "center",
            justifyContent: "center",
          },
        ]}
      >
        <Text
          style={{
            fontFamily: POOL_FONTS.heading,
            fontSize: small ? 13 : 17,
            fontWeight: "700",
            color: textColor,
            letterSpacing: 0.8,
          }}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/** Mini cue-ball selector where player taps or drags to pick top/draw/left/right English spin. */
export function SpinSelector({
  spinX,
  spinY,
  disabled,
  onChange,
}: {
  spinX: number;
  spinY: number;
  disabled?: boolean;
  onChange: (x: number, y: number) => void;
}) {
  const size = 56;
  const r = size * 0.5;

  const updateFromPoint = useCallback(
    (px: number, py: number) => {
      const dx = (px - r) / (r - 6);
      const dy = (r - py) / (r - 6);
      const mag = Math.hypot(dx, dy);
      if (mag > 1) {
        onChange(dx / mag, dy / mag);
      } else {
        onChange(dx, dy);
      }
    },
    [onChange, r],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .runOnJS(true)
        .onUpdate((e) => updateFromPoint(e.x, e.y)),
    [disabled, updateFromPoint],
  );
  const tap = useMemo(
    () =>
      Gesture.Tap()
        .enabled(!disabled)
        .runOnJS(true)
        .onEnd((e, ok) => {
          if (ok) {
            tick();
            updateFromPoint(e.x, e.y);
          }
        }),
    [disabled, updateFromPoint],
  );

  const combined = useMemo(() => Gesture.Exclusive(pan, tap), [pan, tap]);
  const dotX = r + spinX * (r - 8);
  const dotY = r - spinY * (r - 8);

  return (
    <View style={{ alignItems: "center", gap: 4 }}>
      <GestureDetector gesture={combined}>
        <View
          style={{
            width: size,
            height: size,
            borderRadius: 99,
            backgroundColor: POOL_PALETTE.cueBall,
            borderWidth: 2,
            borderColor: POOL_PALETTE.brass,
            justifyContent: "center",
            alignItems: "center",
            position: "relative",
            opacity: disabled ? 0.5 : 1,
          }}
        >
          <View style={{ position: "absolute", width: 1, height: size - 12, backgroundColor: "rgba(0,0,0,0.14)" }} />
          <View style={{ position: "absolute", width: size - 12, height: 1, backgroundColor: "rgba(0,0,0,0.14)" }} />
          <View
            style={{
              position: "absolute",
              left: dotX - 5,
              top: dotY - 5,
              width: 10,
              height: 10,
              borderRadius: 99,
              backgroundColor: "#DA2B38",
              borderWidth: 1.5,
              borderColor: "#FFFFFF",
            }}
          />
        </View>
      </GestureDetector>
      <Pressable onPress={() => onChange(0, 0)} disabled={disabled}>
        <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 10, fontWeight: "700", color: POOL_PALETTE.muted }}>
          SPIN
        </Text>
      </Pressable>
    </View>
  );
}

/** Pull-back power bar on side edge: drag downward to charge cue stick, release to strike. */
export function PowerPullBar({
  disabled,
  hapticsEnabled,
  onPullChange,
  onShoot,
}: {
  disabled: boolean;
  hapticsEnabled: boolean;
  onPullChange: (p: number) => void;
  onShoot: (p: number) => void;
}) {
  const [pull, setPull] = useState(0);
  const pullRef = useRef(0);
  const lastStepRef = useRef(0);
  const barH = 116;

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .minDistance(2)
        .runOnJS(true)
        .onUpdate((e) => {
          const next = Math.max(0, Math.min(1, e.translationY / 95));
          pullRef.current = next;
          setPull(next);
          onPullChange(next);
          const notch = Math.floor(next * 8);
          if (hapticsEnabled && notch !== lastStepRef.current) {
            lastStepRef.current = notch;
            tick();
          }
        })
        .onEnd(() => {
          const finalPower = pullRef.current;
          pullRef.current = 0;
          setPull(0);
          onPullChange(0);
          lastStepRef.current = 0;
          if (finalPower >= 0.06) {
            onShoot(finalPower);
          }
        }),
    [disabled, hapticsEnabled, onPullChange, onShoot],
  );

  return (
    <View style={{ alignItems: "center", gap: 4 }}>
      <GestureDetector gesture={pan}>
        <View
          style={{
            width: 34,
            height: barH,
            borderRadius: 17,
            backgroundColor: POOL_PALETTE.panelSolid,
            borderWidth: 1.5,
            borderColor: pull > 0.85 ? "#FF4D5E" : POOL_PALETTE.brass,
            padding: 4,
            justifyContent: "flex-start",
            overflow: "hidden",
            opacity: disabled ? 0.45 : 1,
          }}
        >
          <View
            style={{
              width: "100%",
              height: `${Math.max(10, Math.round(pull * 100))}%`,
              borderRadius: 12,
              backgroundColor: pull > 0.85 ? "#FF4D5E" : pull > 0.5 ? POOL_PALETTE.accent : "#2ED47A",
            }}
          />
        </View>
      </GestureDetector>
      <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 11, fontWeight: "700", color: POOL_PALETTE.accent }}>
        {pull > 0.05 ? `${Math.round(pull * 100)}%` : "PULL"}
      </Text>
    </View>
  );
}

/** Precision fine-aim drag bar along the edge for micro-angle adjustments. */
export function FineAimBar({
  disabled,
  onDeltaAngle,
}: {
  disabled: boolean;
  onDeltaAngle: (deltaRad: number) => void;
}) {
  const prevRef = useRef(0);
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .minDistance(2)
        .runOnJS(true)
        .onStart(() => {
          prevRef.current = 0;
        })
        .onUpdate((e) => {
          const deltaPx = e.translationY - prevRef.current;
          prevRef.current = e.translationY;
          onDeltaAngle(deltaPx * 0.0022);
        }),
    [disabled, onDeltaAngle],
  );

  return (
    <View style={{ alignItems: "center", gap: 4 }}>
      <GestureDetector gesture={pan}>
        <View
          style={{
            width: 28,
            height: 112,
            borderRadius: 14,
            backgroundColor: POOL_PALETTE.panelSolid,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.18)",
            justifyContent: "space-evenly",
            alignItems: "center",
            paddingVertical: 8,
            opacity: disabled ? 0.45 : 1,
          }}
        >
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={{ width: 14, height: 2, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.3)" }} />
          ))}
        </View>
      </GestureDetector>
      <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 10, fontWeight: "700", color: POOL_PALETTE.muted }}>
        AIM
      </Text>
    </View>
  );
}

const TUNER_ROWS: readonly { key: keyof PoolPhysicsConfig; label: string; step: number; min: number; max: number }[] = [
  { key: "slidingFriction", label: "Sliding Friction", step: 0.25, min: 0.5, max: 6 },
  { key: "rollingFriction", label: "Rolling Friction", step: 0.06, min: 0.15, max: 1.8 },
  { key: "restitutionBall", label: "Ball Elasticity", step: 0.02, min: 0.75, max: 0.99 },
  { key: "restitutionRail", label: "Rail Elasticity", step: 0.03, min: 0.55, max: 0.95 },
  { key: "topSpinStrength", label: "Follow Spin", step: 0.08, min: 0.2, max: 1.5 },
  { key: "backSpinStrength", label: "Draw Spin", step: 0.08, min: 0.2, max: 1.5 },
  { key: "sideSpinStrength", label: "Side English", step: 0.08, min: 0.1, max: 1.4 },
  { key: "stopSpeed", label: "Stop Threshold", step: 0.4, min: 0.8, max: 6 },
];

/** Live physics debug tuning modal exposing every constant from pool/config/physicsConfig.ts. */
export function PoolTunerModal({
  visible,
  config,
  onChange,
  onClose,
}: {
  visible: boolean;
  config: PoolPhysicsConfig;
  onChange: (next: PoolPhysicsConfig) => void;
  onClose: () => void;
}) {
  if (!visible) return null;

  const nudge = (row: (typeof TUNER_ROWS)[number], dir: 1 | -1) => {
    const val = Math.max(row.min, Math.min(row.max, Number((config[row.key] + dir * row.step).toFixed(2))));
    onChange({ ...config, [row.key]: val });
  };

  return (
    <Modal transparent animationType="fade" visible={visible}>
      <View className="flex-1 items-center justify-center bg-black/75 px-4">
        <View
          style={{
            width: "100%",
            maxWidth: 420,
            maxHeight: "86%",
            backgroundColor: POOL_PALETTE.panelSolid,
            borderRadius: 22,
            borderWidth: 1.5,
            borderColor: POOL_PALETTE.brass,
            padding: 18,
          }}
        >
          <View className="flex-row items-center justify-between mb-3">
            <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 20, fontWeight: "700", color: POOL_PALETTE.accent }}>
              PHYSICS TUNER (120 Hz)
            </Text>
            <Pressable onPress={onClose}>
              <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 14, color: POOL_PALETTE.muted }}>CLOSE</Text>
            </Pressable>
          </View>

          <ScrollView className="gap-2">
            {TUNER_ROWS.map((row) => (
              <View
                key={row.key}
                className="flex-row items-center justify-between rounded-[12px] bg-[#0B0F14]/80 px-3 py-2 mb-1.5"
              >
                <View>
                  <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 13, fontWeight: "600", color: "#FFFFFF" }}>
                    {row.label}
                  </Text>
                  <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 14, color: POOL_PALETTE.accent }}>
                    {config[row.key]}
                  </Text>
                </View>
                <View className="flex-row gap-2">
                  <PoolChunkyButton label="−" color="#263140" bottomColor="#111720" textColor="#FFFFFF" small onPress={() => nudge(row, -1)} />
                  <PoolChunkyButton label="+" color="#263140" bottomColor="#111720" textColor="#FFFFFF" small onPress={() => nudge(row, 1)} />
                </View>
              </View>
            ))}
          </ScrollView>

          <View className="flex-row gap-2.5 mt-3">
            <View className="flex-1">
              <PoolChunkyButton
                label="RESET DEFAULTS"
                color="#2A3544"
                bottomColor="#121821"
                textColor="#FFFFFF"
                small
                onPress={() => onChange(DEFAULT_POOL_PHYSICS_CONFIG)}
              />
            </View>
            <View className="flex-1">
              <PoolChunkyButton label="DONE" small onPress={onClose} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
