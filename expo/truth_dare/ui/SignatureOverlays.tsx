import { useState } from "react";
import { Modal, Pressable, ScrollView, TextInput, View } from "react-native";

import { Text } from "@/components/ui/Text";

import { PARTY_I18N, type PartyLang } from "../config/i18n";
import { type ModeThemeSpec, TD_FONTS } from "../config/theme";
import type { ActiveTurnState, PartyPlayer } from "../game_logic/gameState";
import { validateCardSafety } from "../safety/safetyFilter";
import { ChunkyPartyButton } from "./ChunkyPartyButton";

const QUICK_TWISTS: readonly string[] = [
  "Do it while holding an intense poker face!",
  "Speak in a whisper until your turn finishes!",
  "Include a dramatic soap-opera pause halfway!",
  "Lock unbroken eye contact the entire 10 seconds!",
];

/** Modal overlays for Double Dare challenge twists, Lie Detector voting, and Group tap voting. */
export function DoubleDareModal({
  visible,
  theme,
  lang,
  players,
  activePlayerIndex,
  onApplyTwist,
  onClose,
}: {
  visible: boolean;
  theme: ModeThemeSpec;
  lang: PartyLang;
  players: readonly PartyPlayer[];
  activePlayerIndex: number;
  onApplyTwist: (challengerIndex: number, twist: string) => void;
  onClose: () => void;
}) {
  const strings = PARTY_I18N[lang];
  const eligible = players
    .map((p, idx) => ({ p, idx }))
    .filter(({ p, idx }) => idx !== activePlayerIndex && p.doubleDaresLeft > 0);
  const [challengerIdx, setChallengerIdx] = useState(eligible[0]?.idx ?? 0);
  const [twistText, setTwistText] = useState("");
  const [err, setErr] = useState("");

  const submit = () => {
    const res = validateCardSafety(twistText);
    if (!res.safe) {
      setErr(res.reason ?? "Keep twists respectful and safe.");
      return;
    }
    setErr("");
    onApplyTwist(challengerIdx, twistText.trim());
    setTwistText("");
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center px-4" style={{ backgroundColor: "rgba(5,6,14,0.82)" }}>
        <Pressable
          onPress={onClose}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          accessibilityLabel="Close double dare dialog"
        />
        <View
          className="w-full max-w-[380px] gap-3.5 rounded-[24px] p-5"
          style={{ maxHeight: "82%", backgroundColor: theme.background, borderWidth: 1.5, borderColor: theme.primary }}
        >
          <View className="flex-row items-center justify-between">
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 20, fontWeight: "700", color: "#FFFFFF" }}>
              🔥 {strings.doubleDare}
            </Text>
            <Pressable onPress={onClose}>
              <Text style={{ color: theme.muted, fontSize: 15, fontWeight: "700" }}>✕</Text>
            </Pressable>
          </View>

          {eligible.length === 0 ? (
            <Text style={{ fontFamily: TD_FONTS.body, fontSize: 13, color: theme.muted }}>
              Everyone has used their 2 Double Dare tokens for this game!
            </Text>
          ) : (
            <>
              <Text style={{ fontFamily: TD_FONTS.body, fontSize: 12, color: theme.muted }}>
                Who is challenging? (+8 bonus pts if completed!)
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {eligible.map(({ p, idx }) => {
                  const active = challengerIdx === idx;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => setChallengerIdx(idx)}
                      className="rounded-full px-3 py-1.5"
                      style={{
                        backgroundColor: active ? theme.primary : theme.panel,
                        borderWidth: 1,
                        borderColor: active ? "#FFFFFF" : "rgba(255,255,255,0.14)",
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
                        {p.avatar} {p.name} ({p.doubleDaresLeft})
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View className="flex-row flex-wrap gap-1.5">
                {QUICK_TWISTS.map((q) => (
                  <Pressable
                    key={q}
                    onPress={() => setTwistText(q)}
                    className="rounded-full px-2.5 py-1"
                    style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                  >
                    <Text className="text-[11px] text-white" numberOfLines={1}>
                      + {q}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <TextInput
                value={twistText}
                onChangeText={(t) => {
                  setTwistText(t);
                  if (err) setErr("");
                }}
                placeholder="Add a safe fun twist..."
                placeholderTextColor={theme.muted}
                maxLength={140}
                className="rounded-[14px] px-3 py-2.5 text-[13px] text-white"
                style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" }}
              />
              {err ? <Text className="text-[11px] text-[#FF4D5E]">{err}</Text> : null}

              <ChunkyPartyButton
                small
                label="Lock In Challenge (+8 pts)"
                color={theme.primary}
                bottomColor={theme.primaryDark}
                textColor={theme.id === "dark" ? "#FFFFFF" : "#14123A"}
                glowColor={theme.glow}
                onPress={submit}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

/** Lie Detector one-phone voting card section embedded cleanly inside Truth card reveals. */
export function LieDetectorPanel({
  theme,
  turn,
  players,
  onSetGuess,
  onReveal,
}: {
  theme: ModeThemeSpec;
  turn: ActiveTurnState;
  players: readonly PartyPlayer[];
  onSetGuess: (voterId: string, guess: "truth" | "lie") => void;
  onReveal: (actualWasTruth: boolean) => void;
}) {
  const voters = players.filter((_, idx) => idx !== turn.playerIndex);

  if (turn.lieDetectorStep === "revealed") {
    return (
      <View
        className="w-full rounded-[16px] p-3 items-center gap-1"
        style={{ backgroundColor: "rgba(46, 212, 122, 0.16)", borderWidth: 1, borderColor: "#2ED47A" }}
      >
        <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 13, fontWeight: "700", color: "#2ED47A" }}>
          🕵️ Lie Detector Logged (+5 pts to sharp readers!)
        </Text>
      </View>
    );
  }

  return (
    <View
      className="w-full gap-2 rounded-[16px] p-3"
      style={{ backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" }}
    >
      <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 12, fontWeight: "700", color: theme.primary }}>
        🕵️ LIE DETECTOR — PASS TO GUESS TRUTH OR BLUFF
      </Text>
      {voters.map((v) => {
        const g = turn.lieGuesses[v.id];
        return (
          <View key={v.id} className="flex-row items-center justify-between gap-2">
            <Text className="flex-1 min-w-0 text-[12px] text-white" numberOfLines={1}>
              {v.avatar} {v.name}
            </Text>
            <View className="flex-row gap-1.5 shrink-0">
              {(["truth", "lie"] as const).map((choice) => {
                const picked = g === choice;
                return (
                  <Pressable
                    key={choice}
                    onPress={() => onSetGuess(v.id, choice)}
                    className="rounded-full px-2.5 py-1"
                    style={{
                      backgroundColor: picked
                        ? choice === "truth"
                          ? "#2ED47A"
                          : "#FF4D5E"
                        : "rgba(255,255,255,0.1)",
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: TD_FONTS.heading,
                        fontSize: 10,
                        fontWeight: "700",
                        color: picked ? "#14123A" : "#FFFFFF",
                      }}
                    >
                      {choice === "truth" ? "TRUTH" : "BLUFF"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}

      <View className="flex-row gap-2 pt-1">
        <Pressable
          onPress={() => onReveal(true)}
          className="flex-1 rounded-[12px] py-2 items-center"
          style={{ backgroundColor: "#2ED47A" }}
        >
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: "#14123A" }}>
            Speaker: Honest Truth ✓
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onReveal(false)}
          className="flex-1 rounded-[12px] py-2 items-center"
          style={{ backgroundColor: "#FF4D5E" }}
        >
          <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: "#FFFFFF" }}>
            Speaker: Total Bluff 😈
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Tap-to-Vote Group Card panel embedded inside group prompt cards. */
export function GroupVotePanel({
  theme,
  turn,
  players,
  onVoteTarget,
  onFinalizeVotes,
}: {
  theme: ModeThemeSpec;
  turn: ActiveTurnState;
  players: readonly PartyPlayer[];
  onVoteTarget: (targetId: string) => void;
  onFinalizeVotes: () => void;
}) {
  const tally: Record<string, number> = {};
  for (const t of Object.values(turn.groupVotes)) {
    tally[t] = (tally[t] ?? 0) + 1;
  }
  const winner = turn.groupVoteWinnerId
    ? players.find((p) => p.id === turn.groupVoteWinnerId)
    : null;

  return (
    <View
      className="w-full gap-2 rounded-[16px] p-3"
      style={{ backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: theme.panelBorder }}
    >
      <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 12, fontWeight: "700", color: theme.primary }}>
        🗳️ GROUP VOTE — TAP TO VOTE
      </Text>
      {winner ? (
        <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 14, fontWeight: "700", color: "#2ED47A" }}>
          🏆 Group Picked: {winner.avatar} {winner.name}! (+8 pts)
        </Text>
      ) : (
        <>
          <View className="flex-row flex-wrap gap-1.5">
            {players.map((p) => {
              const count = tally[p.id] ?? 0;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => onVoteTarget(p.id)}
                  className="flex-row items-center gap-1 rounded-full px-3 py-1.5 active:scale-[0.95]"
                  style={{
                    backgroundColor: count > 0 ? `${theme.primary}30` : "rgba(255,255,255,0.08)",
                    borderWidth: 1,
                    borderColor: count > 0 ? theme.primary : "rgba(255,255,255,0.14)",
                  }}
                >
                  <Text className="text-[13px]">{p.avatar}</Text>
                  <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: "#FFFFFF" }}>
                    {p.name}
                  </Text>
                  {count > 0 ? (
                    <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: theme.primary }}>
                      ({count})
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          {Object.keys(turn.groupVotes).length > 0 ? (
            <Pressable
              onPress={onFinalizeVotes}
              className="rounded-[12px] py-2 items-center"
              style={{ backgroundColor: theme.primary }}
            >
              <Text
                style={{
                  fontFamily: TD_FONTS.heading,
                  fontSize: 12,
                  fontWeight: "700",
                  color: theme.id === "dark" ? "#FFFFFF" : "#14123A",
                }}
              >
                Reveal Winner!
              </Text>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}
