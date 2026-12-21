import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import { Text } from "@/components/ui/Text";
import { type CarromParticle, CarromParticlePool } from "@/carrom/animations/carromFx";
import { playCarromSfx, setCarromAmbient } from "@/carrom/audio/carromAudio";
import { type CarromBotDifficulty, pickCarromBotShot } from "@/carrom/bots/ai";
import { type CarromPhysicsConfig, DEFAULT_CARROM_PHYSICS_CONFIG } from "@/carrom/config/physicsConfig";
import { CARROM_BOARD_SPEC, CARROM_FONTS, CARROM_PALETTE } from "@/carrom/config/theme";
import { type CarromPieceKind, createCarromPockets, createInitialCarromBoard } from "@/carrom/game_logic/board";
import {
  baselineSpotForSeat,
  type CarromMatchState,
  type CarromMode,
  createCarromMatchState,
  findOpenBaselineSpot,
  isStrikerPlacementValid,
  resolveCarromTurn,
} from "@/carrom/game_logic/rules";
import {
  anyCarromPieceMoving,
  type CarromSimEvent,
  computeCarromAimGuide,
  findCenterReturnSpot,
  flickCarromStriker,
  type SimCarromPiece,
  stepCarromSubstep,
  toSimCarromPieces,
} from "@/carrom/physics/engine";
import { tick } from "@/lib/haptics";

import { BaselineSlider, CarromFineAimBar, CarromTunerModal } from "./CarromControls";
import { type CarromGuideLevel } from "./CarromScreens";
import { CarromBoardCanvas, CarromHudBar } from "./CarromSvgParts";

interface RenderSnap {
  pieces: SimCarromPiece[];
  match: CarromMatchState;
  particles: { x: number; y: number; r: number; color: string; opacity: number }[];
  moving: boolean;
  camX: number;
  camY: number;
  foulFlash: number;
}

const TURN_CLOCK_S = 22;

function snapshotParticles(items: readonly CarromParticle[]): RenderSnap["particles"] {
  const out: RenderSnap["particles"] = [];
  for (const p of items) {
    if (!p.active) continue;
    out.push({
      x: p.x,
      y: p.y,
      r: p.r,
      color: p.color,
      opacity: Math.max(0, Math.min(1, p.life / (p.maxLife || 1))),
    });
  }
  return out;
}

export interface CarromRemoteFlick {
  seq: number;
  angle: number;
  power: number;
  pieces: SimCarromPiece[];
  match: CarromMatchState;
}

export function CarromBoardGame({
  mode,
  difficulty,
  aimGuide,
  p2IsBot = true,
  mySeat = 0,
  incomingFlick = null,
  onBroadcastFlick,
  soundEnabled,
  musicEnabled,
  hapticsEnabled,
  paused,
  matchNonce,
  boardTrigger,
  onPause,
  onMatchStateChange,
}: {
  mode: CarromMode;
  difficulty: CarromBotDifficulty;
  aimGuide: CarromGuideLevel;
  p2IsBot?: boolean;
  mySeat?: number;
  incomingFlick?: CarromRemoteFlick | null;
  onBroadcastFlick?: (flick: Omit<CarromRemoteFlick, "seq">) => void;
  soundEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  paused: boolean;
  matchNonce: number;
  boardTrigger: number;
  onPause: () => void;
  onMatchStateChange: (m: CarromMatchState) => void;
}) {
  const win = useWindowDimensions();
  const pockets = useMemo(() => createCarromPockets(), []);
  const fxRef = useRef(new CarromParticlePool(120));
  const simRef = useRef<SimCarromPiece[]>(toSimCarromPieces(createInitialCarromBoard()));
  const matchRef = useRef<CarromMatchState>(
    createCarromMatchState({ mode, p2IsBot, p3IsBot: p2IsBot, p4IsBot: p2IsBot }),
  );
  const pocketedTurnRef = useRef<CarromPieceKind[]>([]);
  const eventsRef = useRef<CarromSimEvent[]>([]);
  const accumRef = useRef(0);
  const camRef = useRef({ x: 0, y: 0 });
  const flashRef = useRef(0);
  const pullPowerRef = useRef(0);

  const [cfg, setCfg] = useState<CarromPhysicsConfig>(DEFAULT_CARROM_PHYSICS_CONFIG);
  const [showTuner, setShowTuner] = useState(false);
  const [baselineT, setBaselineT] = useState(0);
  const [aimAngle, setAimAngle] = useState(-Math.PI * 0.5);
  const [pullPower, setPullPower] = useState(0);
  const [popup, setPopup] = useState<string | null>(null);
  const [timerSec, setTimerSec] = useState(TURN_CLOCK_S);
  const [snap, setSnap] = useState<RenderSnap>(() => ({
    pieces: toSimCarromPieces(createInitialCarromBoard()),
    match: matchRef.current,
    particles: [],
    moving: false,
    camX: 0,
    camY: 0,
    foulFlash: 0,
  }));

  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const hapticsRef = useRef(hapticsEnabled);
  hapticsRef.current = hapticsEnabled;

  const commit = useCallback((movingFlag: boolean) => {
    setSnap({
      pieces: simRef.current.map((p) => ({ ...p })),
      match: {
        ...matchRef.current,
        teamScores: { ...matchRef.current.teamScores },
        pocketedCounts: { ...matchRef.current.pocketedCounts },
      },
      particles: snapshotParticles(fxRef.current.items),
      moving: movingFlag,
      camX: camRef.current.x,
      camY: camRef.current.y,
      foulFlash: flashRef.current,
    });
  }, []);

  // Full match reset (board 1).
  useEffect(() => {
    const freshMatch = createCarromMatchState({ mode, p2IsBot, p3IsBot: p2IsBot, p4IsBot: p2IsBot });
    const freshBoard = toSimCarromPieces(createInitialCarromBoard(), cfgRef.current);
    const spot = findOpenBaselineSpot(freshBoard, freshMatch.players[0]!.seatSide, 0);
    const striker = freshBoard.find((p) => p.kind === "striker");
    if (striker) {
      striker.x = spot.x;
      striker.y = spot.y;
    }
    simRef.current = freshBoard;
    matchRef.current = freshMatch;
    fxRef.current = new CarromParticlePool(120);
    pocketedTurnRef.current = [];
    accumRef.current = 0;
    setBaselineT(spot.t);
    setAimAngle(spot.defaultAngle);
    setPullPower(0);
    setTimerSec(TURN_CLOCK_S);
    onMatchStateChange(freshMatch);
    commit(false);
  }, [commit, matchNonce, mode, onMatchStateChange]);

  // Next board keeping accumulated match scores.
  useEffect(() => {
    if (boardTrigger <= 0) return;
    const prev = matchRef.current;
    const nextMatch = createCarromMatchState({
      mode,
      boardNumber: prev.boardNumber + 1,
      carryScores: prev.teamScores,
      targetScore: prev.targetMatchScore,
    });
    const freshBoard = toSimCarromPieces(createInitialCarromBoard(), cfgRef.current);
    simRef.current = freshBoard;
    matchRef.current = nextMatch;
    pocketedTurnRef.current = [];
    setBaselineT(0);
    setAimAngle(-Math.PI * 0.5);
    setTimerSec(TURN_CLOCK_S);
    onMatchStateChange(nextMatch);
    commit(false);
  }, [boardTrigger, commit, mode, onMatchStateChange]);

  useEffect(() => {
    setCarromAmbient(musicEnabled && !paused && snap.match.phase === "playing");
    return () => setCarromAmbient(false);
  }, [musicEnabled, paused, snap.match.phase]);

  useEffect(() => {
    if (!popup) return;
    const t = setTimeout(() => setPopup(null), 1300);
    return () => clearTimeout(t);
  }, [popup]);

  // Fixed 120 Hz simulation loop + particle pool.
  useEffect(() => {
    if (paused) return;
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const frameDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const pieces = simRef.current;
      const conf = cfgRef.current;
      const wasMoving = anyCarromPieceMoving(pieces);
      const hasDrop = pieces.some((p) => p.pocketed && p.dropScale > 0);

      if (wasMoving || hasDrop) {
        const dt = 1 / Math.max(60, conf.fixedHz);
        accumRef.current += frameDt;
        const evs = eventsRef.current;
        evs.length = 0;

        while (accumRef.current >= dt) {
          stepCarromSubstep(pieces, pockets, dt, conf, pocketedTurnRef.current, evs);
          accumRef.current -= dt;
        }

        for (const ev of evs) {
          if (ev.kind === "piece") {
            fxRef.current.emitSparks(ev.x, ev.y, ev.strength);
            playCarromSfx("discClick", ev.strength, soundRef.current, hapticsRef.current && ev.strength > 0.45);
          } else if (ev.kind === "wall") {
            fxRef.current.emitWallDust(ev.x, ev.y);
            playCarromSfx("wallThud", ev.strength, soundRef.current, false);
          } else if (ev.kind === "pocket") {
            if (ev.pieceKind === "queen") {
              fxRef.current.emitQueenShimmer(ev.x, ev.y);
              playCarromSfx("queenChime", 0.9, soundRef.current, hapticsRef.current);
            } else {
              playCarromSfx("pocketDrop", ev.strength, soundRef.current, hapticsRef.current);
            }
          }
        }

        const stillMoving = anyCarromPieceMoving(pieces);
        if (wasMoving && !stillMoving) {
          const outcome = resolveCarromTurn(matchRef.current, pieces, pocketedTurnRef.current);
          pocketedTurnRef.current = [];

          // Return fouled coins or uncovered Queen to center.
          for (const retKind of outcome.returnKinds) {
            const retPiece = pieces.find((p) => p.pocketed && p.kind === retKind);
            if (retPiece) {
              const spot = findCenterReturnSpot(pieces, retPiece.r);
              retPiece.pocketed = false;
              retPiece.dropScale = 1;
              retPiece.pocketId = null;
              retPiece.x = spot.x;
              retPiece.y = spot.y;
              retPiece.vx = 0;
              retPiece.vy = 0;
            }
          }

          matchRef.current = outcome.nextMatch;
          onMatchStateChange(outcome.nextMatch);
          setTimerSec(TURN_CLOCK_S);

          if (outcome.foul) {
            flashRef.current = 0.42;
            camRef.current = { x: 6, y: 0 };
            playCarromSfx("foul", 0.9, soundRef.current, hapticsRef.current);
          }
          if (outcome.popupText) {
            setPopup(outcome.popupText);
          }

          // Re-seat striker on next active seat's baseline cleanly if game still live.
          if (outcome.nextMatch.phase === "playing") {
            const nextSeat = outcome.nextMatch.players[outcome.nextMatch.currentTurn]!;
            const nextSpot = findOpenBaselineSpot(pieces, nextSeat.seatSide, 0);
            const striker = pieces.find((p) => p.kind === "striker");
            if (striker) {
              striker.pocketed = false;
              striker.dropScale = 1;
              striker.pocketId = null;
              striker.x = nextSpot.x;
              striker.y = nextSpot.y;
              striker.vx = 0;
              striker.vy = 0;
            }
            setBaselineT(nextSpot.t);
            setAimAngle(nextSpot.defaultAngle);
          } else {
            if (outcome.nextMatch.boardWinnerTeam === "white") {
              fxRef.current.emitWinConfetti(CARROM_BOARD_SPEC.size);
              playCarromSfx("win", 1, soundRef.current, hapticsRef.current);
            } else {
              playCarromSfx("lose", 0.9, soundRef.current, hapticsRef.current);
            }
          }
        }
      }

      camRef.current.x *= 0.82;
      camRef.current.y *= 0.82;
      flashRef.current = Math.max(0, flashRef.current - frameDt * 1.4);
      if (Math.abs(camRef.current.x) < 0.2) camRef.current.x = 0;
      if (Math.abs(camRef.current.y) < 0.2) camRef.current.y = 0;

      const fxActive = fxRef.current.step(frameDt);
      const stillAny = anyCarromPieceMoving(pieces);
      if (wasMoving || stillAny || fxActive || flashRef.current > 0 || Math.abs(camRef.current.x) > 0) {
        commit(stillAny);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [commit, onMatchStateChange, paused, pockets]);

  const executeFlick = useCallback(
    (angle: number, power01: number, isRemote = false) => {
      if (anyCarromPieceMoving(simRef.current) || matchRef.current.phase !== "playing") return;
      const striker = simRef.current.find((p) => p.kind === "striker");
      if (!striker || striker.pocketed) return;
      if (!isStrikerPlacementValid(simRef.current, striker.x, striker.y)) return;

      if (!isRemote && !p2IsBot && onBroadcastFlick) {
        onBroadcastFlick({
          angle,
          power: power01,
          pieces: simRef.current.map((p) => ({ ...p })),
          match: {
            ...matchRef.current,
            teamScores: { ...matchRef.current.teamScores },
            pocketedCounts: { ...matchRef.current.pocketedCounts },
          },
        });
      }

      pocketedTurnRef.current = [];
      const spd = flickCarromStriker(simRef.current, angle, power01, cfgRef.current);
      if (spd > 780) {
        camRef.current = { x: -Math.cos(angle) * 5, y: -Math.sin(angle) * 5 };
      }
      playCarromSfx("flick", power01, soundRef.current, hapticsRef.current);
      commit(true);
    },
    [commit, onBroadcastFlick, p2IsBot],
  );

  // Apply remote partner flick in 2P online mode.
  const lastRemoteSeqRef = useRef(0);
  useEffect(() => {
    if (!incomingFlick || incomingFlick.seq === lastRemoteSeqRef.current) return;
    lastRemoteSeqRef.current = incomingFlick.seq;
    simRef.current = incomingFlick.pieces.map((p) => ({ ...p }));
    matchRef.current = {
      ...incomingFlick.match,
      teamScores: { ...incomingFlick.match.teamScores },
      pocketedCounts: { ...incomingFlick.match.pocketedCounts },
    };
    setAimAngle(incomingFlick.angle);
    executeFlick(incomingFlick.angle, incomingFlick.power, true);
  }, [executeFlick, incomingFlick]);

  // Bot turn scheduler (1.2s visible placement + slingshot flick).
  useEffect(() => {
    if (paused || snap.moving || snap.match.phase !== "playing") return;
    const seat = snap.match.players[snap.match.currentTurn];
    if (!seat?.isBot) return;

    const id = setTimeout(() => {
      if (paused || snap.moving || matchRef.current.phase !== "playing") return;
      const currentSeat = matchRef.current.players[matchRef.current.currentTurn];
      if (!currentSeat?.isBot) return;

      const plan = pickCarromBotShot(matchRef.current, simRef.current, pockets, difficulty);
      const pos = findOpenBaselineSpot(simRef.current, currentSeat.seatSide, plan.baselineT);
      const striker = simRef.current.find((p) => p.kind === "striker");
      if (striker) {
        striker.x = pos.x;
        striker.y = pos.y;
      }
      setBaselineT(pos.t);
      setAimAngle(plan.angle);
      commit(false);

      setTimeout(() => {
        executeFlick(plan.angle, plan.power01);
      }, 450);
    }, 1050);

    return () => clearTimeout(id);
  }, [commit, difficulty, executeFlick, paused, pockets, snap.match.currentTurn, snap.match.phase, snap.match.players, snap.moving]);

  // Turn countdown timer for local player.
  useEffect(() => {
    const activeSeat = snap.match.players[snap.match.currentTurn];
    if (paused || snap.moving || snap.match.phase !== "playing" || activeSeat?.isBot || snap.match.currentTurn !== mySeat) return;
    const id = setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          executeFlick(aimAngle, 0.55);
          return TURN_CLOCK_S;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [aimAngle, executeFlick, mySeat, paused, snap.match.currentTurn, snap.match.phase, snap.match.players, snap.moving]);

  const { size, center } = CARROM_BOARD_SPEC;
  const boardPx = Math.max(250, Math.min(win.width - 68, win.height - 235, 520));

  const activeSeat = snap.match.players[snap.match.currentTurn]!;
  const isMyTurn = snap.match.phase === "playing" && !activeSeat.isBot && snap.match.currentTurn === mySeat && !snap.moving;
  const striker = snap.pieces.find((p) => p.kind === "striker");
  const strikerValid = striker ? isStrikerPlacementValid(snap.pieces, striker.x, striker.y) : true;

  const handleSlideBaseline = useCallback(
    (nextT: number) => {
      if (!isMyTurn || !striker) return;
      const clamped = Math.max(-1, Math.min(1, nextT));
      const pos = baselineSpotForSeat(activeSeat.seatSide, clamped);
      const target = simRef.current.find((p) => p.kind === "striker");
      if (target) {
        target.x = pos.x;
        target.y = pos.y;
      }
      setBaselineT(clamped);
      commit(false);
    },
    [activeSeat.seatSide, commit, isMyTurn, striker],
  );

  // Slingshot drag backwards from striker -> opposite direction aim & power!
  const slingshotLastStep = useRef(0);
  const aimAngleRef = useRef(aimAngle);
  aimAngleRef.current = aimAngle;
  const strikerRef = useRef(striker);
  strikerRef.current = striker;
  const executeFlickRef = useRef(executeFlick);
  executeFlickRef.current = executeFlick;

  const slingshotGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(isMyTurn)
        .minDistance(4)
        .runOnJS(true)
        .onUpdate((e) => {
          const curStriker = strikerRef.current;
          if (!curStriker) return;
          const gx = (e.x / boardPx) * size;
          const gy = (e.y / boardPx) * size;
          const dx = curStriker.x - gx;
          const dy = curStriker.y - gy;
          const dist = Math.hypot(dx, dy);
          if (dist < 10) return;

          const angle = Math.atan2(dy, dx);
          const p = Math.max(0.08, Math.min(1, (dist - 12) / 118));
          pullPowerRef.current = p;
          aimAngleRef.current = angle;
          setAimAngle(angle);
          setPullPower(p);
          const notch = Math.floor(p * 8);
          if (hapticsEnabled && notch !== slingshotLastStep.current) {
            slingshotLastStep.current = notch;
            tick();
          }
        })
        .onEnd(() => {
          const p = pullPowerRef.current;
          const curStriker = strikerRef.current;
          pullPowerRef.current = 0;
          slingshotLastStep.current = 0;
          setPullPower(0);
          if (p >= 0.08 && isStrikerPlacementValid(simRef.current, curStriker?.x ?? center, curStriker?.y ?? center)) {
            executeFlickRef.current(aimAngleRef.current, p);
          }
        }),
    [boardPx, center, hapticsEnabled, isMyTurn, size],
  );

  const guide = useMemo(
    () => (isMyTurn ? computeCarromAimGuide(snap.pieces, aimAngle) : null),
    [aimAngle, isMyTurn, snap.pieces],
  );

  const rosetteAngles = useMemo(() => [0, 45, 90, 135, 180, 225, 270, 315], []);

  return (
    <View style={{ flex: 1, backgroundColor: CARROM_PALETTE.background, justifyContent: "space-between", paddingHorizontal: 10, paddingVertical: 8 }}>
      <CarromHudBar
        match={snap.match}
        isMyTurn={isMyTurn}
        timerSec={timerSec}
        onOpenTuner={() => setShowTuner(true)}
        onOpenPause={onPause}
      />

      {/* Square Carrom Board + Side Fine Aim Bar */}
      <View className="flex-1 flex-row items-center justify-center gap-1.5">
        <View
          style={{
            width: boardPx,
            height: boardPx,
            position: "relative",
            transform: [{ translateX: snap.camX }, { translateY: snap.camY }],
          }}
        >
          <GestureDetector gesture={slingshotGesture}>
            <View style={{ width: boardPx, height: boardPx }}>
              <CarromBoardCanvas
                boardPx={boardPx}
                rosetteAngles={rosetteAngles}
                activeSide={activeSeat.seatSide}
                isMyTurn={isMyTurn}
                pockets={pockets}
                striker={striker}
                strikerValid={strikerValid}
                guide={guide}
                aimGuide={aimGuide}
                pullPower={pullPower}
                aimAngle={aimAngle}
                pieces={snap.pieces}
                particles={snap.particles}
              />
            </View>
          </GestureDetector>

          {popup ? (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 16,
                alignSelf: "center",
                backgroundColor: popup.includes("FOUL") ? CARROM_PALETTE.queenRed : CARROM_PALETTE.accent,
                borderRadius: 99,
                paddingHorizontal: 14,
                paddingVertical: 5,
              }}
            >
              <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 16, fontWeight: "800", color: popup.includes("FOUL") ? "#FFFFFF" : "#1B1410" }}>
                {popup}
              </Text>
            </View>
          ) : null}

          {snap.foulFlash > 0 ? (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: CARROM_PALETTE.queenRed,
                opacity: snap.foulFlash,
                borderRadius: 22,
              }}
            />
          ) : null}
        </View>

        <CarromFineAimBar
          disabled={!isMyTurn}
          onDeltaAngle={(delta) => setAimAngle((a) => a + delta)}
        />
      </View>

      {/* Bottom Baseline Striker Slider + Pull Power Readout */}
      <View className="items-center gap-1 pb-1">
        <View className="flex-row items-center gap-3">
          {pullPower > 0.04 ? (
            <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 13, fontWeight: "700", color: CARROM_PALETTE.accent }}>
              POWER {Math.round(pullPower * 100)}%
            </Text>
          ) : !strikerValid ? (
            <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 11, fontWeight: "700", color: CARROM_PALETTE.queenRed }}>
              Baseline spot blocked — slide left/right
            </Text>
          ) : (
            <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 11, color: CARROM_PALETTE.muted }}>
              Drag backward from the striker &amp; release to flick
            </Text>
          )}
        </View>

        <BaselineSlider
          t={baselineT}
          disabled={!isMyTurn}
          hapticsEnabled={hapticsEnabled}
          onChange={handleSlideBaseline}
        />
      </View>

      <CarromTunerModal
        visible={showTuner}
        config={cfg}
        onChange={setCfg}
        onClose={() => setShowTuner(false)}
      />
    </View>
  );
}
