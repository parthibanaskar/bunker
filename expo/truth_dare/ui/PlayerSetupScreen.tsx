import { useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";

import { Text } from "@/components/ui/Text";

import { PARTY_I18N, type PartyLang } from "../config/i18n";
import { type ModeThemeSpec, TD_FONTS } from "../config/theme";
import {
  createPartyPlayer,
  type PartyPlayer,
  PLAYER_AVATARS,
  PLAYER_COLORS,
} from "../game_logic/gameState";
import { ChunkyPartyButton } from "./ChunkyPartyButton";

const ROUND_PRESETS: readonly { label: string; rounds: number | null }[] = [
  { label: "5 Rounds", rounds: 5 },
  { label: "8 Rounds", rounds: 8 },
  { label: "12 Rounds", rounds: 12 },
  { label: "Endless", rounds: null },
];

/** Player Setup Screen supporting 2–12 pass-and-play players, custom avatars & round length. */
export function PlayerSetupScreen({
  theme,
  lang,
  players,
  totalRounds,
  onChangePlayers,
  onChangeRounds,
  onContinueToModes,
  onBack,
}: {
  theme: ModeThemeSpec;
  lang: PartyLang;
  players: PartyPlayer[];
  totalRounds: number | null;
  onChangePlayers: (next: PartyPlayer[]) => void;
  onChangeRounds: (rounds: number | null) => void;
  onContinueToModes: () => void;
  onBack: () => void;
}) {
  const strings = PARTY_I18N[lang];
  const [newName, setNewName] = useState("");

  const addPlayer = () => {
    if (players.length >= 12) return;
    const clean = newName.trim() || `Player ${players.length + 1}`;
    const idx = players.length;
    onChangePlayers([...players, createPartyPlayer(idx, clean)]);
    setNewName("");
  };

  const cycleAvatar = (idx: number) => {
    const p = players[idx];
    if (!p) return;
    const cur = PLAYER_AVATARS.indexOf(p.avatar);
    const nextAvatar = PLAYER_AVATARS[(cur + 1) % PLAYER_AVATARS.length] ?? "✨";
    const nextColor = PLAYER_COLORS[(idx + cur + 1) % PLAYER_COLORS.length] ?? p.color;
    onChangePlayers(
      players.map((item, i) => (i === idx ? { ...item, avatar: nextAvatar, color: nextColor } : item)),
    );
  };

  const renamePlayer = (idx: number, val: string) => {
    onChangePlayers(players.map((item, i) => (i === idx ? { ...item, name: val } : item)));
  };

  const removePlayer = (idx: number) => {
    if (players.length <= 2) return;
    onChangePlayers(players.filter((_, i) => i !== idx));
  };

  return (
    <ScrollView
      className="flex-1"
      keyboardShouldPersistTaps="handled"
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
          onPress={onBack}
          className="shrink-0 rounded-full px-3.5 py-2 active:scale-[0.95]"
          style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}
        >
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
            ← Back
          </Text>
        </Pressable>

        <View
          className="rounded-full px-3 py-1"
          style={{ backgroundColor: `${theme.primary}26`, borderWidth: 1, borderColor: theme.panelBorder }}
        >
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: theme.primary }}>
            {players.length}/12 PLAYERS
          </Text>
        </View>
      </View>

      {/* Player Roster Card */}
      <View className="w-full max-w-[400px] self-center gap-4 py-4">
        <View>
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 26, fontWeight: "700", color: "#FFFFFF" }}>
            {strings.playersHeader}
          </Text>
          <Text style={{ fontFamily: TD_FONTS.body, fontSize: 13, color: theme.muted }}>
            Tap an avatar to swap icons &amp; ring colors. Add 2 to 12 friends.
          </Text>
        </View>

        {/* Add Bar */}
        <View className="flex-row items-center gap-2">
          <TextInput
            value={newName}
            onChangeText={setNewName}
            onSubmitEditing={addPlayer}
            placeholder="Add player name..."
            placeholderTextColor={theme.muted}
            maxLength={18}
            className="flex-1 min-w-0 rounded-[16px] px-3.5 py-3 text-[14px] text-white"
            style={{
              backgroundColor: theme.panel,
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.18)",
              fontFamily: TD_FONTS.body,
            }}
          />
          <Pressable
            onPress={addPlayer}
            disabled={players.length >= 12}
            className="shrink-0 rounded-[16px] px-4 py-3 active:scale-[0.95]"
            style={{
              backgroundColor: players.length >= 12 ? "rgba(255,255,255,0.1)" : theme.primary,
              borderBottomWidth: 3,
              borderBottomColor: theme.primaryDark,
            }}
          >
            <Text
              style={{
                fontFamily: TD_FONTS.heading,
                fontSize: 14,
                fontWeight: "700",
                color: theme.id === "dark" ? "#FFFFFF" : "#14123A",
              }}
            >
              + Add
            </Text>
          </Pressable>
        </View>

        {/* Player List */}
        <View className="gap-2.5">
          {players.map((player, idx) => (
            <View
              key={player.id}
              className="flex-row items-center gap-2.5 rounded-[18px] px-3 py-2"
              style={{
                backgroundColor: theme.panel,
                borderWidth: 1,
                borderColor: `${player.color}55`,
              }}
            >
              <Pressable
                onPress={() => cycleAvatar(idx)}
                className="h-10 w-10 shrink-0 items-center justify-center rounded-full active:scale-[0.9]"
                style={{ backgroundColor: `${player.color}28`, borderWidth: 2, borderColor: player.color }}
              >
                <Text className="text-[19px]">{player.avatar}</Text>
              </Pressable>

              <TextInput
                value={player.name}
                onChangeText={(v) => renamePlayer(idx, v)}
                maxLength={18}
                className="flex-1 min-w-0 text-[15px] font-semibold text-white"
                style={{ fontFamily: TD_FONTS.heading }}
              />

              {players.length > 2 ? (
                <Pressable
                  onPress={() => removePlayer(idx)}
                  hitSlop={8}
                  className="h-8 w-8 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700", color: theme.muted }}>✕</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>

        {/* Round Length */}
        <View className="gap-2 pt-1">
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
            ROUND COUNT
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {ROUND_PRESETS.map((opt) => {
              const active = totalRounds === opt.rounds;
              return (
                <Pressable
                  key={opt.label}
                  onPress={() => onChangeRounds(opt.rounds)}
                  className="rounded-full px-3.5 py-2 active:scale-[0.96]"
                  style={{
                    backgroundColor: active ? theme.primary : theme.panel,
                    borderWidth: 1,
                    borderColor: active ? theme.primary : "rgba(255,255,255,0.14)",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: TD_FONTS.heading,
                      fontSize: 12,
                      fontWeight: "700",
                      color: active && theme.id !== "dark" ? "#14123A" : "#FFFFFF",
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Bottom CTA */}
      <View className="w-full max-w-[400px] self-center pt-2">
        <ChunkyPartyButton
          label="Pick Mode & Start →"
          color={theme.primary}
          bottomColor={theme.primaryDark}
          textColor={theme.id === "dark" ? "#FFFFFF" : "#14123A"}
          glowColor={theme.glow}
          onPress={onContinueToModes}
        />
      </View>
    </ScrollView>
  );
}
