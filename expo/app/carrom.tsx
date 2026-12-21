import { Stack, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { CarromBotDifficulty } from "@/carrom/bots/ai";
import { CARROM_PALETTE } from "@/carrom/config/theme";
import type { CarromMatchState, CarromMode } from "@/carrom/game_logic/rules";
import { CarromBoardGame, type CarromRemoteFlick } from "@/carrom/ui/CarromBoardGame";
import {
  type CarromGuideLevel,
  CarromHomeScreen,
  CarromModals,
  CarromModeScreen,
} from "@/carrom/ui/CarromScreens";
import type { SimCarromPiece } from "@/carrom/physics/engine";
import { SportsFontLoader } from "@/components/bunker/SportsFontLoader";
import { recordArcadeMatch } from "@/lib/api.gen";
import { useArcadeSync } from "@/lib/arcade-sync";
import { useBunker } from "@/lib/bunker";

type ScreenMode = "home" | "mode" | "table";

function isCarromMatchState(v: unknown): v is CarromMatchState {
  return typeof v === "object" && v !== null && "players" in v && "currentTurn" in v;
}

function isSimCarromArray(v: unknown): v is SimCarromPiece[] {
  return Array.isArray(v);
}

export default function CarromScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, home } = useBunker();
  const userId = session?.user.id ?? null;
  const partnerName = home?.bunker?.partner?.displayName ?? null;

  const [screen, setScreen] = useState<ScreenMode>("home");
  const [mode, setMode] = useState<CarromMode>("singles");
  const [difficulty, setDifficulty] = useState<CarromBotDifficulty>("medium");
  const [aimGuide, setAimGuide] = useState<CarromGuideLevel>("full");
  const [opponentMode, setOpponentMode] = useState<"bot" | "partner">("bot");
  const [mySeat, setMySeat] = useState(0);
  const [hostId, setHostId] = useState<string | null>(null);
  const [incomingFlick, setIncomingFlick] = useState<CarromRemoteFlick | null>(null);
  const flickSeqRef = useRef(0);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);

  const [showPause, setShowPause] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [matchNonce, setMatchNonce] = useState(1);
  const [boardTrigger, setBoardTrigger] = useState(0);
  const [matchState, setMatchState] = useState<CarromMatchState | null>(null);
  const recordedNonceRef = useRef(0);

  const sendCarromSync = useArcadeSync("carrom", Boolean(home?.bunker), (payload) => {
    const kind = payload["kind"];
    const incomingHost = typeof payload["hostId"] === "string" ? payload["hostId"] : null;
    if (kind === "start") {
      setOpponentMode("partner");
      setHostId(incomingHost);
      setMySeat(incomingHost && incomingHost === userId ? 0 : 1);
      setIncomingFlick(null);
      setShowPause(false);
      setBoardTrigger(0);
      setMatchNonce((n) => n + 1);
      setScreen("table");
      return;
    }
    if (kind === "flick") {
      const pieces = payload["pieces"];
      const match = payload["match"];
      const angle = payload["angle"];
      const power = payload["power"];
      if (!isSimCarromArray(pieces) || !isCarromMatchState(match) || typeof angle !== "number" || typeof power !== "number") {
        return;
      }
      setOpponentMode("partner");
      setHostId(incomingHost);
      setMySeat(incomingHost && incomingHost === userId ? 0 : 1);
      flickSeqRef.current += 1;
      setIncomingFlick({ seq: flickSeqRef.current, angle, power, pieces, match });
      setScreen("table");
    }
  });

  useEffect(() => {
    if (!matchState || (matchState.phase !== "boardEnd" && matchState.phase !== "matchEnd")) return;
    if (recordedNonceRef.current === matchNonce) return;
    recordedNonceRef.current = matchNonce;
    const myTeam = mySeat === 0 ? "white" : "black";
    void recordArcadeMatch({
      game: "carrom",
      won: matchState.boardWinnerTeam === myTeam,
      score: matchState.teamScores[myTeam],
    }).catch(() => {});
  }, [matchNonce, matchState, mySeat]);

  const startMatch = () => {
    setOpponentMode("bot");
    setMySeat(0);
    setHostId(null);
    setIncomingFlick(null);
    setShowPause(false);
    setBoardTrigger(0);
    setMatchNonce((n) => n + 1);
    setScreen("table");
  };

  const startPartnerMatch = () => {
    setOpponentMode("partner");
    setMySeat(0);
    setHostId(userId);
    setIncomingFlick(null);
    setMode("singles");
    setShowPause(false);
    setBoardTrigger(0);
    setMatchNonce((n) => n + 1);
    setScreen("table");
    sendCarromSync({ kind: "start", hostId: userId });
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: CARROM_PALETTE.background,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
      }}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <SportsFontLoader />

      {screen === "home" ? (
        <CarromHomeScreen
          onPlay={() => setScreen("mode")}
          onSettings={() => setShowSettings(true)}
          onRules={() => setShowRules(true)}
          onBack={() => router.back()}
        />
      ) : null}

      {screen === "mode" ? (
        <CarromModeScreen
          mode={mode}
          difficulty={difficulty}
          aimGuide={aimGuide}
          partnerLabel={partnerName}
          onSelectMode={setMode}
          onSelectDifficulty={setDifficulty}
          onSelectGuide={setAimGuide}
          onStartPartnerMatch={startPartnerMatch}
          onStart={startMatch}
          onBack={() => setScreen("home")}
        />
      ) : null}

      {screen === "table" ? (
        <CarromBoardGame
          mode={mode}
          difficulty={difficulty}
          aimGuide={aimGuide}
          p2IsBot={opponentMode === "bot"}
          mySeat={mySeat}
          incomingFlick={incomingFlick}
          onBroadcastFlick={(flick) => {
            if (opponentMode === "partner") {
              sendCarromSync({
                kind: "flick",
                hostId,
                angle: flick.angle,
                power: flick.power,
                pieces: flick.pieces,
                match: flick.match,
              });
            }
          }}
          soundEnabled={soundEnabled}
          musicEnabled={musicEnabled}
          hapticsEnabled={hapticsEnabled}
          paused={showPause || showSettings || showRules}
          matchNonce={matchNonce}
          boardTrigger={boardTrigger}
          onPause={() => setShowPause(true)}
          onMatchStateChange={setMatchState}
        />
      ) : null}

      <CarromModals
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
        onNextBoard={() => setBoardTrigger((n) => n + 1)}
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
