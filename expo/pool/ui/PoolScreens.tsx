import { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Text } from "@/components/ui/Text";
import type { PoolBotDifficulty } from "@/pool/bots/ai";
import { POOL_FONTS, POOL_PALETTE } from "@/pool/config/theme";
import type { PoolMatchState } from "@/pool/game_logic/rules";

import { PoolChunkyButton } from "./PoolControls";

export type AimGuideLevel = "full" | "short" | "off";

function AnimatedPoolHero() {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
  }, [pulse]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -3 + pulse.value * 6 }, { scale: 1 + pulse.value * 0.03 }],
  }));

  return (
    <View className="items-center">
      <Animated.View
        style={[
          animStyle,
          {
            width: 84,
            height: 84,
            borderRadius: 99,
            backgroundColor: "#141820",
            borderWidth: 3,
            borderColor: POOL_PALETTE.brass,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: POOL_PALETTE.accent,
            shadowOpacity: 0.45,
            shadowRadius: 16,
          },
        ]}
      >
        <View style={{ width: 34, height: 34, borderRadius: 99, backgroundColor: "#FBF9F2", alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 22, fontWeight: "800", color: "#141820" }}>8</Text>
        </View>
      </Animated.View>
      <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 38, fontWeight: "800", letterSpacing: 3, color: POOL_PALETTE.accent, marginTop: 6 }}>
        8-BALL POOL
      </Text>
      <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 12, color: POOL_PALETTE.brassLight, letterSpacing: 1.4 }}>
        DARK LUXURY LOUNGE • 120 HZ PHYSICS
      </Text>
    </View>
  );
}

/** Screen 1: Splash & Home screen for Pool. */
export function PoolHomeScreen({
  onPlay,
  onSettings,
  onRules,
  onBack,
}: {
  onPlay: () => void;
  onSettings: () => void;
  onRules: () => void;
  onBack: () => void;
}) {
  return (
    <View className="flex-1 justify-between px-6 py-4" style={{ backgroundColor: POOL_PALETTE.background }}>
      <View className="flex-row items-center justify-between">
        <PoolChunkyButton label="← GAMES" color="#222C38" bottomColor="#111720" textColor="#FFFFFF" small onPress={onBack} />
        <View className="rounded-full px-3 py-1" style={{ backgroundColor: "rgba(14, 107, 74, 0.35)", borderWidth: 1, borderColor: POOL_PALETTE.feltBright }}>
          <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 11, fontWeight: "700", color: "#6EE7B7" }}>
            OFFICIAL 8-BALL
          </Text>
        </View>
      </View>

      <View className="items-center gap-5">
        <AnimatedPoolHero />
        <View
          className="w-full max-w-[360px] gap-3 p-4"
          style={{
            backgroundColor: POOL_PALETTE.panel,
            borderRadius: 22,
            borderWidth: 1.5,
            borderColor: "rgba(201, 162, 75, 0.4)",
          }}
        >
          <PoolChunkyButton label="PLAY 8-BALL" onPress={onPlay} />
          <View className="flex-row gap-3">
            <View className="flex-1">
              <PoolChunkyButton label="HOW TO PLAY" color="#222C38" bottomColor="#10151E" textColor="#FFFFFF" small onPress={onRules} />
            </View>
            <View className="flex-1">
              <PoolChunkyButton label="SETTINGS" color={POOL_PALETTE.brass} bottomColor={POOL_PALETTE.brassDark} textColor="#0B0F14" small onPress={onSettings} />
            </View>
          </View>
        </View>
      </View>

      <Text className="text-center" style={{ fontFamily: POOL_FONTS.body, fontSize: 12, color: POOL_PALETTE.muted }}>
        Follow • Draw • English Spin • Called-Pocket 8-Ball
      </Text>
    </View>
  );
}

/** Screen 2: Mode Select screen (vs Bot Easy/Medium/Hard, or 2P Synced Online with Partner). */
export function PoolModeScreen({
  difficulty,
  aimGuide,
  partnerLabel,
  onSelectDifficulty,
  onSelectGuide,
  onStartPartnerMatch,
  onStart,
  onBack,
}: {
  difficulty: PoolBotDifficulty;
  aimGuide: AimGuideLevel;
  partnerLabel: string | null;
  onSelectDifficulty: (d: PoolBotDifficulty) => void;
  onSelectGuide: (g: AimGuideLevel) => void;
  onStartPartnerMatch: () => void;
  onStart: () => void;
  onBack: () => void;
}) {
  return (
    <View className="flex-1 justify-between px-6 py-4" style={{ backgroundColor: POOL_PALETTE.background }}>
      <View className="flex-row items-center justify-between">
        <PoolChunkyButton label="← BACK" color="#222C38" bottomColor="#111720" textColor="#FFFFFF" small onPress={onBack} />
        <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 22, fontWeight: "700", color: POOL_PALETTE.accent }}>
          MODE SELECT
        </Text>
        <View style={{ width: 72 }} />
      </View>

      <View className="w-full max-w-[460px] self-center gap-3.5">
        <View
          className="gap-3 p-4"
          style={{
            backgroundColor: POOL_PALETTE.panel,
            borderRadius: 20,
            borderWidth: 1.5,
            borderColor: "rgba(201, 162, 75, 0.4)",
          }}
        >
          <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 16, fontWeight: "700", color: POOL_PALETTE.brassLight }}>
            VS BOT DIFFICULTY
          </Text>
          <View className="flex-row gap-2">
            {(["easy", "medium", "hard"] as const).map((lvl) => {
              const active = difficulty === lvl;
              return (
                <Pressable
                  key={lvl}
                  onPress={() => onSelectDifficulty(lvl)}
                  className="flex-1 items-center rounded-[12px] py-2.5"
                  style={{
                    backgroundColor: active ? POOL_PALETTE.felt : "#0B0F14",
                    borderWidth: 1.5,
                    borderColor: active ? POOL_PALETTE.accent : "rgba(255,255,255,0.12)",
                  }}
                >
                  <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 15, fontWeight: "700", color: "#FFFFFF", textTransform: "uppercase" }}>
                    {lvl}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 14, fontWeight: "700", color: POOL_PALETTE.brassLight }}>
            AIM GUIDE LENGTH
          </Text>
          <View className="flex-row gap-2">
            {(
              [
                { id: "full", label: "Full Guide" },
                { id: "short", label: "Short Guide" },
                { id: "off", label: "Pro (Off)" },
              ] as const
            ).map((g) => {
              const active = aimGuide === g.id;
              return (
                <Pressable
                  key={g.id}
                  onPress={() => onSelectGuide(g.id)}
                  className="flex-1 items-center rounded-[12px] py-2"
                  style={{
                    backgroundColor: active ? "#273344" : "#0B0F14",
                    borderWidth: 1.5,
                    borderColor: active ? POOL_PALETTE.brass : "rgba(255,255,255,0.12)",
                  }}
                >
                  <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                    {g.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <PoolChunkyButton label="RACK 'EM UP" onPress={onStart} />
        </View>

        <Pressable
          onPress={onStartPartnerMatch}
          className="flex-row items-center justify-between rounded-[16px] px-4 py-3 active:opacity-85"
          style={{
            backgroundColor: POOL_PALETTE.panel,
            borderWidth: 1.5,
            borderColor: "#2ED47A",
          }}
        >
          <View className="flex-1 min-w-0 pr-2">
            <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 16, fontWeight: "700", color: "#FFFFFF" }}>
              PLAY WITH {partnerLabel ? partnerLabel.toUpperCase() : "PARTNER"}
            </Text>
            <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 11, color: POOL_PALETTE.muted }}>
              Live 2-player synced match on both phones
            </Text>
          </View>
          <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 12, fontWeight: "800", color: "#2ED47A" }}>
            2P ONLINE
          </Text>
        </Pressable>
      </View>

      <View style={{ height: 8 }} />
    </View>
  );
}

/** Screens 4 & 5 + Modals: Pause Menu, Result Screen (with stats count-up), Rules & Settings. */
export function PoolModals({
  showPause,
  showRules,
  showSettings,
  soundEnabled,
  musicEnabled,
  hapticsEnabled,
  match,
  onToggleSound,
  onToggleMusic,
  onToggleHaptics,
  onResume,
  onRestart,
  onHome,
  onOpenSettingsFromPause,
  onCloseRules,
  onCloseSettings,
}: {
  showPause: boolean;
  showRules: boolean;
  showSettings: boolean;
  soundEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  match: PoolMatchState | null;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onToggleHaptics: () => void;
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
  onOpenSettingsFromPause: () => void;
  onCloseRules: () => void;
  onCloseSettings: () => void;
}) {
  const winnerIdx = match?.winner;
  const winner = winnerIdx !== null && winnerIdx !== undefined ? match?.players[winnerIdx] : null;
  const [countPots, setCountPots] = useState(0);

  useEffect(() => {
    if (match?.phase !== "gameOver" || !winner) {
      setCountPots(0);
      return;
    }
    const target = winner.pocketedIds.length;
    if (target <= 0) return;
    let cur = 0;
    const id = setInterval(() => {
      cur += 1;
      setCountPots(cur);
      if (cur >= target) clearInterval(id);
    }, 85);
    return () => clearInterval(id);
  }, [match?.phase, winner]);

  return (
    <>
      <Modal transparent animationType="fade" visible={showPause}>
        <View className="flex-1 items-center justify-center bg-black/75 px-6">
          <View
            className="w-full max-w-[330px] gap-3 p-5"
            style={{ backgroundColor: POOL_PALETTE.panelSolid, borderRadius: 22, borderWidth: 1.5, borderColor: POOL_PALETTE.brass }}
          >
            <Text className="text-center" style={{ fontFamily: POOL_FONTS.heading, fontSize: 24, fontWeight: "700", color: POOL_PALETTE.accent }}>
              PAUSED
            </Text>
            <PoolChunkyButton label="RESUME" onPress={onResume} />
            <PoolChunkyButton label="RESTART RACK" color="#263140" bottomColor="#111720" textColor="#FFFFFF" small onPress={onRestart} />
            <PoolChunkyButton label="SETTINGS" color="#263140" bottomColor="#111720" textColor="#FFFFFF" small onPress={onOpenSettingsFromPause} />
            <PoolChunkyButton label="QUIT TO HOME" color="#52222A" bottomColor="#2A0F14" textColor="#FFFFFF" small onPress={onHome} />
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={Boolean(match?.phase === "gameOver" && winner)}>
        <View className="flex-1 items-center justify-center bg-black/80 px-5">
          {winner ? (
            <View
              className="w-full max-w-[360px] gap-3.5 p-5"
              style={{ backgroundColor: POOL_PALETTE.panelSolid, borderRadius: 24, borderWidth: 2, borderColor: POOL_PALETTE.accent }}
            >
              <View className="items-center gap-1">
                <Text className="text-[34px]">{winner.avatar}</Text>
                <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 26, fontWeight: "800", color: POOL_PALETTE.accent }}>
                  {winner.name} Wins!
                </Text>
                <Text className="text-center" style={{ fontFamily: POOL_FONTS.body, fontSize: 13, color: "#FFFFFF" }}>
                  {match?.winReason}
                </Text>
              </View>

              <View className="gap-1.5 rounded-[14px] bg-[#0B0F14]/80 p-3">
                <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 12, color: POOL_PALETTE.brassLight }}>
                  Winner Balls Pocketed: {countPots}
                </Text>
                {match?.players.map((p) => (
                  <View key={p.id} className="flex-row items-center justify-between">
                    <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 12, color: "#FFFFFF" }}>
                      {p.avatar} {p.name}
                    </Text>
                    <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 11, color: POOL_PALETTE.muted }}>
                      {p.pocketedIds.length} potted • {p.fouls} fouls • {p.longestShotPx}px shot
                    </Text>
                  </View>
                ))}
              </View>

              <PoolChunkyButton label="REMATCH" onPress={onRestart} />
              <PoolChunkyButton label="HOME" color="#263140" bottomColor="#111720" textColor="#FFFFFF" small onPress={onHome} />
            </View>
          ) : null}
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={showRules}>
        <View className="flex-1 items-center justify-center bg-black/75 px-5">
          <View
            className="w-full max-w-[380px] gap-2.5 p-5"
            style={{ backgroundColor: POOL_PALETTE.panelSolid, borderRadius: 22, borderWidth: 1.5, borderColor: POOL_PALETTE.brass }}
          >
            <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 22, fontWeight: "700", color: POOL_PALETTE.accent }}>
              HOW TO PLAY 8-BALL
            </Text>
            <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 12, color: "#FFFFFF", lineHeight: 18 }}>
              • Drag anywhere on the felt to rotate your cue stick. Pull the right PULL bar downward and release to strike.
            </Text>
            <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 12, color: "#FFFFFF", lineHeight: 18 }}>
              • Tap the mini cue ball SPIN control for Follow (+top), Draw (-back), or Left/Right English.
            </Text>
            <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 12, color: "#FFFFFF", lineHeight: 18 }}>
              • Break legally (pot a ball or hit 4+ rails). After break, sinking a solid or stripe claims your group.
            </Text>
            <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 12, color: POOL_PALETTE.brassLight, lineHeight: 18 }}>
              • Fouls (scratch, wrong group first, no rail) grant Ball-in-Hand. On the 8-ball, tap a pocket to call it!
            </Text>
            <PoolChunkyButton label="GOT IT" small onPress={onCloseRules} />
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={showSettings}>
        <View className="flex-1 items-center justify-center bg-black/75 px-5">
          <View
            className="w-full max-w-[340px] gap-2.5 p-5"
            style={{ backgroundColor: POOL_PALETTE.panelSolid, borderRadius: 22, borderWidth: 1.5, borderColor: POOL_PALETTE.brass }}
          >
            <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 22, fontWeight: "700", color: POOL_PALETTE.accent }}>
              SETTINGS
            </Text>
            {[
              { label: "Sound Effects", on: soundEnabled, toggle: onToggleSound },
              { label: "Lounge Ambient Music", on: musicEnabled, toggle: onToggleMusic },
              { label: "Haptic Feedback", on: hapticsEnabled, toggle: onToggleHaptics },
            ].map((row) => (
              <Pressable
                key={row.label}
                onPress={row.toggle}
                className="flex-row items-center justify-between rounded-[12px] bg-[#0B0F14]/85 px-3.5 py-2.5"
              >
                <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 13, color: "#FFFFFF" }}>{row.label}</Text>
                <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 13, color: row.on ? "#2ED47A" : POOL_PALETTE.muted }}>
                  {row.on ? "ON" : "OFF"}
                </Text>
              </Pressable>
            ))}
            <PoolChunkyButton label="DONE" small onPress={onCloseSettings} />
          </View>
        </View>
      </Modal>
    </>
  );
}
