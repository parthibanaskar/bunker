// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./api-client";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./api-client";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export type ActTruthDareSyncInput =
  | {
      type: "set_mode";
      mode: "normal" | "flirty" | "dark";
      intensity: "mild" | "medium" | "spicy";
      ageConfirmed?: boolean;
    }
  | {
      type: "toggle_pack";
      packId: string;
    }
  | {
      type: "add_custom_card";
      card: {
        id: string;
        mode: "normal" | "flirty" | "dark";
        type: "truth" | "dare";
        intensity: "mild" | "medium" | "spicy";
        text: string;
        tags: string[];
        requires_players: number;
        requires_props: boolean;
      };
    }
  | {
      type: "delete_custom_card";
      id: string;
    }
  | {
      type: "spin";
      targetUserId?: string;
    }
  | {
      type: "draw_card";
      playerId: string;
      chosenType: "truth" | "dare" | "mystery";
      revealedType: "truth" | "dare";
      card: {
        id: string;
        mode: "normal" | "flirty" | "dark";
        type: "truth" | "dare";
        intensity: "mild" | "medium" | "spicy";
        text: string;
        tags: string[];
        requires_players: number;
        requires_props: boolean;
      };
      resolvedText: string;
      resetUsedPool?: boolean;
      replacePreviousCardId?: string;
    }
  | {
      type: "double_dare";
      twistText: string;
    }
  | {
      type: "lie_guess";
      guess: "truth" | "lie";
    }
  | {
      type: "lie_reveal";
      actualWasTruth: boolean;
    }
  | {
      type: "group_vote";
      targetUserId: string;
    }
  | {
      type: "finalize_group_vote";
    }
  | {
      type: "resolve_turn";
      outcome: "done" | "skip" | "not_comfortable";
      skipPenaltyPoints?: number;
      scoringEnabled?: boolean;
    }
  | {
      type: "set_recap";
      bestMomentText?: string;
      funniestPlayerId?: string | null;
    }
  | {
      type: "reset_game";
      totalRounds?: number | null;
    };
export interface ActTruthDareSyncOutput {
  gameId: string;
  myUserId: string;
  myName: string;
  partnerUserId: string | null;
  partnerName: string;
  updatedAt: string;
  state: {
    v: 1 | "__unknown__";
    hostUserId: string;
    partnerUserId: string | null;
    mode: "normal" | "flirty" | "dark" | "__unknown__";
    intensity: "mild" | "medium" | "spicy" | "__unknown__";
    ageConfirmed: boolean;
    enabledPacks: string[];
    customCards: {
      id: string;
      mode: "normal" | "flirty" | "dark" | "__unknown__";
      type: "truth" | "dare" | "__unknown__";
      intensity: "mild" | "medium" | "spicy" | "__unknown__";
      text: string;
      tags: string[];
      requires_players: number;
      requires_props: boolean;
    }[];
    phase: "table" | "card" | "results" | "__unknown__";
    round: number;
    totalRounds: number | null;
    turnsInRound: number;
    spotlightUserId: string | null;
    recentPlayerIds: string[];
    spinSeq: number;
    usedCardIds: string[];
    turn: {
      playerId: string;
      chosenType: "truth" | "dare" | "mystery" | "__unknown__";
      revealedType: "truth" | "dare" | "__unknown__";
      isMystery: boolean;
      card: {
        id: string;
        mode: "normal" | "flirty" | "dark" | "__unknown__";
        type: "truth" | "dare" | "__unknown__";
        intensity: "mild" | "medium" | "spicy" | "__unknown__";
        text: string;
        tags: string[];
        requires_players: number;
        requires_props: boolean;
      };
      resolvedText: string;
      doubleDareChallengerId: string | null;
      doubleDareTwist: string | null;
      lieDetectorStep: "idle" | "guessing" | "revealed" | "__unknown__";
      lieGuesses: {
        [k: string]: "truth" | "lie" | undefined;
      };
      groupVotes: {
        [k: string]: string | undefined;
      };
      groupVoteWinnerId: string | null;
    } | null;
    scores: {
      [k: string]: number | undefined;
    };
    streaks: {
      [k: string]: number | undefined;
    };
    truthsDone: {
      [k: string]: number | undefined;
    };
    daresDone: {
      [k: string]: number | undefined;
    };
    skips: {
      [k: string]: number | undefined;
    };
    doubleDaresLeft: {
      [k: string]: number | undefined;
    };
    lieGuessesCorrect: {
      [k: string]: number | undefined;
    };
    crowdVotes: {
      [k: string]: number | undefined;
    };
    bestMomentText: string;
    funniestPlayerId: string | null;
    finished: boolean;
  };
}
export function actTruthDareSync(input: ActTruthDareSyncInput = {}): Promise<ActTruthDareSyncOutput> {
  return api.post<ActTruthDareSyncOutput>(`/api/public/truth-dare`, input).then((data) => _knownEnums(data, {"props":{"state":{"props":{"v":{"enum":[1]},"mode":{"enum":["normal","flirty","dark"]},"intensity":{"enum":["mild","medium","spicy"]},"customCards":{"items":{"props":{"mode":{"enum":["normal","flirty","dark"]},"type":{"enum":["truth","dare"]},"intensity":{"enum":["mild","medium","spicy"]}}}},"phase":{"enum":["table","card","results"]},"turn":{"anyOf":{"object":{"props":{"chosenType":{"enum":["truth","dare","mystery"]},"revealedType":{"enum":["truth","dare"]},"card":{"props":{"mode":{"enum":["normal","flirty","dark"]},"type":{"enum":["truth","dare"]},"intensity":{"enum":["mild","medium","spicy"]}}},"lieDetectorStep":{"enum":["idle","guessing","revealed"]}}}}}}}}}) as ActTruthDareSyncOutput);
}

export interface CreateBunkerInput {
  name: string;
}
export interface CreateBunkerOutput {
  id: string;
}
export function createBunker(input: CreateBunkerInput): Promise<CreateBunkerOutput> {
  return api.post<CreateBunkerOutput>(`/api/public/bunker`, input);
}

export interface CreateDiaryItemInput {
  kind: "journal" | "private" | "vibe" | "tile" | "capsule" | "wish" | "dailyAnswer";
  body?: string;
  mood?: string;
  energy?: number;
  note?: string;
  tileKind?: "quote" | "memory" | "date" | "song" | "swatch" | "photo";
  title?: string;
  accent?: string;
  emoji?: string;
  photoPath?: string;
  opensAt?: string;
  day?: string;
}
export interface CreateDiaryItemOutput {
  ok: boolean;
}
export function createDiaryItem(input: CreateDiaryItemInput): Promise<CreateDiaryItemOutput> {
  return api.post<CreateDiaryItemOutput>(`/api/public/diary`, input);
}

export interface CreateGameInput {
  kind: "seabattle";
}
export interface CreateGameOutput {
  id: string;
}
export function createGame(input: CreateGameInput): Promise<CreateGameOutput> {
  return api.post<CreateGameOutput>(`/api/public/games`, input);
}

export interface DeleteDiaryItemInput {
  kind: "journal" | "wish";
  id: string;
}
export interface DeleteDiaryItemOutput {
  ok: boolean;
}
export function deleteDiaryItem(input: DeleteDiaryItemInput): Promise<DeleteDiaryItemOutput> {
  return api.delete<DeleteDiaryItemOutput>(`/api/public/diary` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetArcadeStatsOutput {
  pool: {
    wins: number;
    losses: number;
    bestScore: number;
    matches: number;
  };
  carrom: {
    wins: number;
    losses: number;
    bestScore: number;
    matches: number;
  };
  uno: {
    wins: number;
    losses: number;
    bestScore: number;
    matches: number;
  };
}
export function getArcadeStats(): Promise<GetArcadeStatsOutput> {
  return api.get<GetArcadeStatsOutput>(`/api/public/arcade`);
}

export interface GetDiaryInput {
  tzMinutes?: number;
}
export interface GetDiaryOutput {
  bunkerCreatedAt: string;
  serverNow: string;
  myName: string;
  partnerName: string | null;
  myVibe: {
    mood: string;
    energy: number;
    note: string;
    updatedAt: string;
  } | null;
  partnerVibe: {
    mood: string;
    energy: number;
    note: string;
    updatedAt: string;
  } | null;
  tiles: {
    id: string;
    kind: "quote" | "memory" | "date" | "song" | "swatch" | "photo" | "__unknown__";
    title: string;
    text: string;
    accent: string;
    emoji: string;
    photoUrl: string | null;
    mine: boolean;
    createdAt: string;
  }[];
  journal: {
    id: string;
    body: string;
    mood: string;
    mine: boolean;
    createdAt: string;
  }[];
  privateDiary: {
    id: string;
    body: string;
    mood: string;
    mine: boolean;
    createdAt: string;
  }[];
  moodStats: {
    mood: string;
    count: number;
  }[];
  capsules: {
    id: string;
    mine: boolean;
    opensAt: string;
    createdAt: string;
    body: string | null;
  }[];
  wishes: {
    id: string;
    title: string;
    mine: boolean;
    doneAt: string | null;
    createdAt: string;
  }[];
  dailyQuestion: {
    day: string;
    prompt: string;
    myAnswer: string | null;
    partnerAnswer: string | null;
    history: {
      day: string;
      prompt: string;
      myAnswer: string;
      partnerAnswer: string | null;
    }[];
  };
  wrapped: {
    messagesMine: number;
    messagesTheirs: number;
    photos: number;
    knocksMine: number;
    knocksTheirs: number;
    heartsMine: number;
    heartsTheirs: number;
    busiestHour: number | null;
    daysChatted: number;
    longestStreak: number;
    gamesPlayed: number;
    winsMine: number;
    winsTheirs: number;
    journalEntries: number;
    capsules: number;
    wishesDone: number;
    questionsAnswered: number;
  } | null;
}
export function getDiary(input: GetDiaryInput = {}): Promise<GetDiaryOutput> {
  return api.get<GetDiaryOutput>(`/api/public/diary` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"tiles":{"items":{"props":{"kind":{"enum":["quote","memory","date","song","swatch","photo"]}}}}}}) as GetDiaryOutput);
}

export interface GetGameInput {
  id: string;
}
export interface GetGameOutput {
  id: string;
  kind: string;
  status: string;
  myTurn: boolean;
  won: boolean | null;
  me: {
    ready: boolean;
    ships: number[][];
    incoming: number[];
  };
  them: {
    ready: boolean;
    shots: {
      cell: number;
      hit: boolean;
    }[];
    sunk: number[][];
    remaining: number;
  };
  updatedAt: string;
}
export function getGame(input: GetGameInput): Promise<GetGameOutput> {
  return api.get<GetGameOutput>(`/api/public/game` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetHomeOutput {
  me: {
    id: string;
    displayName: string;
    color: string;
  };
  rooms: {
    id: string;
    name: string;
    inviteCode: string;
    createdAt: string;
    partnerName: string | null;
    partnerLastSeenAt: string | null;
  }[];
  bunker: {
    id: string;
    name: string;
    inviteCode: string;
    createdAt: string;
    /**
     * @maxItems 24
     */
    decor: {
      id: string;
      kind: string;
      x: number;
      y: number;
    }[];
    pinnedNote: string | null;
    lastKnockAt: string | null;
    partner: {
      id: string;
      displayName: string;
      color: string;
      lastSeenAt: string;
    } | null;
  } | null;
  serverNow: string;
}
export function getHome(): Promise<GetHomeOutput> {
  return api.get<GetHomeOutput>(`/api/public/home`);
}

export interface GetMusicOutput {
  trackId: string;
  isPlaying: boolean;
  positionMs: number;
  ambient: {
    [k: string]: number | undefined;
  };
  updatedAt: string;
  updatedByMe: boolean;
  serverNow: string;
}
export function getMusic(): Promise<GetMusicOutput> {
  return api.get<GetMusicOutput>(`/api/public/music`);
}

export interface GetTruthDareSyncOutput {
  gameId: string;
  myUserId: string;
  myName: string;
  partnerUserId: string | null;
  partnerName: string;
  updatedAt: string;
  state: {
    v: 1 | "__unknown__";
    hostUserId: string;
    partnerUserId: string | null;
    mode: "normal" | "flirty" | "dark" | "__unknown__";
    intensity: "mild" | "medium" | "spicy" | "__unknown__";
    ageConfirmed: boolean;
    enabledPacks: string[];
    customCards: {
      id: string;
      mode: "normal" | "flirty" | "dark" | "__unknown__";
      type: "truth" | "dare" | "__unknown__";
      intensity: "mild" | "medium" | "spicy" | "__unknown__";
      text: string;
      tags: string[];
      requires_players: number;
      requires_props: boolean;
    }[];
    phase: "table" | "card" | "results" | "__unknown__";
    round: number;
    totalRounds: number | null;
    turnsInRound: number;
    spotlightUserId: string | null;
    recentPlayerIds: string[];
    spinSeq: number;
    usedCardIds: string[];
    turn: {
      playerId: string;
      chosenType: "truth" | "dare" | "mystery" | "__unknown__";
      revealedType: "truth" | "dare" | "__unknown__";
      isMystery: boolean;
      card: {
        id: string;
        mode: "normal" | "flirty" | "dark" | "__unknown__";
        type: "truth" | "dare" | "__unknown__";
        intensity: "mild" | "medium" | "spicy" | "__unknown__";
        text: string;
        tags: string[];
        requires_players: number;
        requires_props: boolean;
      };
      resolvedText: string;
      doubleDareChallengerId: string | null;
      doubleDareTwist: string | null;
      lieDetectorStep: "idle" | "guessing" | "revealed" | "__unknown__";
      lieGuesses: {
        [k: string]: "truth" | "lie" | undefined;
      };
      groupVotes: {
        [k: string]: string | undefined;
      };
      groupVoteWinnerId: string | null;
    } | null;
    scores: {
      [k: string]: number | undefined;
    };
    streaks: {
      [k: string]: number | undefined;
    };
    truthsDone: {
      [k: string]: number | undefined;
    };
    daresDone: {
      [k: string]: number | undefined;
    };
    skips: {
      [k: string]: number | undefined;
    };
    doubleDaresLeft: {
      [k: string]: number | undefined;
    };
    lieGuessesCorrect: {
      [k: string]: number | undefined;
    };
    crowdVotes: {
      [k: string]: number | undefined;
    };
    bestMomentText: string;
    funniestPlayerId: string | null;
    finished: boolean;
  };
}
export function getTruthDareSync(): Promise<GetTruthDareSyncOutput> {
  return api.get<GetTruthDareSyncOutput>(`/api/public/truth-dare`).then((data) => _knownEnums(data, {"props":{"state":{"props":{"v":{"enum":[1]},"mode":{"enum":["normal","flirty","dark"]},"intensity":{"enum":["mild","medium","spicy"]},"customCards":{"items":{"props":{"mode":{"enum":["normal","flirty","dark"]},"type":{"enum":["truth","dare"]},"intensity":{"enum":["mild","medium","spicy"]}}}},"phase":{"enum":["table","card","results"]},"turn":{"anyOf":{"object":{"props":{"chosenType":{"enum":["truth","dare","mystery"]},"revealedType":{"enum":["truth","dare"]},"card":{"props":{"mode":{"enum":["normal","flirty","dark"]},"type":{"enum":["truth","dare"]},"intensity":{"enum":["mild","medium","spicy"]}}},"lieDetectorStep":{"enum":["idle","guessing","revealed"]}}}}}}}}}) as GetTruthDareSyncOutput);
}

export interface HeartbeatOutput {
  ok: boolean;
}
export function heartbeat(): Promise<HeartbeatOutput> {
  return api.post<HeartbeatOutput>(`/api/public/profile`);
}

export interface JoinBunkerInput {
  code: string;
}
export interface JoinBunkerOutput {
  id: string;
}
export function joinBunker(input: JoinBunkerInput): Promise<JoinBunkerOutput> {
  return api.post<JoinBunkerOutput>(`/api/public/join`, input);
}

export interface ListGamesOutput {
  games: {
    id: string;
    kind: string;
    status: string;
    myTurn: boolean;
    won: boolean | null;
    updatedAt: string;
  }[];
  wins: number;
  losses: number;
}
export function listGames(): Promise<ListGamesOutput> {
  return api.get<ListGamesOutput>(`/api/public/games`);
}

export interface ListMessagesInput {
  before?: string;
}
export interface ListMessagesOutput {
  messages: {
    id: string;
    kind: "text" | "photo" | "knock" | "__unknown__";
    body: string;
    photoUrl: string | null;
    mine: boolean;
    lovedByMe: boolean;
    lovedByThem: boolean;
    createdAt: string;
  }[];
  hasMore: boolean;
  partnerReadAt: string | null;
}
export function listMessages(input: ListMessagesInput = {}): Promise<ListMessagesOutput> {
  return api.get<ListMessagesOutput>(`/api/public/messages` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"messages":{"items":{"props":{"kind":{"enum":["text","photo","knock"]}}}}}}) as ListMessagesOutput);
}

export interface MarkReadOutput {
  ok: boolean;
}
export function markRead(): Promise<MarkReadOutput> {
  return api.post<MarkReadOutput>(`/api/public/read`);
}

export interface PlayGameInput {
  id: string;
  action: "shuffle" | "ready" | "fire";
  cell?: number;
}
export interface PlayGameOutput {
  id: string;
  kind: string;
  status: string;
  myTurn: boolean;
  won: boolean | null;
  me: {
    ready: boolean;
    ships: number[][];
    incoming: number[];
  };
  them: {
    ready: boolean;
    shots: {
      cell: number;
      hit: boolean;
    }[];
    sunk: number[][];
    remaining: number;
  };
  updatedAt: string;
}
export function playGame(input: PlayGameInput): Promise<PlayGameOutput> {
  return api.post<PlayGameOutput>(`/api/public/game`, input);
}

export interface RecordArcadeMatchInput {
  game: "pool" | "carrom" | "uno";
  won: boolean;
  score: number;
}
export interface RecordArcadeMatchOutput {
  pool: {
    wins: number;
    losses: number;
    bestScore: number;
    matches: number;
  };
  carrom: {
    wins: number;
    losses: number;
    bestScore: number;
    matches: number;
  };
  uno: {
    wins: number;
    losses: number;
    bestScore: number;
    matches: number;
  };
}
export function recordArcadeMatch(input: RecordArcadeMatchInput): Promise<RecordArcadeMatchOutput> {
  return api.post<RecordArcadeMatchOutput>(`/api/public/arcade`, input);
}

export interface SearchSongsInput {
  q: string;
  source?: "spotify" | "youtube";
}
export interface SearchSongsOutput {
  results: {
    provider: "youtube" | "spotify" | "__unknown__";
    id: string;
    title: string;
    artist: string;
    duration: string;
    thumbnail: string;
  }[];
}
export function searchSongs(input: SearchSongsInput): Promise<SearchSongsOutput> {
  return api.get<SearchSongsOutput>(`/api/public/music-search` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"results":{"items":{"props":{"provider":{"enum":["youtube","spotify"]}}}}}}) as SearchSongsOutput);
}

export interface SendMessageInput {
  body?: string;
  kind?: "text" | "knock";
  photoPath?: string;
}
export interface SendMessageOutput {
  id: string;
  kind: "text" | "photo" | "knock" | "__unknown__";
  body: string;
  photoUrl: string | null;
  mine: boolean;
  lovedByMe: boolean;
  lovedByThem: boolean;
  createdAt: string;
}
export function sendMessage(input: SendMessageInput = {}): Promise<SendMessageOutput> {
  return api.post<SendMessageOutput>(`/api/public/messages`, input).then((data) => _knownEnums(data, {"props":{"kind":{"enum":["text","photo","knock"]}}}) as SendMessageOutput);
}

export interface SendTypingOutput {
  ok: boolean;
}
export function sendTyping(): Promise<SendTypingOutput> {
  return api.post<SendTypingOutput>(`/api/public/typing`);
}

export interface SetMusicInput {
  trackId?: string;
  isPlaying?: boolean;
  positionMs?: number;
  ambient?: {
    [k: string]: number | undefined;
  };
}
export interface SetMusicOutput {
  trackId: string;
  isPlaying: boolean;
  positionMs: number;
  ambient: {
    [k: string]: number | undefined;
  };
  updatedAt: string;
  updatedByMe: boolean;
  serverNow: string;
}
export function setMusic(input: SetMusicInput = {}): Promise<SetMusicOutput> {
  return api.put<SetMusicOutput>(`/api/public/music`, input);
}

export interface StartPhotoInput {
  contentType: "image/jpeg" | "image/png" | "image/webp" | "image/heic";
}
export interface StartPhotoOutput {
  path: string;
  token: string;
}
export function startPhoto(input: StartPhotoInput): Promise<StartPhotoOutput> {
  return api.post<StartPhotoOutput>(`/api/public/photo`, input);
}

export interface ToggleHeartInput {
  messageId: string;
}
export interface ToggleHeartOutput {
  loved: boolean;
}
export function toggleHeart(input: ToggleHeartInput): Promise<ToggleHeartOutput> {
  return api.post<ToggleHeartOutput>(`/api/public/heart`, input);
}

export interface ToggleWishInput {
  id: string;
  done: boolean;
}
export interface ToggleWishOutput {
  ok: boolean;
}
export function toggleWish(input: ToggleWishInput): Promise<ToggleWishOutput> {
  return api.patch<ToggleWishOutput>(`/api/public/diary`, input);
}

export interface UpdateBunkerInput {
  name?: string;
  /**
   * @maxItems 24
   */
  decor?: {
    id: string;
    kind: string;
    x: number;
    y: number;
  }[];
  pinnedNote?: string | null;
}
export interface UpdateBunkerOutput {
  ok: boolean;
}
export function updateBunker(input: UpdateBunkerInput = {}): Promise<UpdateBunkerOutput> {
  return api.patch<UpdateBunkerOutput>(`/api/public/bunker`, input);
}

export interface UpdateProfileInput {
  displayName?: string;
  color?: string;
}
export interface UpdateProfileOutput {
  id: string;
  displayName: string;
  color: string;
}
export function updateProfile(input: UpdateProfileInput = {}): Promise<UpdateProfileOutput> {
  return api.patch<UpdateProfileOutput>(`/api/public/profile`, input);
}
