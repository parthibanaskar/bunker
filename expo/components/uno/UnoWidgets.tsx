import { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { Text } from "@/components/ui/Text";
import { UNO_COLORS, type UnoColor, type UnoPlayer, type UnoState } from "@/lib/uno";

import { FONT_BODY, FONT_HEADING, PALETTE, UNO_COLOR_HEX, UNO_DARK_HEX, UnoCardBack } from "./UnoIcons";

/** Chunky 3D rounded button with visible bottom edge and press-down squash animation. */
export function ChunkyButton({
  label,
  color = PALETTE.blue,
  bottomColor = PALETTE.blueDark,
  textColor = "#FFFFFF",
  disabled,
  small,
  onPress,
}: {
  label: string;
  color?: string;
  bottomColor?: string;
  textColor?: string;
  disabled?: boolean;
  small?: boolean;
  onPress: () => void;
}) {
  const press = useSharedValue(0);
  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: press.value * 3 },
      { scaleX: 1 + press.value * 0.025 },
      { scaleY: 1 - press.value * 0.04 },
    ],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={() => {
        press.value = withSpring(1, { damping: 14, stiffness: 320 });
      }}
      onPressOut={() => {
        press.value = withSpring(0, { damping: 12, stiffness: 260 });
      }}
      onPress={onPress}
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View
        style={[
          animStyle,
          {
            backgroundColor: color,
            borderBottomWidth: small ? 4 : 5,
            borderBottomColor: bottomColor,
            borderRadius: small ? 16 : 20,
            paddingHorizontal: small ? 16 : 24,
            paddingVertical: small ? 9 : 13,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: color,
            shadowOffset: { width: 0, height: 5 },
            shadowOpacity: 0.35,
            shadowRadius: 10,
          },
        ]}
      >
        <Text
          style={{
            fontFamily: FONT_HEADING,
            fontSize: small ? 14 : 18,
            fontWeight: "800",
            color: textColor,
            letterSpacing: 0.4,
          }}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/** Opponent seat pod with fanned mini card backs, active ring, countdown bar, and score badge. */
export function OpponentPod({
  player,
  active,
  timerFrac,
  vulnerable,
  onCatch,
}: {
  player: UnoPlayer;
  active: boolean;
  timerFrac: number;
  vulnerable: boolean;
  onCatch: () => void;
}) {
  const shown = Math.min(5, player.hand.length);
  return (
    <View
      style={{
        backgroundColor: PALETTE.panel,
        borderRadius: 16,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderWidth: 2,
        borderColor: active ? PALETTE.yellow : vulnerable ? PALETTE.red : "rgba(255,255,255,0.14)",
        minWidth: 104,
        alignItems: "center",
        shadowColor: active ? PALETTE.yellow : "#000",
        shadowOpacity: active ? 0.45 : 0.25,
        shadowRadius: active ? 10 : 5,
      }}
    >
      <View className="flex-row items-center gap-1.5">
        <Text className="text-[16px]">{player.avatar}</Text>
        <View>
          <Text style={{ fontFamily: FONT_HEADING, fontSize: 12, fontWeight: "700", color: "#FFFFFF" }} numberOfLines={1}>
            {player.name}
          </Text>
          <Text style={{ fontFamily: FONT_BODY, fontSize: 10, color: "rgba(255,255,255,0.72)" }}>
            {player.hand.length} cards • {player.score}p
          </Text>
        </View>
      </View>

      <View className="mt-1.5 flex-row justify-center">
        {Array.from({ length: shown }, (_, i) => (
          <View key={i} style={{ marginLeft: i === 0 ? 0 : -11 }}>
            <UnoCardBack width={22} height={32} />
          </View>
        ))}
      </View>

      {active ? (
        <View className="mt-1.5 h-[4px] w-full overflow-hidden rounded-full bg-white/15">
          <View
            style={{
              width: `${Math.max(4, Math.round(timerFrac * 100))}%`,
              height: "100%",
              backgroundColor: timerFrac < 0.3 ? PALETTE.red : PALETTE.yellow,
            }}
          />
        </View>
      ) : null}

      {vulnerable ? (
        <Pressable
          onPress={onCatch}
          className="mt-1 rounded-full px-2.5 py-0.5 active:scale-[0.94]"
          style={{ backgroundColor: PALETTE.red }}
        >
          <Text style={{ fontFamily: FONT_HEADING, fontSize: 10, fontWeight: "800", color: "#FFFFFF" }}>
            CATCH +2!
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** SVG turn-direction orbit arrow around the center piles. */
export function DirectionArrow({ direction }: { direction: 1 | -1 }) {
  return (
    <View style={{ transform: [{ scaleX: direction === 1 ? 1 : -1 }] }}>
      <Svg width={220} height={32} viewBox="0 0 220 32">
        <Path
          d="M24 22 C72 6, 148 6, 192 20"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth={3}
          strokeDasharray="6 5"
          fill="none"
          strokeLinecap="round"
        />
        <Path d="M188 12 L202 22 L185 26 Z" fill={PALETTE.yellow} />
      </Svg>
    </View>
  );
}

/** Radial 4-quadrant neon color picker popup when playing a Wild card. */
export function RadialColorPicker({
  visible,
  onSelect,
}: {
  visible: boolean;
  onSelect: (color: UnoColor) => void;
}) {
  if (!visible) return null;
  return (
    <Modal transparent animationType="fade" visible={visible}>
      <View className="flex-1 items-center justify-center bg-[#0F1630]/80 px-6">
        <View
          style={{
            backgroundColor: PALETTE.panel,
            borderRadius: 28,
            padding: 22,
            alignItems: "center",
            borderWidth: 2,
            borderColor: "rgba(255,255,255,0.18)",
          }}
        >
          <Text style={{ fontFamily: FONT_HEADING, fontSize: 20, fontWeight: "800", color: "#FFFFFF", marginBottom: 14 }}>
            Choose Color
          </Text>
          <View className="flex-row flex-wrap justify-center gap-3" style={{ width: 200 }}>
            {UNO_COLORS.map((col) => {
              const fill = UNO_COLOR_HEX[col];
              const dark = UNO_DARK_HEX[col];
              return (
                <Pressable
                  key={col}
                  accessibilityRole="button"
                  accessibilityLabel={`Pick ${col}`}
                  onPress={() => onSelect(col)}
                  className="active:scale-[0.93]"
                  style={{
                    width: 88,
                    height: 88,
                    borderRadius: 26,
                    backgroundColor: fill,
                    borderBottomWidth: 6,
                    borderBottomColor: dark,
                    borderWidth: 3,
                    borderColor: "#FFFFFF",
                    alignItems: "center",
                    justifyContent: "center",
                    shadowColor: fill,
                    shadowOpacity: 0.65,
                    shadowRadius: 12,
                  }}
                >
                  <Text style={{ fontFamily: FONT_HEADING, fontSize: 14, fontWeight: "800", color: "#FFFFFF", textTransform: "uppercase" }}>
                    {col}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Round End & Match End (500-pt) modal with animated score count-up & breakdown. */
export function RoundEndModal({
  state,
  onNextRound,
  onPlayAgain,
  onHome,
}: {
  state: UnoState;
  onNextRound: () => void;
  onPlayAgain: () => void;
  onHome: () => void;
}) {
  const open = state.phase === "roundEnd" || state.phase === "matchEnd";
  const [shownEarned, setShownEarned] = useState(0);

  useEffect(() => {
    if (!open) {
      setShownEarned(0);
      return;
    }
    const target = state.roundPointsEarned;
    if (target <= 0) {
      setShownEarned(0);
      return;
    }
    let cur = 0;
    const step = Math.max(1, Math.ceil(target / 24));
    const id = setInterval(() => {
      cur = Math.min(target, cur + step);
      setShownEarned(cur);
      if (cur >= target) clearInterval(id);
    }, 28);
    return () => clearInterval(id);
  }, [open, state.roundPointsEarned]);

  if (!open || state.roundWinnerIndex === null) return null;
  const winner = state.players[state.roundWinnerIndex]!;
  const isMatchOver = state.phase === "matchEnd";

  return (
    <Modal transparent animationType="fade" visible={open}>
      <View className="flex-1 items-center justify-center bg-[#0F1630]/85 px-5">
        <View
          className="w-full max-w-[360px] gap-4 p-5"
          style={{
            backgroundColor: PALETTE.panel,
            borderRadius: 24,
            borderWidth: 2,
            borderColor: PALETTE.yellow,
          }}
        >
          <View className="items-center gap-1">
            <Text className="text-[34px]">{winner.avatar}</Text>
            <Text style={{ fontFamily: FONT_HEADING, fontSize: 24, fontWeight: "900", color: PALETTE.yellow }}>
              {isMatchOver ? `${winner.name} Wins Match!` : `${winner.name} Takes Round ${state.roundNumber}!`}
            </Text>
            <Text style={{ fontFamily: FONT_HEADING, fontSize: 18, fontWeight: "800", color: PALETTE.green }}>
              +{shownEarned} pts (Total: {winner.score}/{state.targetScore})
            </Text>
          </View>

          <View className="gap-1.5 rounded-[16px] bg-[#0F1630]/60 p-3">
            {state.players.map((p, idx) => {
              const bd = state.roundBreakdown.find((b) => b.playerId === p.id);
              return (
                <View key={p.id} className="flex-row items-center justify-between py-1">
                  <Text style={{ fontFamily: FONT_BODY, fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
                    {p.avatar} {p.name} {idx === state.roundWinnerIndex ? "★" : ""}
                  </Text>
                  <Text style={{ fontFamily: FONT_BODY, fontSize: 12, color: "rgba(255,255,255,0.75)" }}>
                    {bd && bd.cardsLeft > 0 ? `${bd.cardsLeft} left (+${bd.pointsGiven})` : ""} • {p.score} pts
                  </Text>
                </View>
              );
            })}
          </View>

          <View className="gap-2.5">
            <ChunkyButton
              label={isMatchOver ? "Play Again" : "Next Round"}
              color={PALETTE.green}
              bottomColor={PALETTE.greenDark}
              onPress={isMatchOver ? onPlayAgain : onNextRound}
            />
            <ChunkyButton
              label="Home"
              color={PALETTE.blue}
              bottomColor={PALETTE.blueDark}
              small
              onPress={onHome}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Glassy How-To-Play & Settings modal dialogs. */
export function InfoModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!visible) return null;
  return (
    <Modal transparent animationType="fade" visible={visible}>
      <View className="flex-1 items-center justify-center bg-[#0F1630]/85 px-5">
        <View
          className="w-full max-w-[360px] gap-4 p-5"
          style={{
            backgroundColor: PALETTE.panel,
            borderRadius: 24,
            borderWidth: 2,
            borderColor: "rgba(255,255,255,0.2)",
          }}
        >
          <Text style={{ fontFamily: FONT_HEADING, fontSize: 22, fontWeight: "800", color: "#FFFFFF" }}>
            {title}
          </Text>
          {children}
          <ChunkyButton label="Got it" color={PALETTE.blue} bottomColor={PALETTE.blueDark} small onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
