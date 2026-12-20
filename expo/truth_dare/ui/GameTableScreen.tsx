import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { Easing, useSharedValue, withSequence, withTiming } from "react-native-reanimated";

import { Text } from "@/components/ui/Text";

import { PARTY_I18N } from "../config/i18n";
import { type ModeThemeSpec, TD_FONTS } from "../config/theme";
import { type PromptCardType } from "../content/engine";
import {
  type PartySessionState,
  type PartySettings,
  pickNextPlayerIndex,
} from "../game_logic/gameState";
import { playPartyTap, playSpinTick } from "../audio/modeAudio";
import { BottleSpinner } from "./BottleSpinner";
import { ChunkyPartyButton } from "./ChunkyPartyButton";

/** Game Table screen: radial player circle, physics-eased bottle spin & Truth/Dare/Mystery draw. */
export function GameTableScreen({
  theme,
  session,
  settings,
  syncedSpinSeq,
  syncedSpotlightIndex,
  syncedLabel,
  onSyncedSpin,
  onPickCardType,
  onChangeMode,
  onOpenPacks,
  onOpenSettings,
  onFinishGame,
}: {
  theme: ModeThemeSpec;
  session: PartySessionState;
  settings: PartySettings;
  syncedSpinSeq?: number;
  syncedSpotlightIndex?: number | null;
  syncedLabel?: string | null;
  onSyncedSpin?: () => void;
  onPickCardType: (playerIndex: number, choice: PromptCardType | "mystery") => void;
  onChangeMode: () => void;
  onOpenPacks: () => void;
  onOpenSettings: () => void;
  onFinishGame: () => void;
}) {
  const strings = PARTY_I18N[settings.lang];
  const win = useWindowDimensions();
  const tableSize = Math.max(258, Math.min(win.width - 36, 336));

  const [selectedIdx, setSelectedIdx] = useState<number | null>(
    session.activeTurn ? session.activeTurn.playerIndex : (syncedSpotlightIndex ?? null),
  );
  const [spinning, setSpinning] = useState(false);

  const bottleDeg = useSharedValue(0);
  const totalRotationRef = useRef(0);
  const lastSeqRef = useRef(syncedSpinSeq ?? 0);
  const spinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) clearTimeout(spinTimerRef.current);
      for (const t of tickTimersRef.current) clearTimeout(t);
    };
  }, []);

  const animateBottleToIndex = (chosenIdx: number) => {
    setSpinning(true);
    setSelectedIdx(null);

    const slotStep = 360 / Math.max(1, session.players.length);
    const targetSlotAngle = (chosenIdx * slotStep) % 360;
    const currentMod = ((totalRotationRef.current % 360) + 360) % 360;
    const deltaAngle = (targetSlotAngle - currentMod + 360) % 360;
    const extraSpins = 4 * 360;
    const nextTotal = totalRotationRef.current + extraSpins + deltaAngle;
    totalRotationRef.current = nextTotal;

    const overshoot = nextTotal + 10;
    bottleDeg.value = withSequence(
      withTiming(overshoot, {
        duration: 1850,
        easing: Easing.out(Easing.cubic),
      }),
      withTiming(nextTotal, {
        duration: 280,
        easing: Easing.out(Easing.back(1.8)),
      }),
    );

    for (const old of tickTimersRef.current) clearTimeout(old);
    tickTimersRef.current = [];
    const tickMoments = [120, 260, 420, 610, 830, 1080, 1360, 1660];
    for (const ms of tickMoments) {
      const tid = setTimeout(() => {
        playSpinTick(settings.soundEnabled, settings.hapticsEnabled, settings.masterVolume);
      }, ms);
      tickTimersRef.current.push(tid);
    }

    if (spinTimerRef.current) clearTimeout(spinTimerRef.current);
    spinTimerRef.current = setTimeout(() => {
      setSpinning(false);
      setSelectedIdx(chosenIdx);
      playPartyTap(settings.soundEnabled, settings.hapticsEnabled, settings.masterVolume);
    }, 2140);
  };

  const animateRef = useRef(animateBottleToIndex);
  animateRef.current = animateBottleToIndex;

  // Trigger synchronized bottle spin when either partner spins in Bunker live mode.
  useEffect(() => {
    if (syncedSpinSeq !== undefined && syncedSpinSeq > lastSeqRef.current) {
      lastSeqRef.current = syncedSpinSeq;
      if (syncedSpotlightIndex !== undefined && syncedSpotlightIndex !== null) {
        animateRef.current(syncedSpotlightIndex);
      }
      return;
    }
    if (
      syncedSpotlightIndex !== undefined &&
      syncedSpotlightIndex !== null &&
      !spinning
    ) {
      setSelectedIdx(syncedSpotlightIndex);
    }
  }, [syncedSpinSeq, syncedSpotlightIndex, spinning]);

  const triggerSpin = () => {
    if (spinning || session.players.length === 0) return;
    if (onSyncedSpin) {
      onSyncedSpin();
      return;
    }
    const chosenIdx = pickNextPlayerIndex(
      session.players.length,
      session.recentPlayerHistory,
      session.players,
    );
    animateBottleToIndex(chosenIdx);
  };

  const activePlayer = selectedIdx !== null ? session.players[selectedIdx] ?? null : null;
  const roundLabel = session.totalRounds
    ? `ROUND ${session.currentRound}/${session.totalRounds}`
    : `ROUND ${session.currentRound} • ENDLESS`;

  return (
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 12,
      }}
    >
      {/* Top Bar */}
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="flex-row items-center gap-1.5">
          <Pressable
            onPress={onChangeMode}
            className="rounded-full px-3 py-1.5 active:scale-[0.95]"
            style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}
          >
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
              {theme.icon} {theme.title}
            </Text>
          </Pressable>
          <View
            className="rounded-full px-2.5 py-1.5"
            style={{ backgroundColor: `${theme.primary}22`, borderWidth: 1, borderColor: theme.panelBorder }}
          >
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: theme.primary }}>
              {syncedLabel ? `💞 ${syncedLabel} • ` : ""}{roundLabel}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-1.5">
          <Pressable
            onPress={onOpenPacks}
            className="rounded-full px-2.5 py-1.5"
            style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" }}
          >
            <Text className="text-[12px]">📦</Text>
          </Pressable>
          <Pressable
            onPress={onOpenSettings}
            className="rounded-full px-2.5 py-1.5"
            style={{ backgroundColor: theme.panel, borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" }}
          >
            <Text className="text-[12px]">⚙️</Text>
          </Pressable>
          <Pressable
            onPress={onFinishGame}
            className="rounded-full px-3 py-1.5 active:scale-[0.95]"
            style={{ backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" }}
          >
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 11, fontWeight: "700", color: "#FFFFFF" }}>
              End
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Center Radial Table + Bottle */}
      <View className="w-full max-w-[400px] self-center items-center gap-3">
        <BottleSpinner
          theme={theme}
          players={session.players}
          highlightedIndex={selectedIdx}
          tableSize={tableSize}
          bottleDeg={bottleDeg}
          spinning={spinning}
          onSpinPress={triggerSpin}
        />

        {/* Active Turn Banner */}
        <View
          className="w-full rounded-[20px] p-3.5 items-center"
          style={{
            backgroundColor: theme.panel,
            borderWidth: 1,
            borderColor: activePlayer ? theme.primary : "rgba(255,255,255,0.12)",
          }}
        >
          {spinning ? (
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 16, fontWeight: "700", color: theme.primary }}>
              Spinning the bottle...
            </Text>
          ) : activePlayer ? (
            <View className="w-full gap-2.5 items-center">
              <View className="flex-row items-center gap-2">
                <Text className="text-[22px]">{activePlayer.avatar}</Text>
                <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 20, fontWeight: "700", color: "#FFFFFF" }}>
                  {activePlayer.name}&apos;s Turn!
                </Text>
              </View>

              <View className="w-full flex-row gap-2.5">
                <View className="flex-1 min-w-0">
                  <ChunkyPartyButton
                    small
                    label={`💬 ${strings.chooseTruth}`}
                    color={theme.secondary}
                    bottomColor="#1E2B5C"
                    textColor="#FFFFFF"
                    onPress={() => onPickCardType(selectedIdx ?? 0, "truth")}
                  />
                </View>
                <View className="flex-1 min-w-0">
                  <ChunkyPartyButton
                    small
                    label={`⚡ ${strings.chooseDare}`}
                    color={theme.primary}
                    bottomColor={theme.primaryDark}
                    textColor={theme.id === "dark" ? "#FFFFFF" : "#14123A"}
                    glowColor={theme.glow}
                    onPress={() => onPickCardType(selectedIdx ?? 0, "dare")}
                  />
                </View>
              </View>

              <Pressable
                onPress={() => onPickCardType(selectedIdx ?? 0, "mystery")}
                className="w-full rounded-[14px] py-2.5 items-center active:scale-[0.97]"
                style={{
                  backgroundColor: "rgba(255,255,255,0.08)",
                  borderWidth: 1,
                  borderStyle: "dashed",
                  borderColor: theme.tertiary,
                }}
              >
                <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 13, fontWeight: "700", color: theme.tertiary }}>
                  🎴 {strings.mysteryCard} (Hidden until flip • +5 bonus!)
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="w-full gap-2 items-center">
              <Text style={{ fontFamily: TD_FONTS.body, fontSize: 13, color: theme.muted, textAlign: "center" }}>
                Tap the bottle or hit spin below to choose the next spotlight player.
              </Text>
              <View className="w-full">
                <ChunkyPartyButton
                  label={`🍾 ${strings.spinBottle}`}
                  color={theme.primary}
                  bottomColor={theme.primaryDark}
                  textColor={theme.id === "dark" ? "#FFFFFF" : "#14123A"}
                  glowColor={theme.glow}
                  onPress={triggerSpin}
                />
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Score Strip */}
      {settings.scoringEnabled ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 2 }}>
          {session.players.map((p, idx) => (
            <Pressable
              key={p.id}
              onPress={() => {
                if (!spinning) setSelectedIdx(idx);
              }}
              className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
              style={{
                backgroundColor: selectedIdx === idx ? `${theme.primary}30` : theme.panel,
                borderWidth: 1,
                borderColor: selectedIdx === idx ? theme.primary : "rgba(255,255,255,0.1)",
              }}
            >
              <Text className="text-[13px]">{p.avatar}</Text>
              <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                {p.name}
              </Text>
              <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 12, fontWeight: "700", color: theme.primary }}>
                {p.score}
              </Text>
              {p.streak >= 2 ? (
                <Text className="text-[11px]">🔥{p.streak}</Text>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </ScrollView>
  );
}
