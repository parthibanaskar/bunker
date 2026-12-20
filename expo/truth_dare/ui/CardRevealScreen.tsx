import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";

import { Text } from "@/components/ui/Text";

import {
  playCardFlip,
  playCardSkip,
  playCardSuccess,
  playTimerWarning,
} from "../audio/modeAudio";
import { PARTY_I18N } from "../config/i18n";
import { type ModeThemeSpec, TD_FONTS } from "../config/theme";
import type { PartyPlayer, PartySessionState, PartySettings } from "../game_logic/gameState";
import { NOT_COMFORTABLE_NOTE } from "../safety/safetyFilter";
import { ChunkyPartyButton } from "./ChunkyPartyButton";
import {
  DoubleDareModal,
  GroupVotePanel,
  LieDetectorPanel,
} from "./SignatureOverlays";

/** 3D Flip-Reveal Card Screen with SVG ring timer, last-10s drama, and signature party interactions. */
export function CardRevealScreen({
  theme,
  session,
  settings,
  onBackToTable,
  onDone,
  onSkip,
  onNotComfortable,
  onDoubleDareTwist,
  onSetLieGuess,
  onRevealLieDetector,
  onGroupVote,
  onFinalizeGroupVote,
}: {
  theme: ModeThemeSpec;
  session: PartySessionState;
  settings: PartySettings;
  onBackToTable?: () => void;
  onDone: () => void;
  onSkip: () => void;
  onNotComfortable: () => void;
  onDoubleDareTwist: (challengerIdx: number, twist: string) => void;
  onSetLieGuess: (voterId: string, guess: "truth" | "lie") => void;
  onRevealLieDetector: (actualWasTruth: boolean) => void;
  onGroupVote: (targetId: string) => void;
  onFinalizeGroupVote: () => void;
}) {
  const strings = PARTY_I18N[settings.lang];
  const turn = session.activeTurn;
  const activePlayer: PartyPlayer | undefined = turn ? session.players[turn.playerIndex] : undefined;
  const card = turn?.card ?? null;
  const cardId = card?.id ?? "";
  const resolvedText = turn?.resolvedText ?? "";
  const isMystery = Boolean(turn?.isMystery);
  const hasLieTag = Boolean(card?.tags.includes("lie-detector"));
  const effectiveType = turn?.revealedType ?? card?.type ?? "truth";

  const [revealed, setRevealed] = useState(!isMystery);
  const [secondsLeft, setSecondsLeft] = useState(settings.timerSeconds);
  const [swappedNote, setSwappedNote] = useState(false);
  const [doubleModalOpen, setDoubleModalOpen] = useState(false);
  const [showLiePanel, setShowLiePanel] = useState(
    Boolean(hasLieTag && effectiveType === "truth"),
  );

  const flipRot = useSharedValue(isMystery ? 180 : 0);
  const shakeX = useSharedValue(0);
  const pulseScale = useSharedValue(1);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Trigger dramatic card flip + dare burst / truth shake ONLY when a new card is drawn.
  useEffect(() => {
    if (!cardId) return;
    const s = settingsRef.current;
    setSecondsLeft(s.timerSeconds);
    setRevealed(!isMystery);
    setShowLiePanel(hasLieTag && effectiveType === "truth");

    if (isMystery) {
      flipRot.value = 180;
    } else {
      flipRot.value = 90;
      flipRot.value = withSpring(0, { damping: 14, stiffness: 180 });
      playCardFlip(effectiveType === "dare", s.soundEnabled, s.hapticsEnabled, s.masterVolume);
      if (effectiveType === "dare") {
        pulseScale.value = withSequence(withTiming(1.04, { duration: 180 }), withSpring(1));
      } else {
        shakeX.value = withSequence(
          withTiming(-7, { duration: 60 }),
          withTiming(7, { duration: 60 }),
          withTiming(-4, { duration: 60 }),
          withTiming(0, { duration: 60 }),
        );
      }
    }
  }, [cardId, resolvedText, isMystery, hasLieTag, effectiveType, flipRot, pulseScale, shakeX]);

  // Countdown ring interval + last 10s heartbeat drama.
  useEffect(() => {
    if (!revealed || !cardId) return;
    const id = setInterval(() => {
      const s = settingsRef.current;
      setSecondsLeft((cur) => {
        if (cur <= 1) {
          clearInterval(id);
          return 0;
        }
        const next = cur - 1;
        if (next <= 10) {
          playTimerWarning(s.soundEnabled, s.hapticsEnabled, s.masterVolume);
          pulseScale.value = withSequence(withTiming(1.025, { duration: 120 }), withTiming(1, { duration: 180 }));
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [cardId, pulseScale, revealed]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1000 },
      { rotateY: `${flipRot.value}deg` },
      { translateX: shakeX.value },
      { scale: pulseScale.value },
    ],
  }));

  if (!turn || !activePlayer || !card) return null;

  const isLowTime = secondsLeft > 0 && secondsLeft <= 10;
  const ringRadius = 22;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const progress = settings.timerSeconds > 0 ? Math.max(0, secondsLeft / settings.timerSeconds) : 0;
  const dashOffset = ringCircumference * (1 - progress);
  const typeColor = effectiveType === "dare" ? theme.primary : theme.secondary;

  const handleRevealMystery = () => {
    setRevealed(true);
    flipRot.value = withSpring(0, { damping: 14, stiffness: 170 });
    playCardFlip(effectiveType === "dare", settings.soundEnabled, settings.hapticsEnabled, settings.masterVolume);
    if (effectiveType === "dare") {
      pulseScale.value = withSequence(withTiming(1.05, { duration: 180 }), withSpring(1));
    } else {
      shakeX.value = withSequence(withTiming(-6, { duration: 60 }), withTiming(6, { duration: 60 }), withTiming(0, { duration: 60 }));
    }
  };

  return (
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingVertical: 14,
        gap: 12,
      }}
    >
      {/* Top Player & SVG Timer Ring Bar */}
      <View className="flex-row items-center justify-between gap-2">
        {onBackToTable ? (
          <Pressable
            onPress={onBackToTable}
            className="shrink-0 rounded-full px-3 py-2 active:scale-[0.95]"
            style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}
          >
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
              ← Table
            </Text>
          </Pressable>
        ) : null}

        <View
          className="flex-row items-center gap-2 rounded-full px-3.5 py-1.5 flex-1 min-w-0"
          style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: `${activePlayer.color}88` }}
        >
          <Text className="text-[19px]">{activePlayer.avatar}</Text>
          <Text
            numberOfLines={1}
            style={{ fontFamily: TD_FONTS.heading, fontSize: 15, fontWeight: "700", color: "#FFFFFF" }}
          >
            {activePlayer.name}
          </Text>
        </View>

        <View className="shrink-0 items-center justify-center" style={{ width: 54, height: 54 }}>
          <Svg width={54} height={54} viewBox="0 0 54 54">
            <Circle cx={27} cy={27} r={ringRadius} stroke="rgba(255,255,255,0.14)" strokeWidth={4} fill="none" />
            <Circle
              cx={27}
              cy={27}
              r={ringRadius}
              stroke={isLowTime ? "#FF4D5E" : theme.primary}
              strokeWidth={4}
              strokeLinecap="round"
              strokeDasharray={`${ringCircumference} ${ringCircumference}`}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 27 27)"
              fill="none"
            />
          </Svg>
          <Text
            style={{
              position: "absolute",
              fontFamily: TD_FONTS.heading,
              fontSize: 13,
              fontWeight: "700",
              color: isLowTime ? "#FF4D5E" : "#FFFFFF",
            }}
          >
            {secondsLeft}s
          </Text>
        </View>
      </View>

      {/* Swapped Respect Note */}
      {swappedNote ? (
        <View
          className="w-full max-w-[400px] self-center rounded-[14px] px-3.5 py-2"
          style={{ backgroundColor: "rgba(46, 212, 122, 0.16)", borderWidth: 1, borderColor: "#2ED47A" }}
        >
          <Text style={{ fontFamily: TD_FONTS.body, fontSize: 12, color: "#FFFFFF", textAlign: "center" }}>
            🛡️ {NOT_COMFORTABLE_NOTE} — drawn a fresh card for you.
          </Text>
        </View>
      ) : null}

      {/* Main Prompt Card */}
      <View className="w-full max-w-[400px] self-center gap-3">
        {!revealed ? (
          <Pressable onPress={handleRevealMystery}>
            <Animated.View
              style={[
                cardAnimStyle,
                {
                  minHeight: 280,
                  borderRadius: 28,
                  padding: 24,
                  backgroundColor: theme.panel,
                  borderWidth: 2,
                  borderColor: theme.tertiary,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 12,
                },
              ]}
            >
              <Text className="text-[48px]">🎴</Text>
              <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 24, fontWeight: "700", color: "#FFFFFF" }}>
                MYSTERY WILDCARD
              </Text>
              <Text style={{ fontFamily: TD_FONTS.body, fontSize: 13, color: theme.muted, textAlign: "center" }}>
                Truth or Dare? Tap to flip &amp; reveal for +5 bonus points!
              </Text>
            </Animated.View>
          </Pressable>
        ) : (
          <Animated.View
            style={[
              cardAnimStyle,
              {
                borderRadius: 28,
                padding: 20,
                backgroundColor: theme.panel,
                borderWidth: 2,
                borderColor: isLowTime ? "#FF4D5E" : typeColor,
                shadowColor: isLowTime ? "#FF4D5E" : typeColor,
                shadowOpacity: 0.45,
                shadowRadius: 20,
                gap: 14,
              },
            ]}
          >
            {/* Card Pill Header */}
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <View className="rounded-full px-3.5 py-1" style={{ backgroundColor: typeColor }}>
                <Text
                  style={{
                    fontFamily: TD_FONTS.heading,
                    fontSize: 12,
                    fontWeight: "700",
                    color: effectiveType === "dare" && theme.id !== "dark" ? "#14123A" : "#FFFFFF",
                  }}
                >
                  {effectiveType === "dare" ? "⚡ DARE" : "💬 TRUTH"} • {card.intensity.toUpperCase()}
                </Text>
              </View>

              {turn.isMystery ? (
                <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: "rgba(255,255,255,0.12)" }}>
                  <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 10, fontWeight: "700", color: theme.tertiary }}>
                    🎴 +5 MYSTERY
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Prompt Text */}
            <Text
              style={{
                fontFamily: TD_FONTS.heading,
                fontSize: 21,
                lineHeight: 29,
                fontWeight: "700",
                color: "#FFFFFF",
              }}
            >
              {turn.resolvedText}
            </Text>

            {/* Double Dare Active Twist Banner */}
            {turn.doubleDareTwist ? (
              <View
                className="rounded-[16px] p-3"
                style={{ backgroundColor: `${theme.primary}26`, borderWidth: 1, borderColor: theme.primary }}
              >
                <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: theme.primary }}>
                  🔥 DOUBLE DARE BY {turn.doubleDareChallengerName?.toUpperCase()} (+8 PTS):
                </Text>
                <Text className="mt-0.5 text-[13px] font-semibold text-white">{turn.doubleDareTwist}</Text>
              </View>
            ) : null}

            {/* Group Tap Vote Overlay */}
            {card.tags.includes("group") ? (
              <GroupVotePanel
                theme={theme}
                turn={turn}
                players={session.players}
                onVoteTarget={onGroupVote}
                onFinalizeVotes={onFinalizeGroupVote}
              />
            ) : null}

            {/* Lie Detector Mode */}
            {effectiveType === "truth" && showLiePanel ? (
              <LieDetectorPanel
                theme={theme}
                turn={turn}
                players={session.players}
                onSetGuess={onSetLieGuess}
                onReveal={onRevealLieDetector}
              />
            ) : null}

            {/* Signature Action Triggers */}
            <View className="flex-row flex-wrap gap-2 pt-1">
              {effectiveType === "dare" && !turn.doubleDareTwist ? (
                <Pressable
                  onPress={() => setDoubleModalOpen(true)}
                  className="rounded-full px-3 py-1.5"
                  style={{ backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: theme.primary }}
                >
                  <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: "#FFFFFF" }}>
                    🔥 {strings.doubleDare}
                  </Text>
                </Pressable>
              ) : null}

              {effectiveType === "truth" && !showLiePanel && session.players.length >= 2 ? (
                <Pressable
                  onPress={() => setShowLiePanel(true)}
                  className="rounded-full px-3 py-1.5"
                  style={{ backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: theme.secondary }}
                >
                  <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: "#FFFFFF" }}>
                    🕵️ {strings.lieDetector}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </Animated.View>
        )}
      </View>

      {/* Bottom Respectful Actions */}
      <View className="w-full max-w-[400px] self-center gap-2.5 pt-1">
        {revealed ? (
          <ChunkyPartyButton
            label={`✓ ${strings.done}`}
            color="#2ED47A"
            bottomColor="#1B9452"
            textColor="#14123A"
            onPress={() => {
              playCardSuccess(settings.soundEnabled, settings.hapticsEnabled, settings.masterVolume);
              onDone();
            }}
          />
        ) : null}

        <View className="flex-row gap-2.5">
          <View className="flex-1 min-w-0">
            <ChunkyPartyButton
              small
              label={`↷ ${strings.skip}${settings.skipPenaltyPoints > 0 ? ` (-${settings.skipPenaltyPoints})` : ""}`}
              color="rgba(255,255,255,0.14)"
              bottomColor="rgba(0,0,0,0.45)"
              textColor="#FFFFFF"
              onPress={() => {
                playCardSkip(settings.soundEnabled, settings.hapticsEnabled, settings.masterVolume);
                onSkip();
              }}
            />
          </View>
          <View className="flex-1 min-w-0">
            <ChunkyPartyButton
              small
              label={`🛡️ ${strings.notComfortable}`}
              color="rgba(255, 77, 94, 0.24)"
              bottomColor="rgba(160, 20, 40, 0.7)"
              textColor="#FFFFFF"
              onPress={() => {
                playCardSkip(settings.soundEnabled, settings.hapticsEnabled, settings.masterVolume);
                setSwappedNote(true);
                onNotComfortable();
              }}
            />
          </View>
        </View>
      </View>

      <DoubleDareModal
        visible={doubleModalOpen}
        theme={theme}
        lang={settings.lang}
        players={session.players}
        activePlayerIndex={turn.playerIndex}
        onApplyTwist={onDoubleDareTwist}
        onClose={() => setDoubleModalOpen(false)}
      />
    </ScrollView>
  );
}
