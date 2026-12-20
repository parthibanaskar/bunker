import { useCallback, useEffect, useMemo, useState } from "react";

import { useToast } from "@/components/ui/Toast";
import {
  actTruthDareSync,
  type ActTruthDareSyncInput,
  getTruthDareSync,
  type GetTruthDareSyncOutput,
} from "@/lib/api.gen";
import { useBunker, useDoorbell } from "@/lib/bunker";

import {
  playModeTransitionAudio,
  playPartyTap,
  setModeAmbientLoop,
} from "../audio/modeAudio";
import {
  MODE_THEMES,
  type TruthDareIntensity,
  type TruthDareModeId,
} from "../config/theme";
import {
  drawNonRepeatingCard,
  loadDeckCards,
  type PromptCard,
  type PromptCardType,
  resolveCardPlaceholders,
  type ThemedPackId,
} from "../content/engine";
import { filterSafeCards, validateCardSafety } from "../safety/safetyFilter";
import {
  loadCustomCards,
  loadPartySettings,
  saveCustomCards,
  savePartySettings,
} from "../storage/partyStorage";
import {
  createPartyPlayer,
  createPartySession,
  DEFAULT_PARTY_SETTINGS,
  type PartyPlayer,
  type PartySessionState,
  type PartySettings,
} from "./gameState";
import { buildSyncedSession } from "./syncAdapter";

export type ScreenPhase = "home" | "setup" | "modes" | "table" | "card" | "results";

/** State controller orchestrating local Pass-and-Play & Bunker live two-phone sync. */
export function useTruthDareController() {
  const toast = useToast();
  const { home } = useBunker();

  const [phase, setPhase] = useState<ScreenPhase>("home");
  const [playStyle, setPlayStyle] = useState<"local" | "synced">("local");
  const [mode, setMode] = useState<TruthDareModeId>("normal");
  const [intensity, setIntensity] = useState<TruthDareIntensity>("medium");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [pendingGateMode, setPendingGateMode] = useState<TruthDareModeId | null>(null);
  const [transitionKey, setTransitionKey] = useState(0);

  const [settings, setSettings] = useState<PartySettings>(DEFAULT_PARTY_SETTINGS);
  const [localCustomCards, setLocalCustomCards] = useState<PromptCard[]>([]);
  const [syncView, setSyncView] = useState<GetTruthDareSyncOutput | null>(null);

  const [players, setPlayers] = useState<PartyPlayer[]>([
    createPartyPlayer(0, "Player 1"),
    createPartyPlayer(1, "Player 2"),
  ]);
  const [totalRounds, setTotalRounds] = useState<number | null>(8);
  const [localSession, setLocalSession] = useState<PartySessionState>(() =>
    createPartySession({
      mode: "normal",
      intensity: "medium",
      ageConfirmed: false,
      players: [createPartyPlayer(0, "Player 1"), createPartyPlayer(1, "Player 2")],
      totalRounds: 8,
    }),
  );

  const [packsOpen, setPacksOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const refreshSync = useCallback(async () => {
    if (!home?.bunker) return;
    try {
      const next = await getTruthDareSync();
      setSyncView(next);
    } catch {
      // Ignore transient network errors or before partner joins.
    }
  }, [home?.bunker]);

  useEffect(() => {
    void Promise.all([loadPartySettings(), loadCustomCards()]).then(([savedSettings, savedCustom]) => {
      setSettings(savedSettings);
      setLocalCustomCards(savedCustom);
    });
  }, []);

  useEffect(() => {
    void refreshSync();
  }, [refreshSync]);

  useDoorbell(["games_changed"], () => {
    void refreshSync();
  });

  const syncedMapped = useMemo(() => (syncView ? buildSyncedSession(syncView) : null), [syncView]);
  const isSynced = playStyle === "synced" && syncedMapped !== null;

  const activeMode: TruthDareModeId = isSynced ? syncedMapped.mode : mode;
  const activeIntensity: TruthDareIntensity = isSynced ? syncedMapped.intensity : intensity;
  const activeAgeConfirmed = isSynced ? syncedMapped.ageConfirmed || ageConfirmed : ageConfirmed;
  const activeCustomCards = syncView && syncedMapped ? syncedMapped.customCards : localCustomCards;
  const effectiveSettings: PartySettings = useMemo(
    () =>
      syncView && syncedMapped
        ? { ...settings, enabledPacks: syncedMapped.enabledPacks }
        : settings,
    [settings, syncView, syncedMapped],
  );
  const activeSession = isSynced ? syncedMapped.session : localSession;
  const effectivePhase: ScreenPhase = isSynced
    ? phase === "modes" || phase === "home"
      ? phase
      : syncedMapped.phase
    : phase;

  const deckCards = useMemo(() => loadDeckCards(activeCustomCards), [activeCustomCards]);
  const theme = MODE_THEMES[activeMode];

  useEffect(() => {
    setModeAmbientLoop(
      effectivePhase === "table" || effectivePhase === "card" ? activeMode : null,
      settings.musicEnabled,
      settings.masterVolume,
    );
    return () => setModeAmbientLoop(null, false, 0);
  }, [activeMode, effectivePhase, settings.masterVolume, settings.musicEnabled]);

  const sendSyncAction = useCallback(
    async (action: ActTruthDareSyncInput) => {
      try {
        const res = await actTruthDareSync(action);
        setSyncView(res);
        return res;
      } catch (e) {
        toast.show({ message: e instanceof Error ? e.message : "Sync failed — retrying" });
        return null;
      }
    },
    [toast],
  );

  const updateSettings = useCallback((patch: Partial<PartySettings>) => {
    setSettings((cur) => {
      const next = { ...cur, ...patch };
      void savePartySettings(next);
      return next;
    });
  }, []);

  const commitModeSwitch = useCallback(
    (nextMode: TruthDareModeId, confirmedAge = ageConfirmed) => {
      setMode(nextMode);
      setTransitionKey((k) => k + 1);
      playModeTransitionAudio(nextMode, settings.soundEnabled, settings.hapticsEnabled, settings.masterVolume);
      if (playStyle === "synced") {
        void sendSyncAction({
          type: "set_mode",
          mode: nextMode,
          intensity: activeIntensity,
          ageConfirmed: confirmedAge,
        });
      }
    },
    [activeIntensity, ageConfirmed, playStyle, sendSyncAction, settings.hapticsEnabled, settings.masterVolume, settings.soundEnabled],
  );

  const handleSelectMode = (candidate: TruthDareModeId) => {
    const spec = MODE_THEMES[candidate];
    if (spec.requiresAgeGate && !activeAgeConfirmed) {
      playPartyTap(settings.soundEnabled, settings.hapticsEnabled, settings.masterVolume);
      setPendingGateMode(candidate);
      return;
    }
    commitModeSwitch(candidate, activeAgeConfirmed);
  };

  const launchLocalSession = (overrideMode?: TruthDareModeId) => {
    const m = overrideMode ?? mode;
    setPlayStyle("local");
    setLocalSession(
      createPartySession({
        mode: m,
        intensity,
        ageConfirmed,
        players,
        totalRounds,
      }),
    );
    setPhase("table");
  };

  const buildDrawnCard = useCallback(
    (
      curSession: PartySessionState,
      playerIndex: number,
      choice: PromptCardType | "mystery",
      excludeCardId?: string,
    ) => {
      const resolvedType: PromptCardType =
        choice === "mystery" ? (Math.random() < 0.5 ? "truth" : "dare") : choice;
      const usedCardIds = excludeCardId
        ? [...curSession.usedCardIds, excludeCardId]
        : curSession.usedCardIds;
      const { card, poolExhaustedReset } = drawNonRepeatingCard(deckCards, {
        mode: curSession.mode,
        maxIntensity: curSession.intensity,
        playerCount: curSession.players.length,
        type: resolvedType,
        enabledPacks: effectiveSettings.enabledPacks,
        usedCardIds,
        allowProps: settings.allowProps,
      });

      if (!card) {
        toast.show({ message: "No matching cards enabled in active packs!" });
        return null;
      }
      if (poolExhaustedReset) {
        toast.show({ message: "All cards seen — deck freshly shuffled!" });
      }
      const playerNames = curSession.players.map((p) => p.name);
      const resolvedText = resolveCardPlaceholders(card.text, playerIndex, playerNames);
      return { card, resolvedType, resolvedText, poolExhaustedReset };
    },
    [deckCards, effectiveSettings.enabledPacks, settings.allowProps, toast],
  );

  const handleTogglePack = (packId: ThemedPackId) => {
    if (syncView && syncedMapped) {
      void sendSyncAction({ type: "toggle_pack", packId });
      return;
    }
    const exists = settings.enabledPacks.includes(packId);
    const nextPacks = exists
      ? settings.enabledPacks.filter((p) => p !== packId)
      : [...settings.enabledPacks, packId];
    if (nextPacks.length === 0) {
      toast.show({ message: "Keep at least one pack active!" });
      return;
    }
    updateSettings({ enabledPacks: nextPacks });
  };

  const handleAddCustomCard = (card: PromptCard) => {
    if (syncView && syncedMapped) {
      void sendSyncAction({ type: "add_custom_card", card }).then((res) => {
        if (res) toast.show({ message: "Synced custom card for both phones!" });
      });
      return;
    }
    const next = filterSafeCards([card, ...localCustomCards]);
    setLocalCustomCards(next);
    void saveCustomCards(next);
    toast.show({ message: "Saved safety-checked card to Custom Pack!" });
  };

  const handleDeleteCustomCard = (id: string) => {
    if (syncView && syncedMapped) {
      void sendSyncAction({ type: "delete_custom_card", id });
      return;
    }
    const next = localCustomCards.filter((c) => c.id !== id);
    setLocalCustomCards(next);
    void saveCustomCards(next);
  };

  const handleGenerateAiCards = async (
    targetMode: TruthDareModeId,
    targetIntensity: TruthDareIntensity,
  ): Promise<{ count: number; note: string }> => {
    if (settings.aiGeneratorEnabled && settings.aiApiEndpoint.trim()) {
      try {
        const res = await fetch(settings.aiApiEndpoint.trim(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: targetMode,
            intensity: targetIntensity,
            playerCount: activeSession.players.length,
          }),
        });
        if (res.ok) {
          const json: unknown = await res.json();
          if (typeof json === "object" && json !== null && "cards" in json && Array.isArray(json.cards)) {
            const incoming: PromptCard[] = [];
            for (const raw of json.cards) {
              if (typeof raw === "object" && raw !== null && "text" in raw && typeof raw.text === "string") {
                const check = validateCardSafety(raw.text);
                if (!check.safe) continue;
                incoming.push({
                  id: `ai-${Date.now()}-${incoming.length}`,
                  mode: targetMode,
                  type: "type" in raw && raw.type === "dare" ? "dare" : "truth",
                  intensity: targetIntensity,
                  text: raw.text.trim(),
                  tags: ["custom", "ai"],
                  requires_players: 2,
                  requires_props: false,
                });
              }
            }
            if (incoming.length > 0) {
              if (syncView && syncedMapped) {
                for (const c of incoming) await sendSyncAction({ type: "add_custom_card", card: c });
              } else {
                const merged = filterSafeCards([...incoming, ...localCustomCards]);
                setLocalCustomCards(merged);
                void saveCustomCards(merged);
              }
              return { count: incoming.length, note: `Added ${incoming.length} custom deck cards!` };
            }
          }
        }
      } catch {
        // Fall through cleanly.
      }
    }

    const offlineTemplates: readonly { type: PromptCardType; text: string }[] = [
      { type: "truth", text: "What unspoken secret compliment have you been meaning to tell {player}?" },
      { type: "dare", text: "Give {next_player} a dramatic 10-second award-show hype speech without laughing." },
      { type: "truth", text: "Which bold movie vibe matches tonight's energy best right now?" },
    ];
    const generated: PromptCard[] = offlineTemplates
      .filter((t) => validateCardSafety(t.text).safe)
      .map((t, idx) => ({
        id: `remix-${Date.now()}-${idx}`,
        mode: targetMode,
        type: t.type,
        intensity: targetIntensity,
        text: t.text,
        tags: ["custom"],
        requires_players: 2,
        requires_props: false,
      }));
    if (syncView && syncedMapped) {
      for (const c of generated) await sendSyncAction({ type: "add_custom_card", card: c });
    } else {
      const merged = filterSafeCards([...generated, ...localCustomCards]);
      setLocalCustomCards(merged);
      void saveCustomCards(merged);
    }
    return {
      count: generated.length,
      note: syncView
        ? `Synced ${generated.length} fresh cards for both phones!`
        : `Added ${generated.length} fresh cards into Custom Pack!`,
    };
  };

  return {
    home,
    phase,
    setPhase,
    playStyle,
    setPlayStyle,
    setIntensity,
    ageConfirmed,
    setAgeConfirmed,
    pendingGateMode,
    setPendingGateMode,
    transitionKey,
    settings,
    syncView,
    players,
    setPlayers,
    totalRounds,
    setTotalRounds,
    localSession,
    setLocalSession,
    packsOpen,
    setPacksOpen,
    settingsOpen,
    setSettingsOpen,
    refreshSync,
    syncedMapped,
    isSynced,
    activeMode,
    activeIntensity,
    activeAgeConfirmed,
    activeCustomCards,
    effectiveSettings,
    activeSession,
    effectivePhase,
    deckCards,
    theme,
    sendSyncAction,
    updateSettings,
    commitModeSwitch,
    handleSelectMode,
    launchLocalSession,
    buildDrawnCard,
    handleTogglePack,
    handleAddCustomCard,
    handleDeleteCustomCard,
    handleGenerateAiCards,
    partnerName: syncView?.partnerName ?? home?.bunker?.partner?.displayName ?? null,
  };
}
