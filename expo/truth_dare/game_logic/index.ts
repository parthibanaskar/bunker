import type { TruthDareIntensity, TruthDareModeId } from "../config/theme";

export {
  type ActiveTurnState,
  applyDoubleDareTwist,
  computePartyAwards,
  createPartyPlayer,
  createPartySession,
  DEFAULT_PARTY_SETTINGS,
  finalizeGroupVotes,
  type PartyAwardsSummary,
  type PartyPlayer,
  type PartySessionState,
  type PartySettings,
  pickNextPlayerIndex,
  PLAYER_AVATARS,
  PLAYER_COLORS,
  resolveLieDetector,
  resolveTurnOutcome,
} from "./gameState";

export interface ModeSelectionState {
  mode: TruthDareModeId;
  intensity: TruthDareIntensity;
  ageConfirmed: boolean;
}

export const DEFAULT_MODE_SELECTION: ModeSelectionState = {
  mode: "normal",
  intensity: "mild",
  ageConfirmed: false,
};
