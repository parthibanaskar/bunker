import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Text } from "@/components/ui/Text";
import type { BotDifficulty, UnoCard } from "@/lib/uno";

import { FONT_BODY, FONT_HEADING, PALETTE, UnoCardFace } from "./UnoIcons";
import { ChunkyButton, InfoModal } from "./UnoWidgets";

const HERO_CARDS: readonly { card: UnoCard; x: number; y: number; rot: number }[] = [
  { card: { id: "hero-r", color: "red", value: "7" }, x: -46, y: 12, rot: -18 },
  { card: { id: "hero-y", color: "yellow", value: "reverse" }, x: -16, y: 2, rot: -6 },
  { card: { id: "hero-g", color: "green", value: "draw2" }, x: 16, y: 2, rot: 7 },
  { card: { id: "hero-w", color: "wild", value: "wild4" }, x: 46, y: 12, rot: 19 },
];

const BOT_PRESETS: readonly { count: 1 | 2 | 3; label: string; sub: string }[] = [
  { count: 1, label: "1v1 Duel", sub: "2 Players" },
  { count: 2, label: "Trio Table", sub: "3 Players" },
  { count: 3, label: "Full Party", sub: "4 Players" },
];

const DIFFICULTIES: readonly { id: BotDifficulty; label: string; desc: string }[] = [
  { id: "easy", label: "Easy", desc: "Chill bots, sometimes forget Last Card" },
  { id: "medium", label: "Medium", desc: "Balanced color focus and reactions" },
  { id: "hard", label: "Hard", desc: "Aggressive +2/+4 targeting & fast catches" },
];

/** Animated hero logo with 4 fanned neon UNO cards gently breathing in rhythm. */
function AnimatedHeroLogo() {
  const floatVal = useSharedValue(0);

  useEffect(() => {
    floatVal.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [floatVal]);

  const fanStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -4 + floatVal.value * 8 },
      { scale: 1 + floatVal.value * 0.025 },
    ],
  }));

  return (
    <View className="items-center">
      <Animated.View style={[fanStyle, { height: 126, width: 220, alignItems: "center", justifyContent: "center" }]}>
        {HERO_CARDS.map((item, idx) => (
          <View
            key={item.card.id}
            style={{
              position: "absolute",
              transform: [{ translateX: item.x }, { translateY: item.y }, { rotate: `${item.rot}deg` }],
              zIndex: idx + 1,
            }}
          >
            <UnoCardFace card={item.card} width={66} height={96} playable highlighted />
          </View>
        ))}
      </Animated.View>
      <Text
        style={{
          fontFamily: FONT_HEADING,
          fontSize: 46,
          fontWeight: "900",
          color: "#FFFFFF",
          letterSpacing: 3,
          marginTop: 6,
          textShadowColor: PALETTE.red,
          textShadowOffset: { width: 0, height: 3 },
          textShadowRadius: 14,
        }}
      >
        UNO
      </Text>
      <Text style={{ fontFamily: FONT_BODY, fontSize: 13, fontWeight: "700", color: PALETTE.yellow, letterSpacing: 1.5 }}>
        MIDNIGHT TABLE
      </Text>
    </View>
  );
}

/** Screen 1: Splash & Home screen with animated logo, chunky Play, Settings, and How to Play. */
export function UnoHomeScreen({
  onPlay,
  onOpenSettings,
  onOpenRules,
  onExitLobby,
}: {
  onPlay: () => void;
  onOpenSettings: () => void;
  onOpenRules: () => void;
  onExitLobby: () => void;
}) {
  return (
    <View className="flex-1 justify-between px-6 py-4">
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={onExitLobby}
          className="rounded-full px-3.5 py-2 active:scale-[0.95]"
          style={{ backgroundColor: PALETTE.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}
        >
          <Text style={{ fontFamily: FONT_HEADING, fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
            ← Games
          </Text>
        </Pressable>
        <View
          className="rounded-full px-3 py-1.5"
          style={{ backgroundColor: "rgba(46, 212, 122, 0.18)", borderWidth: 1, borderColor: "rgba(46, 212, 122, 0.45)" }}
        >
          <Text style={{ fontFamily: FONT_BODY, fontSize: 11, fontWeight: "800", color: PALETTE.green }}>
            500 PT MATCH
          </Text>
        </View>
      </View>

      <View className="items-center gap-6">
        <AnimatedHeroLogo />
        <View
          className="w-full max-w-[340px] gap-3.5 p-5"
          style={{
            backgroundColor: PALETTE.panel,
            borderRadius: 24,
            borderWidth: 1.5,
            borderColor: "rgba(255,255,255,0.14)",
          }}
        >
          <ChunkyButton
            label="PLAY NOW"
            color={PALETTE.green}
            bottomColor={PALETTE.greenDark}
            onPress={onPlay}
          />
          <View className="flex-row gap-3">
            <View className="flex-1">
              <ChunkyButton
                label="How to Play"
                color={PALETTE.blue}
                bottomColor={PALETTE.blueDark}
                small
                onPress={onOpenRules}
              />
            </View>
            <View className="flex-1">
              <ChunkyButton
                label="Settings"
                color={PALETTE.yellow}
                bottomColor={PALETTE.yellowDark}
                textColor="#0F1630"
                small
                onPress={onOpenSettings}
              />
            </View>
          </View>
        </View>
      </View>

      <Text
        className="text-center"
        style={{ fontFamily: FONT_BODY, fontSize: 12, color: "rgba(255,255,255,0.55)" }}
      >
        108-card classic rules • Drag or tap cards to play
      </Text>
    </View>
  );
}

/** Screen 2: Game Mode picker (Play vs 1-3 Bots with difficulty, Pass-and-Play stubbed). */
export function UnoModeScreen({
  botCount,
  difficulty,
  stubNotice,
  onSelectBotCount,
  onSelectDifficulty,
  onSelectPassPlay,
  onStartMatch,
  onBack,
}: {
  botCount: 1 | 2 | 3;
  difficulty: BotDifficulty;
  stubNotice: boolean;
  onSelectBotCount: (count: 1 | 2 | 3) => void;
  onSelectDifficulty: (d: BotDifficulty) => void;
  onSelectPassPlay: () => void;
  onStartMatch: () => void;
  onBack: () => void;
}) {
  return (
    <View className="flex-1 justify-between px-5 py-4">
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={onBack}
          className="rounded-full px-3.5 py-2 active:scale-[0.95]"
          style={{ backgroundColor: PALETTE.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}
        >
          <Text style={{ fontFamily: FONT_HEADING, fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
            ← Back
          </Text>
        </Pressable>
        <Text style={{ fontFamily: FONT_HEADING, fontSize: 20, fontWeight: "800", color: "#FFFFFF" }}>
          Choose Mode
        </Text>
        <View style={{ width: 64 }} />
      </View>

      <View className="w-full max-w-[380px] self-center gap-4">
        <View
          className="gap-3 p-4"
          style={{
            backgroundColor: PALETTE.panel,
            borderRadius: 22,
            borderWidth: 1.5,
            borderColor: "rgba(255,255,255,0.15)",
          }}
        >
          <Text style={{ fontFamily: FONT_HEADING, fontSize: 15, fontWeight: "800", color: PALETTE.yellow }}>
            Play vs Bots
          </Text>
          <View className="flex-row gap-2">
            {BOT_PRESETS.map((preset) => {
              const active = botCount === preset.count;
              return (
                <Pressable
                  key={preset.count}
                  onPress={() => onSelectBotCount(preset.count)}
                  className="flex-1 items-center rounded-[16px] py-2.5 active:scale-[0.96]"
                  style={{
                    backgroundColor: active ? PALETTE.blue : "#0F1630",
                    borderWidth: 2,
                    borderColor: active ? "#FFFFFF" : "rgba(255,255,255,0.12)",
                    borderBottomWidth: 4,
                    borderBottomColor: active ? PALETTE.blueDark : "#080D1F",
                  }}
                >
                  <Text style={{ fontFamily: FONT_HEADING, fontSize: 13, fontWeight: "800", color: "#FFFFFF" }}>
                    {preset.label}
                  </Text>
                  <Text style={{ fontFamily: FONT_BODY, fontSize: 11, color: "rgba(255,255,255,0.8)" }}>
                    {preset.sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={{ fontFamily: FONT_HEADING, fontSize: 14, fontWeight: "800", color: PALETTE.yellow, marginTop: 4 }}>
            Bot Difficulty
          </Text>
          <View className="gap-2">
            {DIFFICULTIES.map((item) => {
              const active = difficulty === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => onSelectDifficulty(item.id)}
                  className="flex-row items-center justify-between rounded-[14px] px-3.5 py-2.5 active:scale-[0.98]"
                  style={{
                    backgroundColor: active ? "rgba(46, 212, 122, 0.22)" : "#0F1630",
                    borderWidth: 2,
                    borderColor: active ? PALETTE.green : "rgba(255,255,255,0.12)",
                  }}
                >
                  <View>
                    <Text style={{ fontFamily: FONT_HEADING, fontSize: 14, fontWeight: "800", color: "#FFFFFF" }}>
                      {item.label}
                    </Text>
                    <Text style={{ fontFamily: FONT_BODY, fontSize: 11, color: "rgba(255,255,255,0.72)" }}>
                      {item.desc}
                    </Text>
                  </View>
                  <View
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 99,
                      backgroundColor: active ? PALETTE.green : "transparent",
                      borderWidth: 2,
                      borderColor: active ? "#FFFFFF" : "rgba(255,255,255,0.35)",
                    }}
                  />
                </Pressable>
              );
            })}
          </View>

          <View className="mt-1">
            <ChunkyButton
              label="DEAL CARDS"
              color={PALETTE.green}
              bottomColor={PALETTE.greenDark}
              onPress={onStartMatch}
            />
          </View>
        </View>

        <Pressable
          onPress={onSelectPassPlay}
          className="flex-row items-center justify-between rounded-[20px] px-4 py-3.5 active:scale-[0.98]"
          style={{
            backgroundColor: PALETTE.panel,
            borderWidth: 1.5,
            borderColor: stubNotice ? PALETTE.yellow : "rgba(255,255,255,0.12)",
          }}
        >
          <View>
            <Text style={{ fontFamily: FONT_HEADING, fontSize: 15, fontWeight: "800", color: "#FFFFFF" }}>
              Pass & Play
            </Text>
            <Text style={{ fontFamily: FONT_BODY, fontSize: 11, color: "rgba(255,255,255,0.7)" }}>
              {stubNotice ? "Stubbed for next update — play vs Bots today!" : "Local handoff mode on one phone"}
            </Text>
          </View>
          <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: "rgba(255, 201, 60, 0.2)" }}>
            <Text style={{ fontFamily: FONT_HEADING, fontSize: 11, fontWeight: "800", color: PALETTE.yellow }}>
              SOON
            </Text>
          </View>
        </Pressable>
      </View>

      <View style={{ height: 10 }} />
    </View>
  );
}

/** Settings & How-to-Play dialogs shared from Splash/Home and Table pause header. */
export function UnoDialogs({
  showRules,
  showSettings,
  soundEnabled,
  hapticsEnabled,
  timerEnabled,
  onToggleSound,
  onToggleHaptics,
  onToggleTimer,
  onCloseRules,
  onCloseSettings,
}: {
  showRules: boolean;
  showSettings: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  timerEnabled: boolean;
  onToggleSound: () => void;
  onToggleHaptics: () => void;
  onToggleTimer: () => void;
  onCloseRules: () => void;
  onCloseSettings: () => void;
}) {
  return (
    <>
      <InfoModal visible={showRules} title="How to Play UNO" onClose={onCloseRules}>
        <View className="gap-2.5">
          <Text style={{ fontFamily: FONT_BODY, fontSize: 13, color: "#FFFFFF", lineHeight: 19 }}>
            • Match the top card&apos;s color, number, or symbol — or drop any Wild card.
          </Text>
          <Text style={{ fontFamily: FONT_BODY, fontSize: 13, color: "#FFFFFF", lineHeight: 19 }}>
            • No playable card? Tap the Draw Pile to draw 1 card. If it fits, you may play it or tap Pass.
          </Text>
          <Text style={{ fontFamily: FONT_BODY, fontSize: 13, color: "#FFFFFF", lineHeight: 19 }}>
            • Action cards: Skip skips next player. Reverse flips direction (acts as Skip in 1v1). +2 forces draw 2 &amp; skip.
          </Text>
          <Text style={{ fontFamily: FONT_BODY, fontSize: 13, color: "#FFFFFF", lineHeight: 19 }}>
            • Tap LAST CARD before or right when dropping to 1 card! If an opponent catches you first, +2 penalty!
          </Text>
          <Text style={{ fontFamily: FONT_BODY, fontSize: 13, color: PALETTE.yellow, lineHeight: 19 }}>
            • First to 500 points wins the match (Numbers = face, Actions = 20, Wilds = 50).
          </Text>
        </View>
      </InfoModal>

      <InfoModal visible={showSettings} title="Table Settings" onClose={onCloseSettings}>
        <View className="gap-2.5">
          {[
            { label: "Sound Effects", value: soundEnabled, onToggle: onToggleSound },
            { label: "Haptic Feedback", value: hapticsEnabled, onToggle: onToggleHaptics },
            { label: "15s Turn Countdown", value: timerEnabled, onToggle: onToggleTimer },
          ].map((row) => (
            <Pressable
              key={row.label}
              onPress={row.onToggle}
              className="flex-row items-center justify-between rounded-[14px] bg-[#0F1630]/80 px-4 py-3 active:scale-[0.98]"
            >
              <Text style={{ fontFamily: FONT_HEADING, fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>
                {row.label}
              </Text>
              <View
                className="rounded-full px-3 py-1"
                style={{ backgroundColor: row.value ? PALETTE.green : "rgba(255,255,255,0.16)" }}
              >
                <Text style={{ fontFamily: FONT_HEADING, fontSize: 12, fontWeight: "800", color: "#FFFFFF" }}>
                  {row.value ? "ON" : "OFF"}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      </InfoModal>
    </>
  );
}
