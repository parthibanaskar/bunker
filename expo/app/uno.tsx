import { LinearGradient } from "expo-linear-gradient";
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { UnoEffects, type UnoEffectCommand } from "@/components/uno/UnoEffects";
import { UnoFontLoader } from "@/components/uno/UnoFontLoader";
import { UnoHand } from "@/components/uno/UnoHand";
import { recordArcadeMatch } from "@/lib/api.gen";
import {
  FONT_BODY,
  FONT_HEADING,
  PALETTE,
  UNO_COLOR_HEX,
  UnoCardBack,
  UnoCardFace,
} from "@/components/uno/UnoIcons";
import { UnoDialogs, UnoHomeScreen, UnoModeScreen } from "@/components/uno/UnoScreens";
import {
  ChunkyButton,
  DirectionArrow,
  OpponentPod,
  RadialColorPicker,
  RoundEndModal,
} from "@/components/uno/UnoWidgets";
import {
  canPlayCard,
  UnoRules,
  type BotDifficulty,
  type UnoCard,
  type UnoColor,
  type UnoPlayerConfig,
  type UnoState,
} from "@/lib/uno";
import { playUnoSound } from "@/lib/uno-sfx";

type ScreenMode = "home" | "mode" | "table";

const TURN_DURATION_MS = 15000;
const BOT_PROFILES: readonly { id: string; name: string; avatar: string }[] = [
  { id: "bot-1", name: "Nova", avatar: "🤖" },
  { id: "bot-2", name: "Milo", avatar: "🐱" },
  { id: "bot-3", name: "Zoe", avatar: "🦉" },
];

function targetNormForPlayer(index: number, total: number): { x: number; y: number } {
  if (index === 0) return { x: 0.5, y: 0.84 };
  if (total === 2) return { x: 0.5, y: 0.16 };
  if (total === 3) {
    return index === 1 ? { x: 0.27, y: 0.16 } : { x: 0.73, y: 0.16 };
  }
  if (index === 1) return { x: 0.2, y: 0.23 };
  if (index === 2) return { x: 0.5, y: 0.14 };
  return { x: 0.8, y: 0.23 };
}

function buildMatchPlayers(botCount: 1 | 2 | 3, difficulty: BotDifficulty): UnoPlayerConfig[] {
  const players: UnoPlayerConfig[] = [{ id: "human", name: "You", avatar: "🦊", isBot: false }];
  for (let i = 0; i < botCount; i++) {
    const bot = BOT_PROFILES[i]!;
    players.push({ ...bot, isBot: true, difficulty });
  }
  return players;
}

export default function UnoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [screen, setScreen] = useState<ScreenMode>("home");
  const [botCount, setBotCount] = useState<1 | 2 | 3>(2);
  const [difficulty, setDifficulty] = useState<BotDifficulty>("medium");
  const [stubNotice, setStubNotice] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [showRules, setShowRules] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const [game, setGame] = useState<UnoState | null>(null);
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);
  const [dealKey, setDealKey] = useState(0);
  const [turnLeftMs, setTurnLeftMs] = useState(TURN_DURATION_MS);
  const [effectCmd, setEffectCmd] = useState<UnoEffectCommand | null>(null);
  const [popText, setPopText] = useState<string | null>(null);

  const lastSeqRef = useRef(-1);
  const tableShake = useSharedValue(0);
  const discardImpact = useSharedValue(1);
  const redFlash = useSharedValue(0);
  const arrowSpin = useSharedValue(0);
  const lastCardPulse = useSharedValue(1);

  const fireEffect = useCallback(
    (
      kind: UnoEffectCommand["kind"],
      seq: number,
      color?: UnoColor,
      targetNorm?: { x: number; y: number }
    ) => {
      setEffectCmd({ seq, kind, color, targetNorm });
    },
    []
  );

  const startFreshMatch = useCallback(() => {
    const next = UnoRules.createMatch(buildMatchPlayers(botCount, difficulty));
    lastSeqRef.current = -1;
    setPendingWildCard(null);
    setGame(next);
    setDealKey((k) => k + 1);
    setScreen("table");
  }, [botCount, difficulty]);

  const handleNextRound = useCallback(() => {
    setGame((prev) => (prev ? UnoRules.startNextRound(prev) : prev));
    setPendingWildCard(null);
    setDealKey((k) => k + 1);
  }, []);

  // Pulse LAST CARD button when human is at 1-2 cards and has not called it yet.
  const human = game?.players[0];
  const needsLastCardPulse = Boolean(
    game?.phase === "playing" && human && human.hand.length <= 2 && !human.calledLastCard
  );

  useEffect(() => {
    if (needsLastCardPulse) {
      lastCardPulse.value = withRepeat(
        withSequence(
          withTiming(1.09, { duration: 420, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 420, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
    } else {
      lastCardPulse.value = withSpring(1);
    }
  }, [lastCardPulse, needsLastCardPulse]);

  // Trigger audio, visual particles, impact shakes, and popups on every UnoRules event.
  useEffect(() => {
    if (!game?.lastEvent || lastSeqRef.current === game.eventSeq) {
      return;
    }
    lastSeqRef.current = game.eventSeq;
    const ev = game.lastEvent;
    const seq = game.eventSeq;
    const targetNorm =
      ev.targetIndex !== undefined
        ? targetNormForPlayer(ev.targetIndex, game.players.length)
        : undefined;

    if (ev.kind === "deal") {
      playUnoSound("deal", soundEnabled, hapticsEnabled);
      fireEffect("deal", seq);
      setTimeout(() => playUnoSound("deal", soundEnabled, false), 140);
      setTimeout(() => playUnoSound("deal", soundEnabled, false), 280);
      return;
    }
    if (ev.kind === "shuffle") {
      playUnoSound("shuffle", soundEnabled, hapticsEnabled);
      fireEffect("deal", seq);
      return;
    }
    if (ev.kind === "skip") {
      playUnoSound("skip", soundEnabled, hapticsEnabled);
      fireEffect("skip", seq, game.activeColor, targetNorm);
      discardImpact.value = withSequence(withTiming(1.1, { duration: 80 }), withSpring(1));
      setPopText("SKIPPED!");
      return;
    }
    if (ev.kind === "reverse") {
      playUnoSound("reverse", soundEnabled, hapticsEnabled);
      arrowSpin.value = withSpring(arrowSpin.value + 180, { damping: 12, stiffness: 180 });
      fireEffect("reverse", seq, game.activeColor);
      discardImpact.value = withSequence(withTiming(1.08, { duration: 80 }), withSpring(1));
      setPopText("REVERSE!");
      return;
    }
    if (ev.kind === "draw2" || ev.kind === "wild4") {
      playUnoSound("penalty", soundEnabled, hapticsEnabled);
      fireEffect(ev.kind, seq, ev.chosenColor ?? game.activeColor, targetNorm);
      discardImpact.value = withSequence(withTiming(1.14, { duration: 90 }), withSpring(1));
      tableShake.value = withSequence(
        withTiming(-5, { duration: 45 }),
        withTiming(5, { duration: 45 }),
        withTiming(0, { duration: 55 })
      );
      setPopText(ev.kind === "draw2" ? "+2!" : "+4!");
      return;
    }
    if (ev.kind === "wild") {
      playUnoSound("wild", soundEnabled, hapticsEnabled);
      fireEffect("wild", seq, ev.chosenColor ?? game.activeColor);
      discardImpact.value = withSequence(withTiming(1.1, { duration: 80 }), withSpring(1));
      return;
    }
    if (ev.kind === "draw") {
      playUnoSound("draw", soundEnabled, hapticsEnabled);
      fireEffect("draw", seq, game.activeColor, targetNormForPlayer(ev.actorIndex, game.players.length));
      return;
    }
    if (ev.kind === "lastCard") {
      playUnoSound("lastCard", soundEnabled, hapticsEnabled);
      setPopText("LAST CARD!");
      return;
    }
    if (ev.kind === "caught") {
      playUnoSound("caught", soundEnabled, hapticsEnabled);
      fireEffect("caught", seq, "red", targetNorm);
      redFlash.value = withSequence(withTiming(0.45, { duration: 80 }), withTiming(0, { duration: 360 }));
      tableShake.value = withSequence(
        withTiming(-8, { duration: 45 }),
        withTiming(8, { duration: 45 }),
        withTiming(-5, { duration: 45 }),
        withTiming(0, { duration: 60 })
      );
      setPopText("CAUGHT +2!");
      return;
    }
    if (ev.kind === "roundWin" || ev.kind === "matchWin") {
      playUnoSound("win", soundEnabled, hapticsEnabled);
      fireEffect("win", seq, game.activeColor);
      return;
    }
    playUnoSound("play", soundEnabled, hapticsEnabled);
    fireEffect("play", seq, game.activeColor);
    discardImpact.value = withSequence(withTiming(1.1, { duration: 75 }), withSpring(1));
  }, [
    arrowSpin,
    discardImpact,
    fireEffect,
    game,
    hapticsEnabled,
    redFlash,
    soundEnabled,
    tableShake,
  ]);

  // Clear floating pop banner after 1.1s.
  useEffect(() => {
    if (!popText) return;
    const t = setTimeout(() => setPopText(null), 1100);
    return () => clearTimeout(t);
  }, [popText]);

  // Turn countdown timer & auto-action if human runs out of time.
  const turnKey = `${game?.roundNumber ?? 0}-${game?.currentTurn ?? -1}-${game?.drawnPlayableCardId ?? ""}-${game?.awaitingOpeningWild ? 1 : 0}`;
  useEffect(() => {
    if (screen !== "table" || !game || game.phase !== "playing" || !timerEnabled) {
      return;
    }
    setTurnLeftMs(TURN_DURATION_MS);
    const id = setInterval(() => {
      setTurnLeftMs((prev) => Math.max(0, prev - 100));
    }, 100);
    return () => clearInterval(id);
  }, [game?.phase, screen, timerEnabled, turnKey]);

  useEffect(() => {
    if (!timerEnabled || screen !== "table" || !game || game.phase !== "playing") return;
    if (turnLeftMs > 0 || game.currentTurn !== 0) return;

    setPendingWildCard(null);
    if (game.awaitingOpeningWild) {
      setGame((prev) => (prev ? UnoRules.resolveOpeningWild(prev, 0, "red") : prev));
      return;
    }
    if (game.drawnPlayableCardId) {
      setGame((prev) => (prev ? UnoRules.passAfterDraw(prev, 0) : prev));
      return;
    }
    setGame((prev) => (prev ? UnoRules.drawOne(prev, 0) : prev));
  }, [game, screen, timerEnabled, turnLeftMs]);

  // Bot turn scheduler.
  useEffect(() => {
    if (screen !== "table" || !game || game.phase !== "playing") return;
    const active = game.players[game.currentTurn];
    if (!active?.isBot) return;

    const delay = game.drawnPlayableCardId ? 650 : 880;
    const id = setTimeout(() => {
      setGame((prev) => {
        if (!prev || prev.phase !== "playing") return prev;
        const turnIdx = prev.currentTurn;
        if (!prev.players[turnIdx]?.isBot) return prev;
        const move = UnoRules.pickBotMove(prev, turnIdx);
        if (move.type === "openingColor") {
          return UnoRules.resolveOpeningWild(prev, turnIdx, move.color);
        }
        if (move.type === "draw") {
          return UnoRules.drawOne(prev, turnIdx);
        }
        if (move.type === "pass") {
          return UnoRules.passAfterDraw(prev, turnIdx);
        }
        let next = prev;
        if (move.shouldCallLast) {
          next = UnoRules.callLastCard(next, turnIdx);
        }
        return UnoRules.playCard(next, turnIdx, move.cardId, move.color);
      });
    }, delay);
    return () => clearTimeout(id);
  }, [game, screen]);

  // Bots catch human if human forgot LAST CARD!
  useEffect(() => {
    if (screen !== "table" || !game || game.phase !== "playing") return;
    if (game.vulnerableLastCardIndex !== 0) return;

    const catchDelay = difficulty === "hard" ? 950 : difficulty === "medium" ? 1350 : 1850;
    const catchChance = difficulty === "hard" ? 0.95 : difficulty === "medium" ? 0.7 : 0.4;
    const id = setTimeout(() => {
      if (Math.random() > catchChance) return;
      setGame((prev) => {
        if (!prev || prev.phase !== "playing" || prev.vulnerableLastCardIndex !== 0) return prev;
        const catcher = prev.players.findIndex((p) => p.isBot);
        if (catcher < 1) return prev;
        return UnoRules.catchLastCard(prev, catcher);
      });
    }, catchDelay);
    return () => clearTimeout(id);
  }, [difficulty, game, game?.vulnerableLastCardIndex, screen]);

  const handlePlayHumanCard = useCallback(
    (card: UnoCard) => {
      if (!game || game.phase !== "playing" || game.currentTurn !== 0 || game.awaitingOpeningWild) {
        return;
      }
      if (card.color === "wild") {
        setPendingWildCard(card);
        return;
      }
      setGame((prev) => (prev ? UnoRules.playCard(prev, 0, card.id) : prev));
    },
    [game]
  );

  const handlePickColor = useCallback(
    (color: UnoColor) => {
      if (!game) return;
      if (game.awaitingOpeningWild && game.currentTurn === 0) {
        setGame((prev) => (prev ? UnoRules.resolveOpeningWild(prev, 0, color) : prev));
        return;
      }
      if (pendingWildCard) {
        const cardId = pendingWildCard.id;
        setPendingWildCard(null);
        setGame((prev) => (prev ? UnoRules.playCard(prev, 0, cardId, color) : prev));
      }
    },
    [game, pendingWildCard]
  );

  const handleDrawTap = useCallback(() => {
    if (!game || game.phase !== "playing" || game.currentTurn !== 0) return;
    if (game.awaitingOpeningWild || game.drawnPlayableCardId) return;
    setGame((prev) => (prev ? UnoRules.drawOne(prev, 0) : prev));
  }, [game]);

  const topCard = game ? game.discardPile[game.discardPile.length - 1] : undefined;
  const isMyTurn = Boolean(
    game && game.phase === "playing" && game.currentTurn === 0 && !game.awaitingOpeningWild
  );

  const lastRoundSavedRef = useRef(0);

  useEffect(() => {
    if (!game || (game.phase !== "roundEnd" && game.phase !== "matchEnd")) return;
    if (lastRoundSavedRef.current === game.roundNumber) return;
    lastRoundSavedRef.current = game.roundNumber;
    const won = game.roundWinnerIndex === 0 || game.matchWinnerIndex === 0;
    const score = game.players[0]?.score ?? 0;
    void recordArcadeMatch({ game: "uno", won, score }).catch(() => {});
  }, [game]);

  const playableIds = useMemo(() => {
    const set = new Set<string>();
    if (!game || !human || !topCard || !isMyTurn) return set;
    for (const c of human.hand) {
      if (game.drawnPlayableCardId && c.id !== game.drawnPlayableCardId) continue;
      if (canPlayCard(c, topCard, game.activeColor)) {
        set.add(c.id);
      }
    }
    return set;
  }, [game, human, isMyTurn, topCard]);

  const tableShakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tableShake.value }],
  }));
  const discardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: discardImpact.value }],
  }));
  const flashStyle = useAnimatedStyle(() => ({
    opacity: redFlash.value,
  }));
  const arrowAnimStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${arrowSpin.value}deg` }],
  }));
  const lastCardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: lastCardPulse.value }],
  }));

  const timerFrac = timerEnabled ? Math.max(0, turnLeftMs / TURN_DURATION_MS) : 1;
  const activeHex = game ? UNO_COLOR_HEX[game.activeColor] : PALETTE.blue;
  const discardTilt = game ? ((game.discardPile.length % 5) - 2) * 3.5 : 0;

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <UnoFontLoader />
      <LinearGradient
        colors={[PALETTE.bg, PALETTE.table, PALETTE.bg]}
        locations={[0, 0.48, 1]}
        style={{
          flex: 1,
          paddingTop: insets.top + 6,
          paddingBottom: insets.bottom + 8,
        }}
      >
        {screen === "home" ? (
          <UnoHomeScreen
            onPlay={() => setScreen("mode")}
            onOpenRules={() => setShowRules(true)}
            onOpenSettings={() => setShowSettings(true)}
            onExitLobby={() => router.back()}
          />
        ) : null}

        {screen === "mode" ? (
          <UnoModeScreen
            botCount={botCount}
            difficulty={difficulty}
            stubNotice={stubNotice}
            onSelectBotCount={setBotCount}
            onSelectDifficulty={setDifficulty}
            onSelectPassPlay={() => setStubNotice(true)}
            onStartMatch={startFreshMatch}
            onBack={() => setScreen("home")}
          />
        ) : null}

        {screen === "table" && game && human && topCard ? (
          <Animated.View style={[{ flex: 1, justifyContent: "space-between", paddingHorizontal: 14 }, tableShakeStyle]}>
            {/* Top Bar */}
            <View className="flex-row items-center justify-between pt-1">
              <Pressable
                onPress={() => {
                  setPendingWildCard(null);
                  setScreen("mode");
                }}
                className="rounded-full px-3 py-1.5 active:scale-[0.95]"
                style={{ backgroundColor: PALETTE.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}
              >
                <Text style={{ fontFamily: FONT_HEADING, fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                  ← Leave
                </Text>
              </Pressable>

              <View
                className="flex-row items-center gap-2 rounded-full px-3.5 py-1.5"
                style={{ backgroundColor: PALETTE.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" }}
              >
                <Text style={{ fontFamily: FONT_HEADING, fontSize: 12, fontWeight: "800", color: PALETTE.yellow }}>
                  Round {game.roundNumber}
                </Text>
                <Text style={{ fontFamily: FONT_BODY, fontSize: 11, color: "rgba(255,255,255,0.75)" }}>
                  First to {game.targetScore}
                </Text>
              </View>

              <View className="flex-row gap-1.5">
                <Pressable
                  onPress={() => setShowRules(true)}
                  className="h-8 w-8 items-center justify-center rounded-full active:scale-[0.92]"
                  style={{ backgroundColor: PALETTE.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" }}
                >
                  <Text style={{ fontFamily: FONT_HEADING, fontSize: 13, fontWeight: "800", color: "#FFFFFF" }}>?</Text>
                </Pressable>
                <Pressable
                  onPress={() => setShowSettings(true)}
                  className="h-8 w-8 items-center justify-center rounded-full active:scale-[0.92]"
                  style={{ backgroundColor: PALETTE.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" }}
                >
                  <Text style={{ fontFamily: FONT_HEADING, fontSize: 13, fontWeight: "800", color: "#FFFFFF" }}>⚙</Text>
                </Pressable>
              </View>
            </View>

            {/* Opponents Row / Seats */}
            <View className="flex-row flex-wrap items-start justify-center gap-2.5 pt-2">
              {game.players.slice(1).map((bot, offset) => {
                const seatIdx = offset + 1;
                return (
                  <OpponentPod
                    key={bot.id}
                    player={bot}
                    active={game.phase === "playing" && game.currentTurn === seatIdx}
                    timerFrac={game.currentTurn === seatIdx ? timerFrac : 0}
                    vulnerable={game.vulnerableLastCardIndex === seatIdx}
                    onCatch={() => setGame((prev) => (prev ? UnoRules.catchLastCard(prev, 0) : prev))}
                  />
                );
              })}
            </View>

            {/* Center Arena: Turn Arrow, Draw & Discard Piles, Active Color Pill */}
            <View className="items-center gap-2.5 my-1">
              <Animated.View style={arrowAnimStyle}>
                <DirectionArrow direction={game.direction} />
              </Animated.View>

              <View className="flex-row items-center justify-center gap-6">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Draw card"
                  onPress={handleDrawTap}
                  disabled={!isMyTurn || Boolean(game.drawnPlayableCardId)}
                  className="items-center active:scale-[0.95]"
                  style={{ opacity: isMyTurn && !game.drawnPlayableCardId ? 1 : 0.72 }}
                >
                  <UnoCardBack width={76} height={110} />
                  <View
                    className="mt-1.5 rounded-full px-2.5 py-0.5"
                    style={{ backgroundColor: PALETTE.panel }}
                  >
                    <Text style={{ fontFamily: FONT_BODY, fontSize: 11, fontWeight: "800", color: "#FFFFFF" }}>
                      {isMyTurn && !game.drawnPlayableCardId ? `DRAW (${game.drawPile.length})` : `${game.drawPile.length} left`}
                    </Text>
                  </View>
                </Pressable>

                <Animated.View style={[discardStyle, { alignItems: "center" }]}>
                  <View style={{ transform: [{ rotate: `${discardTilt}deg` }] }}>
                    <UnoCardFace card={topCard} width={82} height={118} playable highlighted />
                  </View>
                  <View
                    className="mt-1.5 flex-row items-center gap-1.5 rounded-full px-3 py-0.5"
                    style={{ backgroundColor: PALETTE.panel, borderWidth: 1.5, borderColor: activeHex }}
                  >
                    <View style={{ width: 9, height: 9, borderRadius: 99, backgroundColor: activeHex }} />
                    <Text style={{ fontFamily: FONT_HEADING, fontSize: 11, fontWeight: "800", color: "#FFFFFF", textTransform: "uppercase" }}>
                      {game.activeColor}
                    </Text>
                  </View>
                </Animated.View>
              </View>

              <View style={{ minHeight: 28, justifyContent: "center" }}>
                {popText ? (
                  <View className="rounded-full px-3.5 py-1" style={{ backgroundColor: PALETTE.red }}>
                    <Text style={{ fontFamily: FONT_HEADING, fontSize: 13, fontWeight: "900", color: "#FFFFFF" }}>
                      {popText}
                    </Text>
                  </View>
                ) : game.lastEvent ? (
                  <Text
                    style={{ fontFamily: FONT_BODY, fontSize: 12, fontWeight: "700", color: "rgba(255,255,255,0.78)" }}
                    numberOfLines={1}
                  >
                    {game.lastEvent.text}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Bottom Player Controls & Fanned Hand */}
            <View className="pb-1">
              <View className="flex-row items-center justify-between px-1 mb-1">
                <View
                  className="flex-row items-center gap-2 rounded-full px-3 py-1.5"
                  style={{
                    backgroundColor: PALETTE.panel,
                    borderWidth: 2,
                    borderColor: isMyTurn ? PALETTE.yellow : "rgba(255,255,255,0.14)",
                  }}
                >
                  <Text className="text-[15px]">{human.avatar}</Text>
                  <View>
                    <Text style={{ fontFamily: FONT_HEADING, fontSize: 12, fontWeight: "800", color: "#FFFFFF" }}>
                      You • {human.hand.length} cards
                    </Text>
                    <Text style={{ fontFamily: FONT_BODY, fontSize: 10, color: PALETTE.yellow }}>
                      {human.score} / {game.targetScore} pts
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center gap-2">
                  {game.drawnPlayableCardId && isMyTurn ? (
                    <ChunkyButton
                      label="PASS"
                      color={PALETTE.blue}
                      bottomColor={PALETTE.blueDark}
                      small
                      onPress={() => setGame((prev) => (prev ? UnoRules.passAfterDraw(prev, 0) : prev))}
                    />
                  ) : null}

                  <Animated.View style={lastCardStyle}>
                    <ChunkyButton
                      label={human.calledLastCard ? "SAID IT ✓" : "LAST CARD"}
                      color={needsLastCardPulse ? PALETTE.red : human.calledLastCard ? PALETTE.green : "#2A3970"}
                      bottomColor={needsLastCardPulse ? PALETTE.redDark : human.calledLastCard ? PALETTE.greenDark : "#16204A"}
                      small
                      disabled={!human || human.hand.length > 2 || human.calledLastCard}
                      onPress={() => setGame((prev) => (prev ? UnoRules.callLastCard(prev, 0) : prev))}
                    />
                  </Animated.View>
                </View>
              </View>

              {isMyTurn && timerEnabled ? (
                <View className="mx-2 mb-1 h-[4px] overflow-hidden rounded-full bg-white/15">
                  <View
                    style={{
                      width: `${Math.max(4, Math.round(timerFrac * 100))}%`,
                      height: "100%",
                      backgroundColor: timerFrac < 0.3 ? PALETTE.red : PALETTE.yellow,
                    }}
                  />
                </View>
              ) : null}

              <UnoHand
                cards={human.hand}
                isMyTurn={isMyTurn}
                canPlayIds={playableIds}
                dealKey={dealKey}
                onPlayCard={handlePlayHumanCard}
              />
            </View>
          </Animated.View>
        ) : null}
      </LinearGradient>

      {/* 60fps Object-Pooled Canvas Effects + Caught Flash Overlay */}
      <UnoEffects command={effectCmd} />
      <Animated.View
        pointerEvents="none"
        style={[
          flashStyle,
          {
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: PALETTE.red,
          },
        ]}
      />

      <RadialColorPicker
        visible={Boolean(pendingWildCard || (game?.awaitingOpeningWild && game.currentTurn === 0))}
        onSelect={handlePickColor}
      />

      {game ? (
        <RoundEndModal
          state={game}
          onNextRound={handleNextRound}
          onPlayAgain={startFreshMatch}
          onHome={() => {
            setGame(null);
            setScreen("home");
          }}
        />
      ) : null}

      <UnoDialogs
        showRules={showRules}
        showSettings={showSettings}
        soundEnabled={soundEnabled}
        hapticsEnabled={hapticsEnabled}
        timerEnabled={timerEnabled}
        onToggleSound={() => setSoundEnabled((v) => !v)}
        onToggleHaptics={() => setHapticsEnabled((v) => !v)}
        onToggleTimer={() => setTimerEnabled((v) => !v)}
        onCloseRules={() => setShowRules(false)}
        onCloseSettings={() => setShowSettings(false)}
      />
    </View>
  );
}
