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
import type { CarromBotDifficulty } from "@/carrom/bots/ai";
import { CARROM_FONTS, CARROM_PALETTE } from "@/carrom/config/theme";
import type { CarromMatchState, CarromMode } from "@/carrom/game_logic/rules";

import { CarromChunkyButton } from "./CarromControls";

export type CarromGuideLevel = "full" | "short" | "off";

function AnimatedCarromHero() {
  const bob = useSharedValue(0);

  useEffect(() => {
    bob.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1550, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1550, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
  }, [bob]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -3 + bob.value * 6 }, { scale: 1 + bob.value * 0.03 }],
  }));

  return (
    <View className="items-center">
      <Animated.View
        style={[
          animStyle,
          {
            width: 88,
            height: 88,
            borderRadius: 99,
            backgroundColor: CARROM_PALETTE.boardSurface,
            borderWidth: 5,
            borderColor: CARROM_PALETTE.frame,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: CARROM_PALETTE.accent,
            shadowOpacity: 0.45,
            shadowRadius: 16,
          },
        ]}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 99,
            backgroundColor: CARROM_PALETTE.queenRed,
            borderWidth: 3,
            borderColor: CARROM_PALETTE.brass,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View style={{ width: 10, height: 10, borderRadius: 99, backgroundColor: "#FFE8A3" }} />
        </View>
      </Animated.View>
      <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 40, fontWeight: "800", letterSpacing: 3, color: CARROM_PALETTE.accent, marginTop: 6 }}>
        CARROM
      </Text>
      <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 12, color: CARROM_PALETTE.brassLight, letterSpacing: 1.4 }}>
        WARM TEAK ROOM • 120 HZ POWDERED PHYSICS
      </Text>
    </View>
  );
}

/** Screen 1: Splash & Home screen for Carrom. */
export function CarromHomeScreen({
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
    <View className="flex-1 justify-between px-6 py-4" style={{ backgroundColor: CARROM_PALETTE.background }}>
      <View className="flex-row items-center justify-between">
        <CarromChunkyButton label="← GAMES" color="#3D2E25" bottomColor="#1E140E" textColor="#FFFFFF" small onPress={onBack} />
        <View className="rounded-full px-3 py-1" style={{ backgroundColor: "rgba(214, 40, 57, 0.25)", borderWidth: 1, borderColor: CARROM_PALETTE.queenRim }}>
          <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 11, fontWeight: "700", color: "#FFB3BA" }}>
            FIRST TO 25 PTS
          </Text>
        </View>
      </View>

      <View className="items-center gap-5">
        <AnimatedCarromHero />
        <View
          className="w-full max-w-[360px] gap-3 p-4"
          style={{
            backgroundColor: CARROM_PALETTE.panel,
            borderRadius: 22,
            borderWidth: 1.5,
            borderColor: "rgba(201, 162, 75, 0.45)",
          }}
        >
          <CarromChunkyButton label="PLAY CARROM" onPress={onPlay} />
          <View className="flex-row gap-3">
            <View className="flex-1">
              <CarromChunkyButton label="HOW TO PLAY" color="#3D2E25" bottomColor="#1E140E" textColor="#FFFFFF" small onPress={onRules} />
            </View>
            <View className="flex-1">
              <CarromChunkyButton label="SETTINGS" color={CARROM_PALETTE.brass} bottomColor={CARROM_PALETTE.brassDark} textColor="#1B1410" small onPress={onSettings} />
            </View>
          </View>
        </View>
      </View>

      <Text className="text-center" style={{ fontFamily: CARROM_FONTS.body, fontSize: 12, color: CARROM_PALETTE.muted }}>
        Singles &amp; Doubles • Queen Cover Rule • Slingshot Flick
      </Text>
    </View>
  );
}

/** Screen 2: Mode Select (Singles/Doubles, vs Bot difficulty, Aim Guide, or 2P Synced Online with Partner). */
export function CarromModeScreen({
  mode,
  difficulty,
  aimGuide,
  partnerLabel,
  onSelectMode,
  onSelectDifficulty,
  onSelectGuide,
  onStartPartnerMatch,
  onStart,
  onBack,
}: {
  mode: CarromMode;
  difficulty: CarromBotDifficulty;
  aimGuide: CarromGuideLevel;
  partnerLabel: string | null;
  onSelectMode: (m: CarromMode) => void;
  onSelectDifficulty: (d: CarromBotDifficulty) => void;
  onSelectGuide: (g: CarromGuideLevel) => void;
  onStartPartnerMatch: () => void;
  onStart: () => void;
  onBack: () => void;
}) {
  return (
    <View className="flex-1 justify-between px-5 py-4" style={{ backgroundColor: CARROM_PALETTE.background }}>
      <View className="flex-row items-center justify-between">
        <CarromChunkyButton label="← BACK" color="#3D2E25" bottomColor="#1E140E" textColor="#FFFFFF" small onPress={onBack} />
        <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 22, fontWeight: "700", color: CARROM_PALETTE.accent }}>
          MODE SELECT
        </Text>
        <View style={{ width: 72 }} />
      </View>

      <View className="w-full max-w-[400px] self-center gap-3.5">
        <View
          className="gap-3 p-4"
          style={{
            backgroundColor: CARROM_PALETTE.panel,
            borderRadius: 20,
            borderWidth: 1.5,
            borderColor: "rgba(201, 162, 75, 0.45)",
          }}
        >
          <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 15, fontWeight: "700", color: CARROM_PALETTE.brassLight }}>
            FORMAT
          </Text>
          <View className="flex-row gap-2">
            {(
              [
                { id: "singles", label: "Singles (1v1)" },
                { id: "doubles", label: "Doubles (2v2)" },
              ] as const
            ).map((opt) => {
              const active = mode === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => onSelectMode(opt.id)}
                  className="flex-1 items-center rounded-[12px] py-2.5"
                  style={{
                    backgroundColor: active ? CARROM_PALETTE.frameHighlight : "#1B1410",
                    borderWidth: 1.5,
                    borderColor: active ? CARROM_PALETTE.accent : "rgba(255,255,255,0.12)",
                  }}
                >
                  <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 14, fontWeight: "700", color: CARROM_PALETTE.brassLight }}>
            BOT DIFFICULTY
          </Text>
          <View className="flex-row gap-2">
            {(["easy", "medium", "hard"] as const).map((lvl) => {
              const active = difficulty === lvl;
              return (
                <Pressable
                  key={lvl}
                  onPress={() => onSelectDifficulty(lvl)}
                  className="flex-1 items-center rounded-[12px] py-2"
                  style={{
                    backgroundColor: active ? CARROM_PALETTE.crimson : "#1B1410",
                    borderWidth: 1.5,
                    borderColor: active ? CARROM_PALETTE.accent : "rgba(255,255,255,0.12)",
                  }}
                >
                  <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 14, fontWeight: "700", color: "#FFFFFF", textTransform: "uppercase" }}>
                    {lvl}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 14, fontWeight: "700", color: CARROM_PALETTE.brassLight }}>
            AIM GUIDE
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
                    backgroundColor: active ? "#3D2E25" : "#1B1410",
                    borderWidth: 1.5,
                    borderColor: active ? CARROM_PALETTE.brass : "rgba(255,255,255,0.12)",
                  }}
                >
                  <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                    {g.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <CarromChunkyButton label="START BOARD" onPress={onStart} />
        </View>

        <Pressable
          onPress={onStartPartnerMatch}
          className="flex-row items-center justify-between rounded-[16px] px-4 py-3 active:opacity-85"
          style={{
            backgroundColor: CARROM_PALETTE.panel,
            borderWidth: 1.5,
            borderColor: "#2ED47A",
          }}
        >
          <View className="flex-1 min-w-0 pr-2">
            <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 15, fontWeight: "700", color: "#FFFFFF" }}>
              PLAY WITH {partnerLabel ? partnerLabel.toUpperCase() : "PARTNER"}
            </Text>
            <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 11, color: CARROM_PALETTE.muted }}>
              Live 2-player synced match on both phones
            </Text>
          </View>
          <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 12, fontWeight: "800", color: "#2ED47A" }}>
            2P ONLINE
          </Text>
        </Pressable>
      </View>

      <View style={{ height: 8 }} />
    </View>
  );
}

/** Pause, Board/Match Result (with score count-up), Rules & Settings modals for Carrom. */
export function CarromModals({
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
  onNextBoard,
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
  match: CarromMatchState | null;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onToggleHaptics: () => void;
  onResume: () => void;
  onNextBoard: () => void;
  onRestart: () => void;
  onHome: () => void;
  onOpenSettingsFromPause: () => void;
  onCloseRules: () => void;
  onCloseSettings: () => void;
}) {
  const ended = match && (match.phase === "boardEnd" || match.phase === "matchEnd");
  const [shownPts, setShownPts] = useState(0);

  useEffect(() => {
    if (!ended || !match) {
      setShownPts(0);
      return;
    }
    const target = match.boardPointsEarned;
    if (target <= 0) return;
    let cur = 0;
    const id = setInterval(() => {
      cur += 1;
      setShownPts(cur);
      if (cur >= target) clearInterval(id);
    }, 60);
    return () => clearInterval(id);
  }, [ended, match]);

  return (
    <>
      <Modal transparent animationType="fade" visible={showPause}>
        <View className="flex-1 items-center justify-center bg-black/75 px-6">
          <View
            className="w-full max-w-[330px] gap-3 p-5"
            style={{ backgroundColor: CARROM_PALETTE.panelSolid, borderRadius: 22, borderWidth: 1.5, borderColor: CARROM_PALETTE.brass }}
          >
            <Text className="text-center" style={{ fontFamily: CARROM_FONTS.heading, fontSize: 24, fontWeight: "700", color: CARROM_PALETTE.accent }}>
              PAUSED
            </Text>
            <CarromChunkyButton label="RESUME" onPress={onResume} />
            <CarromChunkyButton label="RESTART MATCH" color="#3D2E25" bottomColor="#1E140E" textColor="#FFFFFF" small onPress={onRestart} />
            <CarromChunkyButton label="SETTINGS" color="#3D2E25" bottomColor="#1E140E" textColor="#FFFFFF" small onPress={onOpenSettingsFromPause} />
            <CarromChunkyButton label="QUIT TO HOME" color="#52222A" bottomColor="#2A0F14" textColor="#FFFFFF" small onPress={onHome} />
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={Boolean(ended && match?.boardWinnerTeam)}>
        <View className="flex-1 items-center justify-center bg-black/80 px-5">
          {match && match.boardWinnerTeam ? (
            <View
              className="w-full max-w-[360px] gap-3.5 p-5"
              style={{ backgroundColor: CARROM_PALETTE.panelSolid, borderRadius: 24, borderWidth: 2, borderColor: CARROM_PALETTE.accent }}
            >
              <View className="items-center gap-1">
                <Text className="text-[32px]">{match.boardWinnerTeam === "white" ? "⚪" : "⚫"}</Text>
                <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 25, fontWeight: "800", color: CARROM_PALETTE.accent }}>
                  {match.phase === "matchEnd"
                    ? `${match.boardWinnerTeam.toUpperCase()} Wins Match!`
                    : `${match.boardWinnerTeam.toUpperCase()} Takes Board ${match.boardNumber}`}
                </Text>
                <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 18, color: "#2ED47A" }}>
                  +{shownPts} pts (Target: {match.targetMatchScore})
                </Text>
              </View>

              <View className="gap-1.5 rounded-[14px] bg-[#1B1410]/85 p-3">
                <View className="flex-row justify-between">
                  <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 13, color: "#FFFFFF" }}>⚪ White Team</Text>
                  <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 15, color: CARROM_PALETTE.accent }}>{match.teamScores.white} pts</Text>
                </View>
                <View className="flex-row justify-between">
                  <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 13, color: "#FFFFFF" }}>⚫ Black Team</Text>
                  <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 15, color: CARROM_PALETTE.accent }}>{match.teamScores.black} pts</Text>
                </View>
              </View>

              <CarromChunkyButton
                label={match.phase === "matchEnd" ? "REMATCH" : "NEXT BOARD"}
                onPress={match.phase === "matchEnd" ? onRestart : onNextBoard}
              />
              <CarromChunkyButton label="HOME" color="#3D2E25" bottomColor="#1E140E" textColor="#FFFFFF" small onPress={onHome} />
            </View>
          ) : null}
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={showRules}>
        <View className="flex-1 items-center justify-center bg-black/75 px-5">
          <View
            className="w-full max-w-[380px] gap-2.5 p-5"
            style={{ backgroundColor: CARROM_PALETTE.panelSolid, borderRadius: 22, borderWidth: 1.5, borderColor: CARROM_PALETTE.brass }}
          >
            <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 22, fontWeight: "700", color: CARROM_PALETTE.accent }}>
              HOW TO PLAY CARROM
            </Text>
            <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 12, color: "#FFFFFF", lineHeight: 18 }}>
              • Slide the striker along your baseline slider, then drag backward from the striker like a slingshot and release to flick!
            </Text>
            <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 12, color: "#FFFFFF", lineHeight: 18 }}>
              • Pocket White pieces to score and shoot again. Pocketing the Red Queen (+3) requires covering it with an own piece on the same or next shot!
            </Text>
            <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 12, color: CARROM_PALETTE.brassLight, lineHeight: 18 }}>
              • Pocketing the striker is a foul: 1 pocketed piece returns to the center. First team to 25 points wins!
            </Text>
            <CarromChunkyButton label="GOT IT" small onPress={onCloseRules} />
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={showSettings}>
        <View className="flex-1 items-center justify-center bg-black/75 px-5">
          <View
            className="w-full max-w-[340px] gap-2.5 p-5"
            style={{ backgroundColor: CARROM_PALETTE.panelSolid, borderRadius: 22, borderWidth: 1.5, borderColor: CARROM_PALETTE.brass }}
          >
            <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 22, fontWeight: "700", color: CARROM_PALETTE.accent }}>
              SETTINGS
            </Text>
            {[
              { label: "Sound Effects", on: soundEnabled, toggle: onToggleSound },
              { label: "Calm Background Music", on: musicEnabled, toggle: onToggleMusic },
              { label: "Haptic Feedback", on: hapticsEnabled, toggle: onToggleHaptics },
            ].map((row) => (
              <Pressable
                key={row.label}
                onPress={row.toggle}
                className="flex-row items-center justify-between rounded-[12px] bg-[#1B1410]/85 px-3.5 py-2.5"
              >
                <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 13, color: "#FFFFFF" }}>{row.label}</Text>
                <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 13, color: row.on ? "#2ED47A" : CARROM_PALETTE.muted }}>
                  {row.on ? "ON" : "OFF"}
                </Text>
              </Pressable>
            ))}
            <CarromChunkyButton label="DONE" small onPress={onCloseSettings} />
          </View>
        </View>
      </Modal>
    </>
  );
}
