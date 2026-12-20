import { useEffect } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { Text } from "@/components/ui/Text";

import {
  MODE_LIST,
  MODE_THEMES,
  type ModeThemeSpec,
  TD_FONTS,
  type TruthDareIntensity,
  type TruthDareModeId,
} from "../config/theme";
import { CONSENT_REMINDER_TEXT } from "../safety";
import { ChunkyPartyButton } from "./ChunkyPartyButton";

const INTENSITIES: readonly { id: TruthDareIntensity; label: string; tag: string }[] = [
  { id: "mild", label: "Mild", tag: "Warm up" },
  { id: "medium", label: "Medium", tag: "Balanced" },
  { id: "spicy", label: "Spicy", tag: "Boldest" },
];

function AnimatedModeCard({
  spec,
  selected,
  ageConfirmed,
  onSelect,
}: {
  spec: ModeThemeSpec;
  selected: boolean;
  ageConfirmed: boolean;
  onSelect: () => void;
}) {
  const scale = useSharedValue(selected ? 1.02 : 1);

  useEffect(() => {
    scale.value = withSpring(selected ? 1.02 : 0.99, { damping: 14, stiffness: 220 });
  }, [scale, selected]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable onPress={onSelect} accessibilityRole="button" accessibilityLabel={`${spec.title} mode`}>
      <Animated.View
        style={[
          cardStyle,
          {
            backgroundColor: spec.panel,
            borderRadius: 24,
            padding: 16,
            borderWidth: selected ? 2 : 1,
            borderColor: selected ? spec.primary : "rgba(255,255,255,0.12)",
            shadowColor: selected ? spec.primary : "#000000",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: selected ? 0.5 : 0.28,
            shadowRadius: selected ? 18 : 8,
          },
        ]}
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2.5">
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 14,
                backgroundColor: `${spec.primary}28`,
                borderWidth: 1,
                borderColor: `${spec.primary}88`,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text className="text-[20px]">{spec.icon}</Text>
            </View>
            <View>
              <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 20, fontWeight: "700", color: spec.text }}>
                {spec.title}
              </Text>
              <View className="flex-row items-center gap-1.5 mt-0.5">
                {[spec.primary, spec.secondary, spec.tertiary].map((hex) => (
                  <View key={hex} style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: hex }} />
                ))}
              </View>
            </View>
          </View>

          <View
            className="rounded-full px-3 py-1"
            style={{
              backgroundColor: selected ? spec.primary : "rgba(255,255,255,0.1)",
            }}
          >
            <Text
              style={{
                fontFamily: TD_FONTS.heading,
                fontSize: 11,
                fontWeight: "700",
                color: selected && spec.id !== "dark" ? "#14123A" : "#FFFFFF",
              }}
            >
              {spec.requiresAgeGate && !ageConfirmed ? `🔒 ${spec.ageLabel}` : spec.ageLabel}
            </Text>
          </View>
        </View>

        <Text
          className="mt-2.5"
          style={{ fontFamily: TD_FONTS.body, fontSize: 13, lineHeight: 19, color: spec.muted }}
        >
          {spec.subtitle}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/** Step 1 Mode Select screen: glassmorphism animated theme cards, intensity selector, consent bar & 18+ gate. */
export function ModeSelectScreen({
  mode,
  intensity,
  ageConfirmed,
  soundEnabled,
  previewNote,
  onSelectMode,
  onSelectIntensity,
  onToggleSound,
  onContinuePreview,
  onBack,
}: {
  mode: TruthDareModeId;
  intensity: TruthDareIntensity;
  ageConfirmed: boolean;
  soundEnabled: boolean;
  previewNote: boolean;
  onSelectMode: (m: TruthDareModeId) => void;
  onSelectIntensity: (i: TruthDareIntensity) => void;
  onToggleSound: () => void;
  onContinuePreview: () => void;
  onBack: () => void;
}) {
  const activeTheme = MODE_THEMES[mode];

  return (
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: "space-between",
        paddingHorizontal: 18,
        paddingVertical: 14,
      }}
    >
      {/* Top Nav Bar */}
      <View className="flex-row items-center justify-between gap-2">
        <Pressable
          onPress={onBack}
          className="shrink-0 rounded-full px-3.5 py-2 active:scale-[0.95]"
          style={{ backgroundColor: activeTheme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}
        >
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
            ← Back
          </Text>
        </Pressable>

        <View
          className="rounded-full px-3 py-1"
          style={{ backgroundColor: `${activeTheme.primary}22`, borderWidth: 1, borderColor: activeTheme.panelBorder }}
        >
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: activeTheme.primary }}>
            CHOOSE MODE &amp; SPICE
          </Text>
        </View>

        <Pressable
          onPress={onToggleSound}
          className="shrink-0 rounded-full px-3 py-2 active:scale-[0.95]"
          style={{ backgroundColor: activeTheme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}
        >
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 12, color: "#FFFFFF" }}>
            {soundEnabled ? "🔊 FX" : "🔇 MUTE"}
          </Text>
        </Pressable>
      </View>

      {/* Main Content */}
      <View className="w-full max-w-[400px] self-center gap-4 py-4">
        <View className="items-center gap-1">
          <Text
            style={{
              fontFamily: TD_FONTS.heading,
              fontSize: 32,
              fontWeight: "700",
              letterSpacing: 1.5,
              color: "#FFFFFF",
              textShadowColor: activeTheme.primary,
              textShadowOffset: { width: 0, height: 2 },
              textShadowRadius: 16,
            }}
          >
            TRUTH &amp; DARE
          </Text>
          <Text style={{ fontFamily: TD_FONTS.body, fontSize: 13, color: activeTheme.muted }}>
            Pick a vibe — colors, particles &amp; mood shift live
          </Text>
        </View>

        {/* Three Large Mode Cards */}
        <View className="gap-3">
          {MODE_LIST.map((spec) => (
            <AnimatedModeCard
              key={spec.id}
              spec={spec}
              selected={mode === spec.id}
              ageConfirmed={ageConfirmed}
              onSelect={() => onSelectMode(spec.id)}
            />
          ))}
        </View>

        {/* Intensity Slider */}
        <View
          className="gap-2.5 p-3.5"
          style={{
            backgroundColor: activeTheme.panel,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: activeTheme.panelBorder,
          }}
        >
          <View className="flex-row items-center justify-between px-1">
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
              INTENSITY FILTER
            </Text>
            <Text style={{ fontFamily: TD_FONTS.body, fontSize: 11, color: activeTheme.primary }}>
              {activeTheme.title} • {intensity.toUpperCase()}
            </Text>
          </View>
          <View className="flex-row gap-2">
            {INTENSITIES.map((item) => {
              const active = intensity === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => onSelectIntensity(item.id)}
                  className="flex-1 items-center rounded-[14px] py-2 active:scale-[0.96]"
                  style={{
                    backgroundColor: active ? activeTheme.primary : "rgba(0,0,0,0.35)",
                    borderWidth: 1,
                    borderColor: active ? "#FFFFFF" : "rgba(255,255,255,0.1)",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: TD_FONTS.heading,
                      fontSize: 13,
                      fontWeight: "700",
                      color: active && mode !== "dark" ? "#14123A" : "#FFFFFF",
                    }}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={{
                      fontFamily: TD_FONTS.body,
                      fontSize: 10,
                      color: active && mode !== "dark" ? "#14123A" : activeTheme.muted,
                    }}
                  >
                    {item.tag}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Visible Consent Reminder */}
        <View
          className="rounded-[16px] px-3.5 py-2.5"
          style={{
            backgroundColor: "rgba(0,0,0,0.32)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.1)",
          }}
        >
          <Text
            className="text-center"
            style={{ fontFamily: TD_FONTS.body, fontSize: 11.5, lineHeight: 16, color: activeTheme.muted }}
          >
            {CONSENT_REMINDER_TEXT}
          </Text>
        </View>

        {/* Primary Action */}
        <ChunkyPartyButton
          label={`ENTER ${activeTheme.title.toUpperCase()} TABLE →`}
          color={activeTheme.primary}
          bottomColor={activeTheme.primaryDark}
          textColor={mode === "dark" ? "#FFFFFF" : "#14123A"}
          glowColor={activeTheme.glow}
          onPress={onContinuePreview}
        />
      </View>

      <View style={{ height: 6 }} />
    </ScrollView>
  );
}
