import { LinearGradient } from "expo-linear-gradient";
import { Stack, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ModeAtmosphere } from "@/truth_dare/animations/ModeAtmosphere";
import { playModeTransitionAudio, playPartyTap } from "@/truth_dare/audio/modeAudio";
import { TruthDareFontLoader } from "@/truth_dare/config/TruthDareFontLoader";
import {
  applyDoubleDareTwist,
  finalizeGroupVotes,
  resolveLieDetector,
  resolveTurnOutcome,
} from "@/truth_dare/game_logic/gameState";
import { useTruthDareController } from "@/truth_dare/game_logic/useTruthDareController";
import { AgeGateModal } from "@/truth_dare/ui/AgeGateModal";
import { CardRevealScreen } from "@/truth_dare/ui/CardRevealScreen";
import { GameTableScreen } from "@/truth_dare/ui/GameTableScreen";
import { HomeScreen } from "@/truth_dare/ui/HomeScreen";
import { ModeSelectScreen } from "@/truth_dare/ui/ModeSelectScreen";
import { PacksCustomModal } from "@/truth_dare/ui/PacksCustomModal";
import { PlayerSetupScreen } from "@/truth_dare/ui/PlayerSetupScreen";
import { ResultsScreen } from "@/truth_dare/ui/ResultsScreen";
import { SettingsModal } from "@/truth_dare/ui/SettingsModal";

export default function TruthDareScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useTruthDareController();

  return (
    <View style={{ flex: 1, backgroundColor: c.theme.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <TruthDareFontLoader />

      <LinearGradient
        colors={c.theme.gradient}
        locations={[0, 0.5, 1]}
        style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <ModeAtmosphere mode={c.activeMode} transitionKey={c.transitionKey} />

        {c.effectivePhase === "home" ? (
          <HomeScreen
            theme={c.theme}
            lang={c.settings.lang}
            totalDeckCount={c.deckCards.length}
            customCount={c.activeCustomCards.length}
            partnerLabel={c.home?.bunker ? (c.partnerName ?? "Your person") : null}
            onPlaySynced={
              c.home?.bunker
                ? () => {
                    playPartyTap(c.settings.soundEnabled, c.settings.hapticsEnabled, c.settings.masterVolume);
                    c.setPlayStyle("synced");
                    void c.refreshSync();
                    c.setPhase("modes");
                  }
                : undefined
            }
            onPlay={() => {
              playPartyTap(c.settings.soundEnabled, c.settings.hapticsEnabled, c.settings.masterVolume);
              c.setPlayStyle("local");
              c.setPhase("setup");
            }}
            onOpenPacks={() => c.setPacksOpen(true)}
            onOpenSettings={() => c.setSettingsOpen(true)}
            onBackToGames={() => router.back()}
          />
        ) : null}

        {c.effectivePhase === "setup" ? (
          <PlayerSetupScreen
            theme={c.theme}
            lang={c.settings.lang}
            players={c.players}
            totalRounds={c.totalRounds}
            onChangePlayers={c.setPlayers}
            onChangeRounds={c.setTotalRounds}
            onContinueToModes={() => {
              playPartyTap(c.settings.soundEnabled, c.settings.hapticsEnabled, c.settings.masterVolume);
              c.setPhase("modes");
            }}
            onBack={() => c.setPhase("home")}
          />
        ) : null}

        {c.effectivePhase === "modes" ? (
          <ModeSelectScreen
            mode={c.activeMode}
            intensity={c.activeIntensity}
            ageConfirmed={c.activeAgeConfirmed}
            soundEnabled={c.settings.soundEnabled}
            previewNote={false}
            onSelectMode={c.handleSelectMode}
            onSelectIntensity={(lvl) => {
              playPartyTap(c.settings.soundEnabled, c.settings.hapticsEnabled, c.settings.masterVolume);
              c.setIntensity(lvl);
              if (c.playStyle === "synced") {
                void c.sendSyncAction({
                  type: "set_mode",
                  mode: c.activeMode,
                  intensity: lvl,
                  ageConfirmed: c.activeAgeConfirmed,
                });
              }
            }}
            onToggleSound={() => c.updateSettings({ soundEnabled: !c.settings.soundEnabled })}
            onContinuePreview={() => {
              playModeTransitionAudio(
                c.activeMode,
                c.settings.soundEnabled,
                c.settings.hapticsEnabled,
                c.settings.masterVolume,
              );
              if (c.playStyle === "synced") {
                c.setPhase("table");
                void c.refreshSync();
              } else {
                c.launchLocalSession(c.activeMode);
              }
            }}
            onBack={() => c.setPhase(c.playStyle === "synced" ? "home" : "setup")}
          />
        ) : null}

        {c.effectivePhase === "table" ? (
          <GameTableScreen
            theme={c.theme}
            session={c.activeSession}
            settings={c.effectiveSettings}
            syncedSpinSeq={c.isSynced ? c.syncView?.state.spinSeq : undefined}
            syncedSpotlightIndex={c.isSynced && c.syncedMapped ? c.syncedMapped.spotlightIndex : undefined}
            syncedLabel={c.isSynced ? "LIVE SYNCED" : null}
            onSyncedSpin={c.isSynced ? () => void c.sendSyncAction({ type: "spin" }) : undefined}
            onPickCardType={(playerIndex, choice) => {
              const drawn = c.buildDrawnCard(c.activeSession, playerIndex, choice);
              if (!drawn) return;
              if (c.isSynced) {
                const targetPlayerId = c.activeSession.players[playerIndex]?.id ?? c.activeSession.players[0]?.id;
                if (!targetPlayerId) return;
                void c.sendSyncAction({
                  type: "draw_card",
                  playerId: targetPlayerId,
                  chosenType: choice,
                  revealedType: drawn.resolvedType,
                  card: drawn.card,
                  resolvedText: drawn.resolvedText,
                  resetUsedPool: drawn.poolExhaustedReset,
                });
                return;
              }
              c.setLocalSession((cur) => ({
                ...cur,
                usedCardIds: drawn.poolExhaustedReset ? [] : cur.usedCardIds,
                activeTurn: {
                  playerIndex,
                  chosenType: choice,
                  revealedType: drawn.resolvedType,
                  isMystery: choice === "mystery",
                  card: drawn.card,
                  resolvedText: drawn.resolvedText,
                  doubleDareChallengerName: null,
                  doubleDareTwist: null,
                  lieDetectorStep: "idle",
                  lieGuesses: {},
                  groupVotes: {},
                  groupVoteWinnerId: null,
                },
              }));
              c.setPhase("card");
            }}
            onChangeMode={() => c.setPhase("modes")}
            onOpenPacks={() => c.setPacksOpen(true)}
            onOpenSettings={() => c.setSettingsOpen(true)}
            onFinishGame={() => {
              if (c.isSynced) void c.sendSyncAction({ type: "set_recap" });
              else c.setPhase("results");
            }}
          />
        ) : null}

        {c.effectivePhase === "card" ? (
          <CardRevealScreen
            theme={c.theme}
            session={c.activeSession}
            settings={c.effectiveSettings}
            onBackToTable={() => {
              if (c.isSynced) {
                void c.sendSyncAction({ type: "resolve_turn", outcome: "not_comfortable" });
              } else {
                c.setPhase("table");
              }
            }}
            onDone={() => {
              if (c.isSynced) {
                void c.sendSyncAction({
                  type: "resolve_turn",
                  outcome: "done",
                  skipPenaltyPoints: c.settings.skipPenaltyPoints,
                  scoringEnabled: c.settings.scoringEnabled,
                });
                return;
              }
              const next = resolveTurnOutcome(c.localSession, "done", c.settings);
              c.setLocalSession(next);
              c.setPhase(next.finished ? "results" : "table");
            }}
            onSkip={() => {
              if (c.isSynced) {
                void c.sendSyncAction({
                  type: "resolve_turn",
                  outcome: "skip",
                  skipPenaltyPoints: c.settings.skipPenaltyPoints,
                  scoringEnabled: c.settings.scoringEnabled,
                });
                return;
              }
              const next = resolveTurnOutcome(c.localSession, "skip", c.settings);
              c.setLocalSession(next);
              c.setPhase(next.finished ? "results" : "table");
            }}
            onNotComfortable={() => {
              if (c.isSynced && c.activeSession.activeTurn) {
                const pidx = c.activeSession.activeTurn.playerIndex;
                const choice = c.activeSession.activeTurn.chosenType ?? "truth";
                const prevId = c.activeSession.activeTurn.card?.id;
                const redrawn = c.buildDrawnCard(c.activeSession, pidx, choice, prevId);
                const pid = c.activeSession.players[pidx]?.id;
                if (redrawn && pid) {
                  void c.sendSyncAction({
                    type: "draw_card",
                    playerId: pid,
                    chosenType: choice,
                    revealedType: redrawn.resolvedType,
                    card: redrawn.card,
                    resolvedText: redrawn.resolvedText,
                    resetUsedPool: redrawn.poolExhaustedReset,
                    replacePreviousCardId: prevId,
                  });
                }
                return;
              }
              const cleared = resolveTurnOutcome(c.localSession, "not_comfortable", c.settings);
              const turn = cleared.activeTurn;
              if (!turn) {
                c.setLocalSession(cleared);
                c.setPhase("table");
                return;
              }
              const redrawn = c.buildDrawnCard(cleared, turn.playerIndex, turn.chosenType ?? "truth");
              if (redrawn) {
                c.setLocalSession({
                  ...cleared,
                  usedCardIds: redrawn.poolExhaustedReset ? [] : cleared.usedCardIds,
                  activeTurn: { ...turn, card: redrawn.card, revealedType: redrawn.resolvedType, resolvedText: redrawn.resolvedText },
                });
              }
            }}
            onDoubleDareTwist={(challengerIdx, twist) => {
              if (c.isSynced) void c.sendSyncAction({ type: "double_dare", twistText: twist });
              else c.setLocalSession((cur) => applyDoubleDareTwist(cur, challengerIdx, twist));
            }}
            onSetLieGuess={(voterId, guess) => {
              if (c.isSynced) {
                void c.sendSyncAction({ type: "lie_guess", guess });
                return;
              }
              c.setLocalSession((cur) => {
                if (!cur.activeTurn) return cur;
                return {
                  ...cur,
                  activeTurn: {
                    ...cur.activeTurn,
                    lieDetectorStep: "guessing",
                    lieGuesses: { ...cur.activeTurn.lieGuesses, [voterId]: guess },
                  },
                };
              });
            }}
            onRevealLieDetector={(actualWasTruth) => {
              if (c.isSynced) void c.sendSyncAction({ type: "lie_reveal", actualWasTruth });
              else c.setLocalSession((cur) => resolveLieDetector(cur, actualWasTruth));
            }}
            onGroupVote={(targetId) => {
              if (c.isSynced) {
                void c.sendSyncAction({ type: "group_vote", targetUserId: targetId });
                return;
              }
              c.setLocalSession((cur) => {
                if (!cur.activeTurn) return cur;
                const count = Object.keys(cur.activeTurn.groupVotes).length;
                return {
                  ...cur,
                  activeTurn: {
                    ...cur.activeTurn,
                    groupVotes: { ...cur.activeTurn.groupVotes, [`vote-${count + 1}`]: targetId },
                  },
                };
              });
            }}
            onFinalizeGroupVote={() => {
              if (c.isSynced) void c.sendSyncAction({ type: "finalize_group_vote" });
              else c.setLocalSession((cur) => finalizeGroupVotes(cur));
            }}
          />
        ) : null}

        {c.effectivePhase === "results" ? (
          <ResultsScreen
            theme={c.theme}
            session={c.activeSession}
            settings={c.effectiveSettings}
            onSetHighlightMoment={(text) => {
              if (c.isSynced) void c.sendSyncAction({ type: "set_recap", bestMomentText: text });
              else c.setLocalSession((cur) => ({ ...cur, bestMomentText: text }));
            }}
            onSetFunniestPlayer={(playerId) => {
              if (c.isSynced) void c.sendSyncAction({ type: "set_recap", funniestPlayerId: playerId });
              else c.setLocalSession((cur) => ({ ...cur, customFunniestPlayerId: playerId }));
            }}
            onPlayAgain={() => {
              if (c.isSynced) void c.sendSyncAction({ type: "reset_game", totalRounds: c.totalRounds });
              else c.launchLocalSession(c.activeMode);
            }}
            onChangeMode={() => c.setPhase("modes")}
            onHome={() => c.setPhase("home")}
          />
        ) : null}
      </LinearGradient>

      <AgeGateModal
        targetMode={c.pendingGateMode}
        onConfirm={() => {
          const target = c.pendingGateMode;
          c.setPendingGateMode(null);
          c.setAgeConfirmed(true);
          if (target) c.commitModeSwitch(target, true);
        }}
        onCancel={() => {
          playPartyTap(c.settings.soundEnabled, c.settings.hapticsEnabled, c.settings.masterVolume);
          c.setPendingGateMode(null);
        }}
      />

      <PacksCustomModal
        visible={c.packsOpen}
        theme={c.theme}
        settings={c.effectiveSettings}
        customCards={c.activeCustomCards}
        syncBadge={c.syncView && c.syncedMapped ? `Synced live with ${c.partnerName ?? "partner"}` : null}
        onTogglePack={c.handleTogglePack}
        onAddCustomCard={c.handleAddCustomCard}
        onDeleteCustomCard={c.handleDeleteCustomCard}
        onGenerateAiCards={c.handleGenerateAiCards}
        onClose={() => c.setPacksOpen(false)}
      />

      <SettingsModal
        visible={c.settingsOpen}
        theme={c.theme}
        settings={c.effectiveSettings}
        onUpdate={c.updateSettings}
        onClose={() => c.setSettingsOpen(false)}
      />
    </View>
  );
}
