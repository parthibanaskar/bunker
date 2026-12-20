import { useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { Text } from "@/components/ui/Text";
import {
  type CarromPhysicsConfig,
  DEFAULT_CARROM_PHYSICS_CONFIG,
} from "@/carrom/config/physicsConfig";
import { CARROM_FONTS, CARROM_PALETTE } from "@/carrom/config/theme";
import { tick } from "@/lib/haptics";

export function CarromChunkyButton({
  label,
  color = CARROM_PALETTE.accent,
  bottomColor = "#B88B14",
  textColor = "#1B1410",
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
            fontFamily: CARROM_FONTS.heading,
            fontSize: small ? 13 : 17,
            fontWeight: "700",
            color: textColor,
            letterSpacing: 0.7,
          }}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/** Baseline rail slider letting the player slide the striker smoothly left/right cleanly inside legal limits. */
export function BaselineSlider({
  t,
  disabled,
  hapticsEnabled,
  onChange,
}: {
  t: number;
  disabled: boolean;
  hapticsEnabled: boolean;
  onChange: (nextT: number) => void;
}) {
  const [barW, setBarW] = useState(260);
  const lastStep = useRef(0);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .minDistance(1)
        .runOnJS(true)
        .onUpdate((e) => {
          const half = Math.max(80, barW * 0.5);
          const next = Math.max(-1, Math.min(1, (e.x - half) / (half - 16)));
          onChange(next);
          const notch = Math.round(next * 10);
          if (hapticsEnabled && notch !== lastStep.current) {
            lastStep.current = notch;
            tick();
          }
        }),
    [barW, disabled, hapticsEnabled, onChange],
  );

  const knobLeft = ((t + 1) * 0.5) * Math.max(100, barW - 36);

  return (
    <View style={{ alignItems: "center", width: "100%", maxWidth: 320, gap: 4 }}>
      <GestureDetector gesture={pan}>
        <View
          onLayout={(e) => setBarW(e.nativeEvent.layout.width)}
          style={{
            width: "100%",
            height: 36,
            borderRadius: 18,
            backgroundColor: CARROM_PALETTE.panelSolid,
            borderWidth: 1.5,
            borderColor: CARROM_PALETTE.brass,
            justifyContent: "center",
            paddingHorizontal: 6,
            position: "relative",
            opacity: disabled ? 0.45 : 1,
          }}
        >
          <View style={{ height: 4, borderRadius: 4, backgroundColor: "rgba(255, 201, 60, 0.22)" }} />
          <View
            style={{
              position: "absolute",
              left: knobLeft + 4,
              width: 28,
              height: 28,
              borderRadius: 99,
              backgroundColor: CARROM_PALETTE.strikerCore,
              borderWidth: 2.5,
              borderColor: CARROM_PALETTE.brass,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: CARROM_PALETTE.espresso }} />
          </View>
        </View>
      </GestureDetector>
      <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 10, fontWeight: "700", color: CARROM_PALETTE.muted }}>
        SLIDE STRIKER ALONG BASELINE
      </Text>
    </View>
  );
}

/** Side fine-aim nudge bar for micro-degree angle adjustments. */
export function CarromFineAimBar({
  disabled,
  onDeltaAngle,
}: {
  disabled: boolean;
  onDeltaAngle: (deltaRad: number) => void;
}) {
  const prevY = useRef(0);
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .minDistance(2)
        .runOnJS(true)
        .onStart(() => {
          prevY.current = 0;
        })
        .onUpdate((e) => {
          const delta = e.translationY - prevY.current;
          prevY.current = e.translationY;
          onDeltaAngle(delta * 0.0022);
        }),
    [disabled, onDeltaAngle],
  );

  return (
    <View style={{ alignItems: "center", gap: 3 }}>
      <GestureDetector gesture={pan}>
        <View
          style={{
            width: 26,
            height: 112,
            borderRadius: 13,
            backgroundColor: CARROM_PALETTE.panelSolid,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.2)",
            justifyContent: "space-evenly",
            alignItems: "center",
            paddingVertical: 8,
            opacity: disabled ? 0.45 : 1,
          }}
        >
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={{ width: 12, height: 2, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.3)" }} />
          ))}
        </View>
      </GestureDetector>
      <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 9, fontWeight: "700", color: CARROM_PALETTE.muted }}>
        AIM
      </Text>
    </View>
  );
}

const CARROM_TUNER_ROWS: readonly {
  key: keyof CarromPhysicsConfig;
  label: string;
  step: number;
  min: number;
  max: number;
}[] = [
  { key: "surfaceFriction", label: "Board Powder Friction", step: 0.06, min: 0.12, max: 1.5 },
  { key: "restitutionPiece", label: "Disc Elasticity", step: 0.03, min: 0.65, max: 0.98 },
  { key: "restitutionWall", label: "Frame Rebound", step: 0.03, min: 0.6, max: 0.96 },
  { key: "strikerMass", label: "Striker Mass", step: 0.15, min: 1.4, max: 3.5 },
  { key: "rimPullStrength", label: "Pocket Rim Assist", step: 15, min: 0, max: 200 },
  { key: "stopSpeed", label: "Stop Threshold", step: 0.4, min: 0.8, max: 6 },
];

export function CarromTunerModal({
  visible,
  config,
  onChange,
  onClose,
}: {
  visible: boolean;
  config: CarromPhysicsConfig;
  onChange: (next: CarromPhysicsConfig) => void;
  onClose: () => void;
}) {
  if (!visible) return null;

  const nudge = (row: (typeof CARROM_TUNER_ROWS)[number], dir: 1 | -1) => {
    const val = Math.max(row.min, Math.min(row.max, Number((config[row.key] + dir * row.step).toFixed(2))));
    onChange({ ...config, [row.key]: val });
  };

  return (
    <Modal transparent animationType="fade" visible={visible}>
      <View className="flex-1 items-center justify-center bg-black/75 px-4">
        <View
          style={{
            width: "100%",
            maxWidth: 400,
            maxHeight: "86%",
            backgroundColor: CARROM_PALETTE.panelSolid,
            borderRadius: 22,
            borderWidth: 1.5,
            borderColor: CARROM_PALETTE.brass,
            padding: 18,
          }}
        >
          <View className="flex-row items-center justify-between mb-3">
            <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 20, fontWeight: "700", color: CARROM_PALETTE.accent }}>
              CARROM TUNER (120 Hz)
            </Text>
            <Pressable onPress={onClose}>
              <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 14, color: CARROM_PALETTE.muted }}>CLOSE</Text>
            </Pressable>
          </View>

          <ScrollView className="gap-2">
            {CARROM_TUNER_ROWS.map((row) => (
              <View
                key={row.key}
                className="flex-row items-center justify-between rounded-[12px] bg-[#1B1410]/85 px-3 py-2 mb-1.5"
              >
                <View>
                  <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 13, fontWeight: "600", color: "#FFFFFF" }}>
                    {row.label}
                  </Text>
                  <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 14, color: CARROM_PALETTE.accent }}>
                    {config[row.key]}
                  </Text>
                </View>
                <View className="flex-row gap-2">
                  <CarromChunkyButton label="−" color="#3D2E25" bottomColor="#1E140E" textColor="#FFFFFF" small onPress={() => nudge(row, -1)} />
                  <CarromChunkyButton label="+" color="#3D2E25" bottomColor="#1E140E" textColor="#FFFFFF" small onPress={() => nudge(row, 1)} />
                </View>
              </View>
            ))}
          </ScrollView>

          <View className="flex-row gap-2.5 mt-3">
            <View className="flex-1">
              <CarromChunkyButton
                label="RESET"
                color="#3D2E25"
                bottomColor="#1E140E"
                textColor="#FFFFFF"
                small
                onPress={() => onChange(DEFAULT_CARROM_PHYSICS_CONFIG)}
              />
            </View>
            <View className="flex-1">
              <CarromChunkyButton label="DONE" small onPress={onClose} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
