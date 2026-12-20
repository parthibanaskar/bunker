import { useEffect } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Text } from "@/components/ui/Text";

import { PARTY_I18N, type PartyLang } from "../config/i18n";
import { type ModeThemeSpec, TD_FONTS } from "../config/theme";
import { CONSENT_REMINDER_TEXT } from "../safety";
import { ChunkyPartyButton } from "./ChunkyPartyButton";

/** Splash & Home Screen with animated party emblem, localization & quick access controls. */
export function HomeScreen({
  theme,
  lang,
  totalDeckCount,
  customCount,
  partnerLabel,
  onPlaySynced,
  onPlay,
  onOpenPacks,
  onOpenSettings,
  onBackToGames,
}: {
  theme: ModeThemeSpec;
  lang: PartyLang;
  totalDeckCount: number;
  customCount: number;
  partnerLabel?: string | null;
  onPlaySynced?: () => void;
  onPlay: () => void;
  onOpenPacks: () => void;
  onOpenSettings: () => void;
  onBackToGames: () => void;
}) {
  const strings = PARTY_I18N[lang];
  const floatY = useSharedValue(0);

  useEffect(() => {
    floatY.value = withRepeat(
      withSequence(withTiming(-6, { duration: 1600 }), withTiming(6, { duration: 1600 })),
      -1,
      true,
    );
  }, [floatY]);

  const emblemStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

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
      {/* Top Bar */}
      <View className="flex-row items-center justify-between gap-2">
        <Pressable
          onPress={onBackToGames}
          className="shrink-0 rounded-full px-3.5 py-2 active:scale-[0.95]"
          style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}
        >
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
            ← Games
          </Text>
        </Pressable>

        <Pressable
          onPress={onOpenSettings}
          className="shrink-0 rounded-full px-3.5 py-2 active:scale-[0.95]"
          style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.panelBorder }}
        >
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
            ⚙️ {strings.settingsLabel}
          </Text>
        </Pressable>
      </View>

      {/* Center Hero */}
      <View className="w-full max-w-[400px] self-center items-center gap-5 py-6">
        <Animated.View
          style={[
            emblemStyle,
            {
              width: 112,
              height: 112,
              borderRadius: 34,
              backgroundColor: theme.panel,
              borderWidth: 2,
              borderColor: theme.primary,
              alignItems: "center",
              justifyContent: "center",
              shadowColor: theme.primary,
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.55,
              shadowRadius: 24,
            },
          ]}
        >
          <Text className="text-[46px]">{theme.icon}</Text>
        </Animated.View>

        <View className="items-center gap-1.5">
          <Text
            style={{
              fontFamily: TD_FONTS.heading,
              fontSize: 38,
              lineHeight: 44,
              fontWeight: "700",
              letterSpacing: 1,
              color: "#FFFFFF",
              textAlign: "center",
              textShadowColor: theme.primary,
              textShadowRadius: 18,
            }}
          >
            TRUTH &amp; DARE
          </Text>
          <Text
            style={{
              fontFamily: TD_FONTS.body,
              fontSize: 14,
              lineHeight: 20,
              color: theme.muted,
              textAlign: "center",
            }}
          >
            {strings.homeTagline}
          </Text>
        </View>

        {/* Feature Highlights */}
        <View
          className="w-full flex-row flex-wrap gap-2 rounded-[20px] p-3.5"
          style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" }}
        >
          <View className="flex-1 min-w-[90px] items-center">
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 18, fontWeight: "700", color: theme.primary }}>
              {totalDeckCount}+
            </Text>
            <Text style={{ fontFamily: TD_FONTS.body, fontSize: 11, color: theme.muted }}>Curated Cards</Text>
          </View>
          <View className="flex-1 min-w-[90px] items-center">
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 18, fontWeight: "700", color: theme.secondary }}>
              2–12
            </Text>
            <Text style={{ fontFamily: TD_FONTS.body, fontSize: 11, color: theme.muted }}>Pass &amp; Play</Text>
          </View>
          <View className="flex-1 min-w-[90px] items-center">
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 18, fontWeight: "700", color: theme.tertiary }}>
              {customCount}
            </Text>
            <Text style={{ fontFamily: TD_FONTS.body, fontSize: 11, color: theme.muted }}>Custom Cards</Text>
          </View>
        </View>

        {/* Primary CTA */}
        <View className="w-full gap-3 pt-1">
          {onPlaySynced ? (
            <ChunkyPartyButton
              label={`💞 Synced for Two (${partnerLabel ?? "Partner"})`}
              color={theme.primary}
              bottomColor={theme.primaryDark}
              textColor={theme.id === "dark" ? "#FFFFFF" : "#14123A"}
              glowColor={theme.glow}
              onPress={onPlaySynced}
            />
          ) : null}

          <ChunkyPartyButton
            small={Boolean(onPlaySynced)}
            label={onPlaySynced ? `🎉 Pass & Play (2–12 Phones/Group)` : strings.playNow}
            color={onPlaySynced ? theme.secondary : theme.primary}
            bottomColor={onPlaySynced ? "#1E2B5C" : theme.primaryDark}
            textColor={onPlaySynced || theme.id === "dark" ? "#FFFFFF" : "#14123A"}
            glowColor={theme.glow}
            onPress={onPlay}
          />

          <View className="flex-row gap-3">
            <View className="flex-1 min-w-0">
              <ChunkyPartyButton
                small
                label={`📦 ${strings.packsLabel}`}
                color="rgba(255,255,255,0.14)"
                bottomColor="rgba(0,0,0,0.4)"
                textColor="#FFFFFF"
                onPress={onOpenPacks}
              />
            </View>
            <View className="flex-1 min-w-0">
              <ChunkyPartyButton
                small
                label={`⚙️ ${strings.settingsLabel}`}
                color="rgba(255,255,255,0.14)"
                bottomColor="rgba(0,0,0,0.4)"
                textColor="#FFFFFF"
                onPress={onOpenSettings}
              />
            </View>
          </View>
        </View>
      </View>

      {/* Safety Footer */}
      <View
        className="w-full max-w-[400px] self-center rounded-[16px] px-3.5 py-2.5"
        style={{ backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" }}
      >
        <Text style={{ fontFamily: TD_FONTS.body, fontSize: 11, lineHeight: 16, color: theme.muted, textAlign: "center" }}>
          🛡️ {CONSENT_REMINDER_TEXT}
        </Text>
      </View>
    </ScrollView>
  );
}
