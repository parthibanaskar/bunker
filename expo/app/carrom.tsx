import { Stack, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { CarromBotDifficulty } from "@/carrom/bots/ai";
import { CARROM_PALETTE } from "@/carrom/config/theme";
import type { CarromMatchState, CarromMode } from "@/carrom/game_logic/rules";
import { CarromBoardGame } from "@/carrom/ui/CarromBoardGame";
import {
  type CarromGuideLevel,
  CarromHomeScreen,
  CarromModals,
  CarromModeScreen,
} from "@/carrom/ui/CarromScreens";
import { SportsFontLoader } from "@/components/bunker/SportsFontLoader";
import { recordArcadeMatch } from "@/lib/api.gen";

type ScreenMode = "home" | "mode" | "table";

export default function CarromScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [screen, setScreen] = useState<ScreenMode>("home");
  const [mode, setMode] = useState<CarromMode>("singles");
  const [difficulty, setDifficulty] = useState<CarromBotDifficulty>("medium");
  const [aimGuide, setAimGuide] = useState<CarromGuideLevel>("full");
  const [stubNotice, setStubNotice] = useState(false);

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

  useEffect(() => {
    if (!matchState || (matchState.phase !== "boardEnd" && matchState.phase !== "matchEnd")) return;
    if (recordedNonceRef.current === matchNonce) return;
    recordedNonceRef.current = matchNonce;
    void recordArcadeMatch({
      game: "carrom",
      won: matchState.boardWinnerTeam === "white",
      score: matchState.teamScores.white,
    }).catch(() => {});
  }, [matchNonce, matchState]);

  const startMatch = () => {
    setShowPause(false);
    setBoardTrigger(0);
    setMatchNonce((n) => n + 1);
    setScreen("table");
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
          stubNotice={stubNotice}
          onSelectMode={setMode}
          onSelectDifficulty={setDifficulty}
          onSelectGuide={setAimGuide}
          onStubPassPlay={() => setStubNotice(true)}
          onStart={startMatch}
          onBack={() => setScreen("home")}
        />
      ) : null}

      {screen === "table" ? (
        <CarromBoardGame
          mode={mode}
          difficulty={difficulty}
          aimGuide={aimGuide}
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
