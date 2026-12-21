import { Stack, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SportsFontLoader } from "@/components/bunker/SportsFontLoader";
import { recordArcadeMatch } from "@/lib/api.gen";
import { useArcadeSync } from "@/lib/arcade-sync";
import { useBunker } from "@/lib/bunker";
import type { PoolBotDifficulty } from "@/pool/bots/ai";
import { POOL_PALETTE } from "@/pool/config/theme";
import type { PoolMatchState } from "@/pool/game_logic/rules";
import type { SimPoolBall } from "@/pool/physics/engine";
import { type AimGuideLevel, PoolHomeScreen, PoolModals, PoolModeScreen } from "@/pool/ui/PoolScreens";
import { type PoolRemoteShot, PoolTableGame } from "@/pool/ui/PoolTableGame";

type ScreenMode = "home" | "mode" | "table";

function isPoolMatchState(v: unknown): v is PoolMatchState {
  return typeof v === "object" && v !== null && "players" in v && "currentTurn" in v;
}

function isSimPoolBallArray(v: unknown): v is SimPoolBall[] {
  return Array.isArray(v);
}

export default function PoolScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, home } = useBunker();
  const userId = session?.user.id ?? null;
  const partnerName = home?.bunker?.partner?.displayName ?? null;

  const [screen, setScreen] = useState<ScreenMode>("home");
  const [difficulty, setDifficulty] = useState<PoolBotDifficulty>("medium");
  const [aimGuide, setAimGuide] = useState<AimGuideLevel>("full");
  const [opponentMode, setOpponentMode] = useState<"bot" | "partner">("bot");
  const [mySeat, setMySeat] = useState(0);
  const [hostId, setHostId] = useState<string | null>(null);
  const [incomingShot, setIncomingShot] = useState<PoolRemoteShot | null>(null);
  const shotSeqRef = useRef(0);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);

  const [showPause, setShowPause] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [matchNonce, setMatchNonce] = useState(1);
  const [matchState, setMatchState] = useState<PoolMatchState | null>(null);
  const recordedNonceRef = useRef(0);

  const sendPoolSync = useArcadeSync("pool", Boolean(home?.bunker), (payload) => {
    const kind = payload["kind"];
    const incomingHost = typeof payload["hostId"] === "string" ? payload["hostId"] : null;
    if (kind === "start") {
      setOpponentMode("partner");
      setHostId(incomingHost);
      setMySeat(incomingHost && incomingHost === userId ? 0 : 1);
      setIncomingShot(null);
      setShowPause(false);
      setMatchNonce((n) => n + 1);
      setScreen("table");
      return;
    }
    if (kind === "shot") {
      const balls = payload["balls"];
      const match = payload["match"];
      const angle = payload["angle"];
      const power = payload["power"];
      const spinX = payload["spinX"];
      const spinY = payload["spinY"];
      if (
        !isSimPoolBallArray(balls) ||
        !isPoolMatchState(match) ||
        typeof angle !== "number" ||
        typeof power !== "number" ||
        typeof spinX !== "number" ||
        typeof spinY !== "number"
      ) {
        return;
      }
      setOpponentMode("partner");
      setHostId(incomingHost);
      setMySeat(incomingHost && incomingHost === userId ? 0 : 1);
      shotSeqRef.current += 1;
      setIncomingShot({ seq: shotSeqRef.current, angle, power, spinX, spinY, balls, match });
      setScreen("table");
    }
  });

  useEffect(() => {
    if (!matchState || matchState.phase !== "gameOver" || matchState.winner === null) return;
    if (recordedNonceRef.current === matchNonce) return;
    recordedNonceRef.current = matchNonce;
    const score = matchState.players[mySeat]?.pocketedIds.length ?? 0;
    void recordArcadeMatch({
      game: "pool",
      won: matchState.winner === mySeat,
      score,
    }).catch(() => {});
  }, [matchNonce, matchState, mySeat]);

  const startMatch = () => {
    setOpponentMode("bot");
    setMySeat(0);
    setHostId(null);
    setIncomingShot(null);
    setShowPause(false);
    setMatchNonce((n) => n + 1);
    setScreen("table");
  };

  const startPartnerMatch = () => {
    setOpponentMode("partner");
    setMySeat(0);
    setHostId(userId);
    setIncomingShot(null);
    setShowPause(false);
    setMatchNonce((n) => n + 1);
    setScreen("table");
    sendPoolSync({ kind: "start", hostId: userId });
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: POOL_PALETTE.background,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
      }}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <SportsFontLoader />

      {screen === "home" ? (
        <PoolHomeScreen
          onPlay={() => setScreen("mode")}
          onSettings={() => setShowSettings(true)}
          onRules={() => setShowRules(true)}
          onBack={() => router.back()}
        />
      ) : null}

      {screen === "mode" ? (
        <PoolModeScreen
          difficulty={difficulty}
          aimGuide={aimGuide}
          partnerLabel={partnerName}
          onSelectDifficulty={setDifficulty}
          onSelectGuide={setAimGuide}
          onStartPartnerMatch={startPartnerMatch}
          onStart={startMatch}
          onBack={() => setScreen("home")}
        />
      ) : null}

      {screen === "table" ? (
        <PoolTableGame
          difficulty={difficulty}
          aimGuide={aimGuide}
          p2IsBot={opponentMode === "bot"}
          mySeat={mySeat}
          incomingShot={incomingShot}
          onBroadcastShot={(shot) => {
            if (opponentMode === "partner") {
              sendPoolSync({
                kind: "shot",
                hostId,
                angle: shot.angle,
                power: shot.power,
                spinX: shot.spinX,
                spinY: shot.spinY,
                balls: shot.balls,
                match: shot.match,
              });
            }
          }}
          soundEnabled={soundEnabled}
          musicEnabled={musicEnabled}
          hapticsEnabled={hapticsEnabled}
          paused={showPause || showSettings || showRules}
          matchNonce={matchNonce}
          onPause={() => setShowPause(true)}
          onMatchStateChange={setMatchState}
        />
      ) : null}

      <PoolModals
        showPause={showPause}
        showRules={showRules}
        showSettings={showSettings}
        soundEnabled={soundEnabled}
        musicEnabled={musicEnabled}
        hapticsEnabled={hapticsEnabled}
        match={screen === "table" ? matchState : null}
        onToggleSound={() => setSoundEnabled((v) => !v)}
        onToggleMusic={() => setMusicEnabled((v) => !v)}
        onToggleHaptics={() => setHapticsEnabled((v) => !v)}
        onResume={() => setShowPause(false)}
        onRestart={startMatch}
        onHome={() => {
          setShowPause(false);
          setMatchState(null);
          setScreen("home");
        }}
        onOpenSettingsFromPause={() => {
          setShowPause(false);
          setShowSettings(true);
        }}
        onCloseRules={() => setShowRules(false)}
        onCloseSettings={() => setShowSettings(false)}
      />
    </View>
  );
}
