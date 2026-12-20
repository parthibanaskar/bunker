import { useEffect, useState } from "react";
import { Pressable, ScrollView, Share, TextInput, View } from "react-native";

import { Text } from "@/components/ui/Text";

import { playPartyWin } from "../audio/modeAudio";
import { PARTY_I18N } from "../config/i18n";
import { type ModeThemeSpec, TD_FONTS } from "../config/theme";
import {
  computePartyAwards,
  type PartySessionState,
  type PartySettings,
} from "../game_logic/gameState";
import { ChunkyPartyButton } from "./ChunkyPartyButton";

/** End-of-game Results, Party Awards, Funniest Moment highlight & Shareable Memory Recap. */
export function ResultsScreen({
  theme,
  session,
  settings,
  onSetHighlightMoment,
  onSetFunniestPlayer,
  onPlayAgain,
  onChangeMode,
  onHome,
}: {
  theme: ModeThemeSpec;
  session: PartySessionState;
  settings: PartySettings;
  onSetHighlightMoment: (text: string) => void;
  onSetFunniestPlayer: (playerId: string) => void;
  onPlayAgain: () => void;
  onChangeMode: () => void;
  onHome: () => void;
}) {
  const strings = PARTY_I18N[settings.lang];
  const [sharedNote, setSharedNote] = useState(false);

  useEffect(() => {
    playPartyWin(settings.soundEnabled, settings.hapticsEnabled, settings.masterVolume);
  }, [settings.hapticsEnabled, settings.masterVolume, settings.soundEnabled]);

  const awards = computePartyAwards(session);

  const handleShare = async () => {
    try {
      await Share.share({
        message: awards.shareText,
        title: "Truth & Dare Memory Recap",
      });
      setSharedNote(true);
    } catch {
      // User dismissed share sheet.
    }
  };

  return (
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: "space-between",
        paddingHorizontal: 18,
        paddingVertical: 14,
        gap: 14,
      }}
    >
      <View className="w-full max-w-[400px] self-center gap-4 pt-2">
        <View className="items-center gap-1">
          <Text className="text-[42px]">🏆</Text>
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 30, fontWeight: "700", color: "#FFFFFF" }}>
            Party Recap
          </Text>
          <Text style={{ fontFamily: TD_FONTS.body, fontSize: 13, color: theme.muted, textAlign: "center" }}>
            No personal answers saved — highlights only!
          </Text>
        </View>

        {/* Leaderboard */}
        <View className="gap-2 rounded-[22px] p-4" style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.panelBorder }}>
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 13, fontWeight: "700", color: theme.primary }}>
            SCOREBOARD
          </Text>
          {awards.leaderboard.map((p, idx) => (
            <View key={p.id} className="flex-row items-center justify-between gap-2 py-1">
              <View className="flex-row items-center gap-2 flex-1 min-w-0">
                <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 14, fontWeight: "700", color: theme.muted }}>
                  #{idx + 1}
                </Text>
                <Text className="text-[18px]">{p.avatar}</Text>
                <Text numberOfLines={1} style={{ fontFamily: TD_FONTS.heading, fontSize: 15, fontWeight: "700", color: "#FFFFFF" }}>
                  {p.name}
                </Text>
              </View>
              <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 15, fontWeight: "700", color: theme.primary }}>
                {p.score} pts
              </Text>
            </View>
          ))}
        </View>

        {/* Highlight Awards */}
        <View className="gap-2 rounded-[22px] p-4" style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" }}>
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 13, fontWeight: "700", color: theme.secondary }}>
            MEMORY AWARDS
          </Text>
          {awards.bravestPlayer ? (
            <Text className="text-[13px] text-white">
              🦁 Bravest: {awards.bravestPlayer.avatar} {awards.bravestPlayer.name} (
              {awards.bravestPlayer.completedTruths + awards.bravestPlayer.completedDares} cards)
            </Text>
          ) : null}
          {awards.mostSkippedPlayer ? (
            <Text className="text-[13px] text-white">
              🕊️ Most Skipped: {awards.mostSkippedPlayer.avatar} {awards.mostSkippedPlayer.name} (
              {awards.mostSkippedPlayer.skippedCount})
            </Text>
          ) : null}
          {awards.sharpestDetector ? (
            <Text className="text-[13px] text-white">
              🕵️ Sharpest Reader: {awards.sharpestDetector.avatar} {awards.sharpestDetector.name}
            </Text>
          ) : null}

          {/* Funniest Moment Vote */}
          <Text className="mt-2 text-[12px] font-semibold" style={{ color: theme.muted }}>
            Vote funniest moment star:
          </Text>
          <View className="flex-row flex-wrap gap-1.5">
            {session.players.map((p) => {
              const selected = session.customFunniestPlayerId === p.id;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => onSetFunniestPlayer(p.id)}
                  className="rounded-full px-3 py-1"
                  style={{
                    backgroundColor: selected ? theme.primary : "rgba(255,255,255,0.08)",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: TD_FONTS.heading,
                      fontSize: 11,
                      fontWeight: "700",
                      color: selected && theme.id !== "dark" ? "#14123A" : "#FFFFFF",
                    }}
                  >
                    {p.avatar} {p.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={session.bestMomentText}
            onChangeText={onSetHighlightMoment}
            placeholder="Optional funniest highlight note (spoiler-free)..."
            placeholderTextColor={theme.muted}
            maxLength={100}
            className="mt-1 rounded-[12px] px-3 py-2 text-[12px] text-white"
            style={{ backgroundColor: "rgba(0,0,0,0.3)", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" }}
          />
        </View>
      </View>

      {/* Bottom Controls */}
      <View className="w-full max-w-[400px] self-center gap-2.5">
        <ChunkyPartyButton
          label={sharedNote ? `✓ ${strings.shareRecap} Ready` : `📤 ${strings.shareRecap}`}
          color={theme.secondary}
          bottomColor="#1E2B5C"
          textColor="#FFFFFF"
          onPress={() => void handleShare()}
        />

        <View className="flex-row gap-2.5">
          <View className="flex-1 min-w-0">
            <ChunkyPartyButton
              small
              label={`🔄 ${strings.playAgain}`}
              color={theme.primary}
              bottomColor={theme.primaryDark}
              textColor={theme.id === "dark" ? "#FFFFFF" : "#14123A"}
              onPress={onPlayAgain}
            />
          </View>
          <View className="flex-1 min-w-0">
            <ChunkyPartyButton
              small
              label={strings.changeMode}
              color="rgba(255,255,255,0.14)"
              bottomColor="rgba(0,0,0,0.45)"
              textColor="#FFFFFF"
              onPress={onChangeMode}
            />
          </View>
        </View>

        <Pressable onPress={onHome} className="items-center py-2">
          <Text style={{ fontFamily: TD_FONTS.body, fontSize: 12, color: theme.muted }}>
            Return to Truth &amp; Dare Home
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
