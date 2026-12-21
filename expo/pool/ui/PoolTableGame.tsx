import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import { PoolParticlePool, type PoolParticle } from "@/pool/animations/poolFx";
import { playPoolSfx, setPoolAmbient } from "@/pool/audio/poolAudio";
import { pickPoolBotShot, type PoolBotDifficulty } from "@/pool/bots/ai";
import {
  DEFAULT_POOL_PHYSICS_CONFIG,
  getPoolBounds,
  type PoolPhysicsConfig,
} from "@/pool/config/physicsConfig";
import { POOL_PALETTE, POOL_TABLE_SPEC } from "@/pool/config/theme";
import { createInitialPoolRack, createPoolPockets } from "@/pool/game_logic/rack";
import {
  createPoolMatchState,
  findOpenCueSpot,
  isLegalFirstHit,
  isOnEightBall,
  isValidCuePlacement,
  type PoolMatchState,
  resolvePoolTurn,
} from "@/pool/game_logic/rules";
import {
  anyPoolBallMoving,
  computePoolAimGuide,
  createShotTelemetry,
  type PoolSimEvent,
  type ShotTelemetry,
  type SimPoolBall,
  stepPoolSubstep,
  strikeCueBall,
  toSimBalls,
} from "@/pool/physics/engine";

import {
  FineAimBar,
  PoolTunerModal,
  PowerPullBar,
  SpinSelector,
} from "./PoolControls";
import { type AimGuideLevel } from "./PoolScreens";
import { PoolHudBar, PoolTableCanvas } from "./PoolSvgParts";

interface RenderSnapshot {
  balls: SimPoolBall[];
  match: PoolMatchState;
  particles: { x: number; y: number; r: number; color: string; opacity: number }[];
  moving: boolean;
  camX: number;
  camY: number;
}

const SHOT_TIME_S = 25;

function copyParticles(items: readonly PoolParticle[]): RenderSnapshot["particles"] {
  const out: RenderSnapshot["particles"] = [];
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

export interface PoolRemoteShot {
  seq: number;
  angle: number;
  power: number;
  spinX: number;
  spinY: number;
  balls: SimPoolBall[];
  match: PoolMatchState;
}

/** Complete interactive 8-Ball Pool Game Table (Steps 2-7 + 2P Sync). */
export function PoolTableGame({
  difficulty,
  aimGuide,
  p2IsBot = true,
  mySeat = 0,
  incomingShot = null,
  onBroadcastShot,
  soundEnabled,
  musicEnabled,
  hapticsEnabled,
  paused,
  matchNonce,
  onPause,
  onMatchStateChange,
}: {
  difficulty: PoolBotDifficulty;
  aimGuide: AimGuideLevel;
  p2IsBot?: boolean;
  mySeat?: number;
  incomingShot?: PoolRemoteShot | null;
  onBroadcastShot?: (shot: Omit<PoolRemoteShot, "seq">) => void;
  soundEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  paused: boolean;
  matchNonce: number;
  onPause: () => void;
  onMatchStateChange: (m: PoolMatchState) => void;
}) {
  const win = useWindowDimensions();
  const pockets = useMemo(() => createPoolPockets(), []);
  const fxPoolRef = useRef(new PoolParticlePool(120));
  const simBallsRef = useRef<SimPoolBall[]>(toSimBalls(createInitialPoolRack()));
  const matchRef = useRef<PoolMatchState>(createPoolMatchState({ p2IsBot }));
  const telRef = useRef<ShotTelemetry>(createShotTelemetry());
  const shotStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const eventsRef = useRef<PoolSimEvent[]>([]);
  const accumRef = useRef(0);
  const camRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [physicsCfg, setPhysicsCfg] = useState<PoolPhysicsConfig>(DEFAULT_POOL_PHYSICS_CONFIG);
  const [showTuner, setShowTuner] = useState(false);
  const [aimAngle, setAimAngle] = useState(0);
  const [pullPower, setPullPower] = useState(0);
  const [spinX, setSpinX] = useState(0);
  const [spinY, setSpinY] = useState(0);
  const [timerSec, setTimerSec] = useState(SHOT_TIME_S);
  const [snap, setSnap] = useState<RenderSnapshot>(() => ({
    balls: toSimBalls(createInitialPoolRack()),
    match: matchRef.current,
    particles: [],
    moving: false,
    camX: 0,
    camY: 0,
  }));

  const physicsCfgRef = useRef(physicsCfg);
  physicsCfgRef.current = physicsCfg;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const hapticsRef = useRef(hapticsEnabled);
  hapticsRef.current = hapticsEnabled;

  const commitSnapshot = useCallback((movingFlag: boolean) => {
    setSnap({
      balls: simBallsRef.current.map((b) => ({ ...b })),
      match: { ...matchRef.current, players: [{ ...matchRef.current.players[0] }, { ...matchRef.current.players[1] }] },
      particles: copyParticles(fxPoolRef.current.items),
      moving: movingFlag,
      camX: camRef.current.x,
      camY: camRef.current.y,
    });
  }, []);

  // Reset rack when rematch/restart requested.
  useEffect(() => {
    simBallsRef.current = toSimBalls(createInitialPoolRack());
    matchRef.current = createPoolMatchState({ p2IsBot });
    fxPoolRef.current = new PoolParticlePool(120);
    telRef.current = createShotTelemetry();
    accumRef.current = 0;
    camRef.current = { x: 0, y: 0 };
    setAimAngle(0);
    setSpinX(0);
    setSpinY(0);
    setPullPower(0);
    setTimerSec(SHOT_TIME_S);
    playPoolSfx("rack", 0.7, soundRef.current, hapticsRef.current);
    onMatchStateChange(matchRef.current);
    commitSnapshot(false);
  }, [commitSnapshot, matchNonce, onMatchStateChange]);

  // Lounge ambient toggle sync.
  useEffect(() => {
    setPoolAmbient(musicEnabled && !paused && snap.match.phase === "playing");
    return () => setPoolAmbient(false);
  }, [musicEnabled, paused, snap.match.phase]);

  // Main 60fps rAF loop driving 120 Hz fixed-step physics + particle pool.
  useEffect(() => {
    if (paused) return;
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const frameDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const balls = simBallsRef.current;
      const cfg = physicsCfgRef.current;
      const wasMoving = anyPoolBallMoving(balls);

      let hasDropping = false;
      for (const b of balls) {
        if (b.pocketed && b.dropScale > 0) hasDropping = true;
      }

      if (wasMoving || hasDropping) {
        const stepDt = 1 / Math.max(60, cfg.fixedHz);
        accumRef.current += frameDt;
        const events = eventsRef.current;
        events.length = 0;

        while (accumRef.current >= stepDt) {
          stepPoolSubstep(balls, pockets, stepDt, cfg, telRef.current, events);
          accumRef.current -= stepDt;
        }

        for (const ev of events) {
          if (ev.kind === "ball") {
            fxPoolRef.current.emitImpactSparks(ev.x, ev.y, ev.strength);
            playPoolSfx("ballClick", ev.strength, soundRef.current, hapticsRef.current && ev.strength > 0.45);
          } else if (ev.kind === "rail") {
            fxPoolRef.current.emitRailDust(ev.x, ev.y, ev.strength);
            playPoolSfx("railThud", ev.strength, soundRef.current, false);
          } else if (ev.kind === "pocket") {
            playPoolSfx("pocketDrop", ev.strength, soundRef.current, hapticsRef.current);
          }
        }

        const stillMoving = anyPoolBallMoving(balls);
        if (wasMoving && !stillMoving) {
          const cue = balls.find((b) => b.id === 0);
          const shotDist = cue ? Math.hypot(cue.x - shotStartRef.current.x, cue.y - shotStartRef.current.y) : 0;
          const res = resolvePoolTurn(matchRef.current, balls, telRef.current, shotDist);

          if (res.respottedCue && cue) {
            const spot = findOpenCueSpot(balls);
            cue.pocketed = false;
            cue.dropScale = 1;
            cue.pocketId = null;
            cue.x = spot.x;
            cue.y = spot.y;
            cue.vx = 0;
            cue.vy = 0;
          }

          matchRef.current = res.nextMatch;
          onMatchStateChange(res.nextMatch);
          setSpinX(0);
          setSpinY(0);
          setTimerSec(SHOT_TIME_S);

          if (res.nextMatch.ballInHand) {
            playPoolSfx("foul", 0.9, soundRef.current, hapticsRef.current);
          } else if (cue && !cue.pocketed && res.nextMatch.phase === "playing") {
            fxPoolRef.current.emitChalkPuff(cue.x, cue.y - 12);
            playPoolSfx("chalk", 0.5, soundRef.current, false);
          }

          if (res.nextMatch.phase === "gameOver") {
            if (res.nextMatch.winner === 0) {
              fxPoolRef.current.emitWinConfetti(POOL_TABLE_SPEC.viewWidth, POOL_TABLE_SPEC.viewHeight);
              playPoolSfx("win", 1, soundRef.current, hapticsRef.current);
            } else {
              playPoolSfx("lose", 0.85, soundRef.current, hapticsRef.current);
            }
          }
        }
      }

      // Smoothly decay break camera nudge.
      camRef.current.x *= 0.84;
      camRef.current.y *= 0.84;
      if (Math.abs(camRef.current.x) < 0.2) camRef.current.x = 0;
      if (Math.abs(camRef.current.y) < 0.2) camRef.current.y = 0;

      const fxActive = fxPoolRef.current.step(frameDt);
      const stillAny = anyPoolBallMoving(balls);
      if (wasMoving || stillAny || fxActive || Math.abs(camRef.current.x) > 0) {
        commitSnapshot(stillAny);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [commitSnapshot, onMatchStateChange, paused, pockets]);

  const executeStrike = useCallback(
    (
      angleRad: number,
      power01: number,
      sX: number,
      sY: number,
      calledPocket?: string | null,
      isRemote = false,
    ) => {
      if (anyPoolBallMoving(simBallsRef.current) || matchRef.current.phase !== "playing") return;
      const cue = simBallsRef.current.find((b) => b.id === 0);
      if (!cue || cue.pocketed) return;

      if (calledPocket) {
        matchRef.current = { ...matchRef.current, calledPocketId: calledPocket };
      }
      if (!isRemote && !p2IsBot && onBroadcastShot) {
        onBroadcastShot({
          angle: angleRad,
          power: power01,
          spinX: sX,
          spinY: sY,
          balls: simBallsRef.current.map((b) => ({ ...b })),
          match: {
            ...matchRef.current,
            players: [{ ...matchRef.current.players[0] }, { ...matchRef.current.players[1] }],
          },
        });
      }
      matchRef.current = { ...matchRef.current, ballInHand: false };
      telRef.current = createShotTelemetry();
      shotStartRef.current = { x: cue.x, y: cue.y };

      const speed = strikeCueBall(simBallsRef.current, angleRad, power01, sX, sY, physicsCfgRef.current);
      if (speed > 760) {
        camRef.current = {
          x: -Math.cos(angleRad) * 7,
          y: -Math.sin(angleRad) * 7,
        };
      }
      playPoolSfx("cueStrike", power01, soundRef.current, hapticsRef.current);
      commitSnapshot(true);
    },
    [commitSnapshot, onBroadcastShot, p2IsBot],
  );

  // Apply remote partner shot in 2P online mode.
  const lastRemoteSeqRef = useRef(0);
  useEffect(() => {
    if (!incomingShot || incomingShot.seq === lastRemoteSeqRef.current) return;
    lastRemoteSeqRef.current = incomingShot.seq;
    simBallsRef.current = incomingShot.balls.map((b) => ({ ...b }));
    matchRef.current = {
      ...incomingShot.match,
      players: [{ ...incomingShot.match.players[0] }, { ...incomingShot.match.players[1] }],
    };
    setAimAngle(incomingShot.angle);
    setSpinX(incomingShot.spinX);
    setSpinY(incomingShot.spinY);
    executeStrike(
      incomingShot.angle,
      incomingShot.power,
      incomingShot.spinX,
      incomingShot.spinY,
      incomingShot.match.calledPocketId,
      true,
    );
  }, [executeStrike, incomingShot]);

  // Bot turn controller with realistic 1.2s pause + animated line-up.
  useEffect(() => {
    if (!p2IsBot) return;
    if (paused || snap.moving || snap.match.phase !== "playing") return;
    if (snap.match.currentTurn !== 1) return;

    const id = setTimeout(() => {
      if (paused || snap.moving || matchRef.current.currentTurn !== 1 || matchRef.current.phase !== "playing") return;
      if (matchRef.current.ballInHand) {
        const cue = simBallsRef.current.find((b) => b.id === 0);
        const spot = findOpenCueSpot(simBallsRef.current);
        if (cue) {
          cue.x = spot.x;
          cue.y = spot.y;
        }
      }
      const plan = pickPoolBotShot(matchRef.current, simBallsRef.current, pockets, difficulty);
      setAimAngle(plan.angle);
      setSpinX(plan.spinX);
      setSpinY(plan.spinY);
      setTimeout(() => {
        executeStrike(plan.angle, plan.power01, plan.spinX, plan.spinY, plan.calledPocketId);
      }, 420);
    }, 1050);

    return () => clearTimeout(id);
  }, [difficulty, executeStrike, p2IsBot, paused, pockets, snap.match.currentTurn, snap.match.phase, snap.moving]);

  // 25-second shot clock countdown.
  useEffect(() => {
    if (paused || snap.moving || snap.match.phase !== "playing" || snap.match.currentTurn !== mySeat) return;
    const id = setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          executeStrike(aimAngle, 0.55, spinX, spinY);
          return SHOT_TIME_S;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [aimAngle, executeStrike, paused, snap.match.currentTurn, snap.match.phase, snap.moving, spinX, spinY]);

  const { viewWidth, viewHeight, railThickness } = POOL_TABLE_SPEC;
  const playX = railThickness;
  const playY = railThickness;
  const playW = viewWidth - railThickness * 2;
  const playH = viewHeight - railThickness * 2;

  const isPortrait = win.width < win.height;
  const availW = isPortrait ? Math.max(260, win.width - 20) : Math.max(260, win.width - 116);
  const availH = isPortrait ? Math.max(180, win.height - 270) : Math.max(180, win.height - 134);
  const ratio = viewWidth / viewHeight;
  const tableW = Math.min(availW, availH * ratio, 920);
  const tableH = tableW / ratio;

  const isMyTurn = snap.match.phase === "playing" && snap.match.currentTurn === mySeat && !snap.moving;
  const cueBall = snap.balls.find((b) => b.id === 0);
  const cueValidSpot = cueBall ? isValidCuePlacement(snap.balls, cueBall.x, cueBall.y) : true;
  const onEight = isOnEightBall(snap.balls, snap.match.players[mySeat] ?? snap.match.players[0]);

  const handleTableCoordinate = useCallback(
    (px: number, py: number, isTap: boolean) => {
      if (!isMyTurn || !cueBall) return;
      const gx = (px / tableW) * viewWidth;
      const gy = (py / tableH) * viewHeight;

      if (onEight && isTap) {
        for (const p of pockets) {
          if (Math.hypot(gx - p.x, gy - p.y) <= p.r + 16) {
            matchRef.current = { ...matchRef.current, calledPocketId: p.id };
            playPoolSfx("tap", 0.6, soundRef.current, hapticsRef.current);
            commitSnapshot(false);
            return;
          }
        }
      }

      if (matchRef.current.ballInHand) {
        const bounds = getPoolBounds();
        const cx = Math.max(bounds.minX, Math.min(bounds.maxX, gx));
        const cy = Math.max(bounds.minY, Math.min(bounds.maxY, gy));
        const target = simBallsRef.current.find((b) => b.id === 0);
        if (target && isValidCuePlacement(simBallsRef.current, cx, cy)) {
          target.x = cx;
          target.y = cy;
          commitSnapshot(false);
          return;
        }
      }

      setAimAngle(Math.atan2(gy - cueBall.y, gx - cueBall.x));
    },
    [commitSnapshot, cueBall, isMyTurn, onEight, pockets, tableH, tableW, viewHeight, viewWidth],
  );

  const handleCoordRef = useRef(handleTableCoordinate);
  handleCoordRef.current = handleTableCoordinate;

  const tablePan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(isMyTurn)
        .minDistance(3)
        .runOnJS(true)
        .onUpdate((e) => handleCoordRef.current(e.x, e.y, false)),
    [isMyTurn],
  );

  const tableTap = useMemo(
    () =>
      Gesture.Tap()
        .enabled(isMyTurn)
        .runOnJS(true)
        .onEnd((e, ok) => {
          if (ok) handleCoordRef.current(e.x, e.y, true);
        }),
    [isMyTurn],
  );

  const tableGesture = useMemo(() => Gesture.Exclusive(tablePan, tableTap), [tablePan, tableTap]);

  const guide = useMemo(
    () => (isMyTurn && !snap.match.ballInHand ? computePoolAimGuide(snap.balls, aimAngle) : null),
    [aimAngle, isMyTurn, snap.balls, snap.match.ballInHand],
  );
  const guideBlocked = Boolean(
    guide && guide.hitBallId !== null && !isLegalFirstHit(snap.match, snap.balls, guide.hitBallId),
  );

  const diamondXs = useMemo(() => {
    const seg = playW / 8;
    return [1, 2, 3, 5, 6, 7].map((i) => playX + seg * i);
  }, [playW, playX]);
  const diamondYs = useMemo(() => {
    const seg = playH / 4;
    return [1, 2, 3].map((i) => playY + seg * i);
  }, [playH, playY]);

  return (
    <View style={{ flex: 1, backgroundColor: POOL_PALETTE.background, justifyContent: "space-between", paddingHorizontal: 10, paddingVertical: 6 }}>
      <PoolHudBar
        match={snap.match}
        moving={snap.moving}
        timerSec={timerSec}
        onOpenTuner={() => setShowTuner(true)}
        onOpenPause={onPause}
      />

      {/* Center Arena: Responsive for Portrait (Android/iOS) & Landscape */}
      <View
        style={{
          flex: 1,
          flexDirection: isPortrait ? "column" : "row",
          alignItems: "center",
          justifyContent: "center",
          gap: isPortrait ? 12 : 8,
        }}
      >
        {!isPortrait ? (
          <FineAimBar disabled={!isMyTurn} onDeltaAngle={(delta) => setAimAngle((a) => a + delta)} />
        ) : null}

        <GestureDetector gesture={tableGesture}>
          <View
            style={{
              width: tableW,
              height: tableH,
              transform: [{ translateX: snap.camX }, { translateY: snap.camY }],
            }}
          >
            <PoolTableCanvas
              tableW={tableW}
              tableH={tableH}
              diamondXs={diamondXs}
              diamondYs={diamondYs}
              pockets={pockets}
              balls={snap.balls}
              particles={snap.particles}
              ballInHand={snap.match.ballInHand}
              isMyTurn={isMyTurn}
              onEight={onEight}
              calledPocketId={snap.match.calledPocketId}
              cueBall={cueBall}
              cueValidSpot={cueValidSpot}
              guide={guide}
              guideBlocked={guideBlocked}
              aimGuide={aimGuide}
              aimAngle={aimAngle}
              pullPower={pullPower}
              moving={snap.moving}
              phase={snap.match.phase}
            />
          </View>
        </GestureDetector>

        <View
          style={{
            flexDirection: isPortrait ? "row" : "column",
            alignItems: "center",
            justifyContent: "center",
            gap: isPortrait ? 20 : 10,
          }}
        >
          {isPortrait ? (
            <FineAimBar disabled={!isMyTurn} onDeltaAngle={(delta) => setAimAngle((a) => a + delta)} />
          ) : null}
          <SpinSelector
            spinX={spinX}
            spinY={spinY}
            disabled={!isMyTurn}
            onChange={(x, y) => {
              setSpinX(x);
              setSpinY(y);
            }}
          />
          <PowerPullBar
            disabled={!isMyTurn}
            hapticsEnabled={hapticsEnabled}
            onPullChange={setPullPower}
            onShoot={(p) => executeStrike(aimAngle, p, spinX, spinY)}
          />
        </View>
      </View>

      <PoolTunerModal
        visible={showTuner}
        config={physicsCfg}
        onChange={setPhysicsCfg}
        onClose={() => setShowTuner(false)}
      />
    </View>
  );
}
