import { useState } from "react";
import { Modal, Pressable, ScrollView, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";

import {
  MODE_THEMES,
  TD_FONTS,
  type ModeThemeSpec,
  type TruthDareIntensity,
  type TruthDareModeId,
} from "../config/theme";
import {
  type PromptCard,
  type PromptCardType,
  THEMED_PACKS,
  type ThemedPackId,
} from "../content/engine";
import { type PartySettings } from "../game_logic/gameState";
import { validateCardSafety } from "../safety/safetyFilter";
import { ChunkyPartyButton } from "./ChunkyPartyButton";

/** Modal for toggling themed card packs, adding custom private cards, and party remix cards. */
export function PacksCustomModal({
  visible,
  theme,
  settings,
  customCards,
  syncBadge,
  onTogglePack,
  onAddCustomCard,
  onDeleteCustomCard,
  onGenerateAiCards,
  onClose,
}: {
  visible: boolean;
  theme: ModeThemeSpec;
  settings: PartySettings;
  customCards: readonly PromptCard[];
  syncBadge?: string | null;
  onTogglePack: (packId: ThemedPackId) => void;
  onAddCustomCard: (card: PromptCard) => void;
  onDeleteCustomCard: (id: string) => void;
  onGenerateAiCards: (mode: TruthDareModeId, intensity: TruthDareIntensity) => Promise<{ count: number; note: string }>;
  onClose: () => void;
}) {
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sheetHeight = Math.max(360, Math.min(win.height - insets.top - insets.bottom - 36, 610));

  const [tab, setTab] = useState<"packs" | "custom" | "ai">("packs");
  const [cardMode, setCardMode] = useState<TruthDareModeId>(theme.id);
  const [cardType, setCardType] = useState<PromptCardType>("truth");
  const [cardIntensity, setCardIntensity] = useState<TruthDareIntensity>("medium");
  const [draftText, setDraftText] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [aiStatus, setAiStatus] = useState("");
  const [generating, setGenerating] = useState(false);

  const handleCreate = () => {
    const check = validateCardSafety(draftText);
    if (!check.safe) {
      setErrorMsg(check.reason ?? "This card violates consent or safety rules.");
      return;
    }
    setErrorMsg("");
    onAddCustomCard({
      id: `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      mode: cardMode,
      type: cardType,
      intensity: cardIntensity,
      text: draftText.trim(),
      tags: ["custom"],
      requires_players: 2,
      requires_props: false,
    });
    setDraftText("");
  };

  const handleAiGenerate = async () => {
    setGenerating(true);
    try {
      const res = await onGenerateAiCards(cardMode, cardIntensity);
      setAiStatus(res.note);
    } finally {
      setGenerating(false);
    }
  };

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
          accessibilityLabel="Close packs modal"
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
          {/* Pinned Header */}
          <View className="flex-row items-center justify-between gap-2 shrink-0">
            <View className="flex-1 min-w-0">
              <Text numberOfLines={1} style={{ fontFamily: TD_FONTS.heading, fontSize: 19, fontWeight: "700", color: "#FFFFFF" }}>
                📦 Packs &amp; Custom Deck
              </Text>
              {syncBadge ? (
                <Text style={{ fontFamily: TD_FONTS.body, fontSize: 11, color: "#2ED47A" }}>
                  ● {syncBadge}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              className="h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
            >
              <Text style={{ fontSize: 15, fontWeight: "700", color: "#FFFFFF" }}>✕</Text>
            </Pressable>
          </View>

          {/* Pinned Tabs */}
          <View className="flex-row gap-2 shrink-0">
            {(
              [
                { id: "packs", label: "Themed Packs" },
                { id: "custom", label: `Custom (${customCards.length})` },
                { id: "ai", label: "✨ Remix" },
              ] as const
            ).map((t) => {
              const active = tab === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setTab(t.id)}
                  className="flex-1 rounded-full py-2 items-center"
                  style={{
                    backgroundColor: active ? theme.primary : theme.panel,
                    borderWidth: 1,
                    borderColor: active ? theme.primary : "rgba(255,255,255,0.12)",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: TD_FONTS.heading,
                      fontSize: 11,
                      fontWeight: "700",
                      color: active && theme.id !== "dark" ? "#14123A" : "#FFFFFF",
                    }}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Scrollable Body (strictly bounded inside sheetHeight) */}
          <ScrollView
            style={{ flex: 1, minHeight: 0 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingBottom: 4 }}
          >
            {tab === "packs" ? (
              THEMED_PACKS.map((pack) => {
                const enabled = settings.enabledPacks.includes(pack.id);
                return (
                  <Pressable
                    key={pack.id}
                    onPress={() => onTogglePack(pack.id)}
                    className="flex-row items-center justify-between gap-3 rounded-[18px] p-3.5"
                    style={{
                      backgroundColor: theme.panel,
                      borderWidth: 1.5,
                      borderColor: enabled ? theme.primary : "rgba(255,255,255,0.1)",
                    }}
                  >
                    <View className="flex-row items-center gap-2.5 flex-1 min-w-0">
                      <Text className="text-[22px] shrink-0">{pack.emoji}</Text>
                      <View className="flex-1 min-w-0">
                        <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 15, fontWeight: "700", color: "#FFFFFF" }}>
                          {pack.title}
                        </Text>
                        <Text style={{ fontFamily: TD_FONTS.body, fontSize: 12, color: theme.muted }} numberOfLines={2}>
                          {pack.subtitle}
                        </Text>
                      </View>
                    </View>
                    <View
                      className="shrink-0 rounded-full px-3 py-1"
                      style={{ backgroundColor: enabled ? "#2ED47A" : "rgba(255,255,255,0.1)" }}
                    >
                      <Text
                        style={{
                          fontFamily: TD_FONTS.heading,
                          fontSize: 11,
                          fontWeight: "700",
                          color: enabled ? "#14123A" : "#FFFFFF",
                        }}
                      >
                        {enabled ? "ON" : "OFF"}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            ) : null}

            {tab === "custom" ? (
              <View className="gap-3">
                <View className="flex-row flex-wrap gap-1.5">
                  {(["normal", "flirty", "dark"] as const).map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => setCardMode(m)}
                      className="rounded-full px-3 py-1.5"
                      style={{ backgroundColor: cardMode === m ? MODE_THEMES[m].primary : theme.panel }}
                    >
                      <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: "#FFFFFF" }}>
                        {MODE_THEMES[m].icon} {MODE_THEMES[m].title}
                      </Text>
                    </Pressable>
                  ))}
                  {(["truth", "dare"] as const).map((tp) => (
                    <Pressable
                      key={tp}
                      onPress={() => setCardType(tp)}
                      className="rounded-full px-3 py-1.5"
                      style={{ backgroundColor: cardType === tp ? theme.secondary : theme.panel }}
                    >
                      <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: "#FFFFFF" }}>
                        {tp.toUpperCase()}
                      </Text>
                    </Pressable>
                  ))}
                  {(["mild", "medium", "spicy"] as const).map((lvl) => (
                    <Pressable
                      key={lvl}
                      onPress={() => setCardIntensity(lvl)}
                      className="rounded-full px-3 py-1.5"
                      style={{ backgroundColor: cardIntensity === lvl ? theme.tertiary : theme.panel }}
                    >
                      <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: "#14123A" }}>
                        {lvl.toUpperCase()}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <TextInput
                  value={draftText}
                  onChangeText={(v) => {
                    setDraftText(v);
                    if (errorMsg) setErrorMsg("");
                  }}
                  placeholder="Write your own custom prompt (use {player} or {next_player})..."
                  placeholderTextColor={theme.muted}
                  multiline
                  maxLength={240}
                  className="min-h-[84px] rounded-[16px] p-3 text-[13px] text-white"
                  style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}
                />
                {errorMsg ? <Text className="text-[12px] text-[#FF4D5E]">🛡️ {errorMsg}</Text> : null}

                <ChunkyPartyButton
                  small
                  label="+ Save Custom Card"
                  color={theme.primary}
                  bottomColor={theme.primaryDark}
                  textColor={theme.id === "dark" ? "#FFFFFF" : "#14123A"}
                  onPress={handleCreate}
                />

                {customCards.map((c) => (
                  <View
                    key={c.id}
                    className="flex-row items-center justify-between gap-2 rounded-[14px] p-3"
                    style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" }}
                  >
                    <View className="flex-1 min-w-0">
                      <Text className="text-[10px] font-bold uppercase" style={{ color: MODE_THEMES[c.mode].primary }}>
                        {c.mode} • {c.type} • {c.intensity}
                      </Text>
                      <Text className="mt-0.5 text-[12px] text-white">{c.text}</Text>
                    </View>
                    <Pressable onPress={() => onDeleteCustomCard(c.id)} hitSlop={8}>
                      <Text className="text-[13px] text-white/60">🗑️</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            {tab === "ai" ? (
              <View className="gap-3 rounded-[18px] p-4" style={{ backgroundColor: theme.panel }}>
                <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 16, fontWeight: "700", color: "#FFFFFF" }}>
                  ✨ Party Deck Remix
                </Text>
                <Text style={{ fontFamily: TD_FONTS.body, fontSize: 12, lineHeight: 18, color: theme.muted }}>
                  Adds fresh safety-checked remix prompts directly into your Custom Pack for tonight&apos;s session.
                </Text>
                <ChunkyPartyButton
                  small
                  disabled={generating}
                  label={generating ? "Adding Cards..." : "Add 3 Fresh Remix Cards"}
                  color={theme.secondary}
                  bottomColor="#1E2B5C"
                  textColor="#FFFFFF"
                  onPress={() => void handleAiGenerate()}
                />
                {aiStatus ? (
                  <Text className="text-[12px] text-[#2ED47A]">{aiStatus}</Text>
                ) : null}
              </View>
            ) : null}
          </ScrollView>

          {/* Pinned Done Button so mobile users can never get stuck */}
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
