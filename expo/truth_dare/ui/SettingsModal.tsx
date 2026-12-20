import { Modal, Pressable, ScrollView, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";

import { type PartyLang } from "../config/i18n";
import { type ModeThemeSpec, TD_FONTS } from "../config/theme";
import { type PartySettings } from "../game_logic/gameState";
import { ChunkyPartyButton } from "./ChunkyPartyButton";

function TogglePill({
  label,
  value,
  theme,
  onPress,
}: {
  label: string;
  value: boolean;
  theme: ModeThemeSpec;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center justify-between gap-3 rounded-[16px] px-3.5 py-3"
      style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" }}
    >
      <Text className="flex-1 min-w-0" style={{ fontFamily: TD_FONTS.body, fontSize: 13, fontWeight: "600", color: "#FFFFFF" }}>
        {label}
      </Text>
      <View
        className="shrink-0 rounded-full px-3 py-1"
        style={{ backgroundColor: value ? "#2ED47A" : "rgba(255,255,255,0.12)" }}
      >
        <Text
          style={{
            fontFamily: TD_FONTS.heading,
            fontSize: 11,
            fontWeight: "700",
            color: value ? "#14123A" : "#FFFFFF",
          }}
        >
          {value ? "ON" : "OFF"}
        </Text>
      </View>
    </Pressable>
  );
}

/** Settings Modal: Audio, Music Loop, Volume, Timer, Skip Cost, Language (EN/HI/BN) & AI Toggle. */
export function SettingsModal({
  visible,
  theme,
  settings,
  onUpdate,
  onClose,
}: {
  visible: boolean;
  theme: ModeThemeSpec;
  settings: PartySettings;
  onUpdate: (patch: Partial<PartySettings>) => void;
  onClose: () => void;
}) {
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sheetHeight = Math.max(360, Math.min(win.height - insets.top - insets.bottom - 36, 610));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View
        className="flex-1 items-center justify-end px-3"
        style={{
          backgroundColor: "rgba(5,6,14,0.84)",
          paddingTop: insets.top + 16,
          paddingBottom: Math.max(insets.bottom + 12, 16),
        }}
      >
        <Pressable
          onPress={onClose}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          accessibilityLabel="Close settings modal"
        />

        <View
          className="w-full max-w-[420px] rounded-[26px] p-4 gap-3 overflow-hidden"
          style={{
            height: sheetHeight,
            backgroundColor: theme.background,
            borderWidth: 1.5,
            borderColor: theme.primary,
          }}
        >
          <View className="flex-row items-center justify-between gap-2 shrink-0">
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 19, fontWeight: "700", color: "#FFFFFF" }}>
              ⚙️ Party Settings
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              className="h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
            >
              <Text style={{ fontSize: 15, fontWeight: "700", color: "#FFFFFF" }}>✕</Text>
            </Pressable>
          </View>

          <ScrollView
            style={{ flex: 1, minHeight: 0 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingBottom: 4 }}
          >
            <TogglePill
              label="🔊 Sound Effects"
              value={settings.soundEnabled}
              theme={theme}
              onPress={() => onUpdate({ soundEnabled: !settings.soundEnabled })}
            />
            <TogglePill
              label="🎵 Mode Ambient Music Loop"
              value={settings.musicEnabled}
              theme={theme}
              onPress={() => onUpdate({ musicEnabled: !settings.musicEnabled })}
            />
            <TogglePill
              label="📳 Haptic Feedback"
              value={settings.hapticsEnabled}
              theme={theme}
              onPress={() => onUpdate({ hapticsEnabled: !settings.hapticsEnabled })}
            />
            <TogglePill
              label="🏆 Score & Streak Tracking"
              value={settings.scoringEnabled}
              theme={theme}
              onPress={() => onUpdate({ scoringEnabled: !settings.scoringEnabled })}
            />
            <TogglePill
              label="🪜 Allow Prop Dares"
              value={settings.allowProps}
              theme={theme}
              onPress={() => onUpdate({ allowProps: !settings.allowProps })}
            />

            {/* Master Volume */}
            <View className="gap-2 rounded-[16px] p-3.5" style={{ backgroundColor: theme.panel }}>
              <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 12, fontWeight: "700", color: theme.muted }}>
                MASTER VOLUME ({Math.round(settings.masterVolume * 100)}%)
              </Text>
              <View className="flex-row gap-2">
                {[0.25, 0.5, 0.75, 1].map((vol) => {
                  const active = Math.abs(settings.masterVolume - vol) < 0.08;
                  return (
                    <Pressable
                      key={vol}
                      onPress={() => onUpdate({ masterVolume: vol })}
                      className="flex-1 rounded-full py-1.5 items-center"
                      style={{ backgroundColor: active ? theme.primary : "rgba(255,255,255,0.1)" }}
                    >
                      <Text
                        style={{
                          fontFamily: TD_FONTS.heading,
                          fontSize: 11,
                          fontWeight: "700",
                          color: active && theme.id !== "dark" ? "#14123A" : "#FFFFFF",
                        }}
                      >
                        {Math.round(vol * 100)}%
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Timer & Skip Cost */}
            <View className="gap-2 rounded-[16px] p-3.5" style={{ backgroundColor: theme.panel }}>
              <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 12, fontWeight: "700", color: theme.muted }}>
                TURN TIMER &amp; SKIP COST
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {[30, 45, 60, 90].map((sec) => {
                  const active = settings.timerSeconds === sec;
                  return (
                    <Pressable
                      key={sec}
                      onPress={() => onUpdate({ timerSeconds: sec })}
                      className="rounded-full px-3 py-1.5"
                      style={{ backgroundColor: active ? theme.primary : "rgba(255,255,255,0.1)" }}
                    >
                      <Text
                        style={{
                          fontFamily: TD_FONTS.heading,
                          fontSize: 11,
                          fontWeight: "700",
                          color: active && theme.id !== "dark" ? "#14123A" : "#FFFFFF",
                        }}
                      >
                        {sec}s
                      </Text>
                    </Pressable>
                  );
                })}
                {[0, 5].map((pen) => {
                  const active = settings.skipPenaltyPoints === pen;
                  return (
                    <Pressable
                      key={pen}
                      onPress={() => onUpdate({ skipPenaltyPoints: pen })}
                      className="rounded-full px-3 py-1.5"
                      style={{ backgroundColor: active ? theme.secondary : "rgba(255,255,255,0.1)" }}
                    >
                      <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: "#FFFFFF" }}>
                        {pen === 0 ? "Free Skip" : `-${pen} Skip Cost`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Language */}
            <View className="gap-2 rounded-[16px] p-3.5" style={{ backgroundColor: theme.panel }}>
              <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 12, fontWeight: "700", color: theme.muted }}>
                LANGUAGE
              </Text>
              <View className="flex-row gap-2">
                {(
                  [
                    { id: "en", label: "English" },
                    { id: "hi", label: "हिन्दी" },
                    { id: "bn", label: "বাংলা" },
                  ] as const satisfies readonly { id: PartyLang; label: string }[]
                ).map((l) => {
                  const active = settings.lang === l.id;
                  return (
                    <Pressable
                      key={l.id}
                      onPress={() => onUpdate({ lang: l.id })}
                      className="flex-1 rounded-full py-1.5 items-center"
                      style={{ backgroundColor: active ? theme.primary : "rgba(255,255,255,0.1)" }}
                    >
                      <Text
                        style={{
                          fontFamily: TD_FONTS.heading,
                          fontSize: 12,
                          fontWeight: "700",
                          color: active && theme.id !== "dark" ? "#14123A" : "#FFFFFF",
                        }}
                      >
                        {l.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Optional Custom Deck Endpoint */}
            <View className="gap-2 rounded-[16px] p-3.5" style={{ backgroundColor: theme.panel }}>
              <TogglePill
                label="✨ Enable Custom Deck Feed"
                value={settings.aiGeneratorEnabled}
                theme={theme}
                onPress={() => onUpdate({ aiGeneratorEnabled: !settings.aiGeneratorEnabled })}
              />
              {settings.aiGeneratorEnabled ? (
                <TextInput
                  value={settings.aiApiEndpoint}
                  onChangeText={(url) => onUpdate({ aiApiEndpoint: url })}
                  placeholder="Optional custom deck URL"
                  placeholderTextColor={theme.muted}
                  className="rounded-[12px] px-3 py-2 text-[12px] text-white"
                  style={{ backgroundColor: "rgba(0,0,0,0.3)", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" }}
                />
              ) : null}
            </View>
          </ScrollView>

          <View className="shrink-0 pt-1">
            <ChunkyPartyButton
              small
              label="Done"
              color="rgba(255,255,255,0.16)"
              bottomColor="rgba(0,0,0,0.45)"
              textColor="#FFFFFF"
              onPress={onClose}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
