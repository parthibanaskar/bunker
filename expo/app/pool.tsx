import { Stack, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SportsFontLoader } from "@/components/bunker/SportsFontLoader";
import { recordArcadeMatch } from "@/lib/api.gen";
import type { PoolBotDifficulty } from "@/pool/bots/ai";
import { POOL_PALETTE } from "@/pool/config/theme";
import type { PoolMatchState } from "@/pool/game_logic/rules";
import { type AimGuideLevel, PoolHomeScreen, PoolModals, PoolModeScreen } from "@/pool/ui/PoolScreens";
import { PoolTableGame } from "@/pool/ui/PoolTableGame";

type ScreenMode = "home" | "mode" | "table";

export default function PoolScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [screen, setScreen] = useState<ScreenMode>("home");
  const [difficulty, setDifficulty] = useState<PoolBotDifficulty>("medium");
  const [aimGuide, setAimGuide] = useState<AimGuideLevel>("full");
  const [stubNotice, setStubNotice] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);

  const [showPause, setShowPause] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [matchNonce, setMatchNonce] = useState(1);
  const [matchState, setMatchState] = useState<PoolMatchState | null>(null);
  const recordedNonceRef = useRef(0);

  useEffect(() => {
    if (!matchState || matchState.phase !== "gameOver" || matchState.winner === null) return;
    if (recordedNonceRef.current === matchNonce) return;
    recordedNonceRef.current = matchNonce;
    const score = matchState.players[0].pocketedIds.length;
    void recordArcadeMatch({
      game: "pool",
      won: matchState.winner === 0,
      score,
    }).catch(() => {});
  }, [matchNonce, matchState]);

  const startMatch = () => {
    setShowPause(false);
    setMatchNonce((n) => n + 1);
    setScreen("table");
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
          stubNotice={stubNotice}
          onSelectDifficulty={setDifficulty}
          onSelectGuide={setAimGuide}
          onStubPassPlay={() => setStubNotice(true)}
          onStart={startMatch}
          onBack={() => setScreen("home")}
        />
      ) : null}

      {screen === "table" ? (
        <PoolTableGame
          difficulty={difficulty}
          aimGuide={aimGuide}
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
