import { View } from "react-native";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Pattern,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import { Text } from "@/components/ui/Text";
import { BALL_COLORS, POOL_FONTS, POOL_PALETTE, POOL_TABLE_SPEC } from "@/pool/config/theme";
import type { PoolPocket } from "@/pool/game_logic/rack";
import type { PoolMatchState } from "@/pool/game_logic/rules";
import type { AimGuideResult, SimPoolBall } from "@/pool/physics/engine";

import { PoolChunkyButton } from "./PoolControls";

export function PoolTableDefs() {
  return (
    <Defs>
      <LinearGradient id="walnutRailGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor={POOL_PALETTE.railHighlight} />
        <Stop offset="48%" stopColor={POOL_PALETTE.rail} />
        <Stop offset="100%" stopColor={POOL_PALETTE.railShadow} />
      </LinearGradient>

      <LinearGradient id="brassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor={POOL_PALETTE.brassLight} />
        <Stop offset="55%" stopColor={POOL_PALETTE.brass} />
        <Stop offset="100%" stopColor={POOL_PALETTE.brassDark} />
      </LinearGradient>

      <LinearGradient id="cueWoodGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <Stop offset="0%" stopColor="#3B1F0F" />
        <Stop offset="55%" stopColor="#8E582E" />
        <Stop offset="92%" stopColor="#E6C694" />
        <Stop offset="100%" stopColor="#F5EAD6" />
      </LinearGradient>

      <RadialGradient id="feltSpotlight" cx="50%" cy="46%" r="62%">
        <Stop offset="0%" stopColor={POOL_PALETTE.feltBright} />
        <Stop offset="58%" stopColor={POOL_PALETTE.felt} />
        <Stop offset="100%" stopColor={POOL_PALETTE.feltDark} />
      </RadialGradient>

      <Pattern id="feltWeave" width="12" height="12" patternUnits="userSpaceOnUse">
        <Line x1="0" y1="0" x2="12" y2="0" stroke="rgba(255,255,255,0.035)" strokeWidth="1" />
        <Line x1="0" y1="0" x2="0" y2="12" stroke="rgba(0,0,0,0.06)" strokeWidth="1" />
      </Pattern>

      <RadialGradient id="pocketWellGrad" cx="50%" cy="55%" r="55%">
        <Stop offset="0%" stopColor="#020305" />
        <Stop offset="70%" stopColor={POOL_PALETTE.pocket} />
        <Stop offset="100%" stopColor={POOL_PALETTE.pocketInner} />
      </RadialGradient>

      <RadialGradient id="ball3dShade" cx="35%" cy="30%" r="72%">
        <Stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
        <Stop offset="52%" stopColor="rgba(0,0,0,0)" />
        <Stop offset="100%" stopColor="rgba(0,0,0,0.48)" />
      </RadialGradient>
    </Defs>
  );
}

export function PoolDiamondSight({ cx, cy }: { cx: number; cy: number }) {
  const pts = `${cx},${cy - 3.6} ${cx + 5},${cy} ${cx},${cy + 3.6} ${cx - 5},${cy}`;
  return <Polygon points={pts} fill="url(#brassGrad)" stroke="#2A170D" strokeWidth={0.7} />;
}

export function PoolPocketSvg({
  pocket,
  called,
  selectable,
}: {
  pocket: PoolPocket;
  called: boolean;
  selectable: boolean;
}) {
  const ringR = pocket.r + (pocket.kind === "corner" ? 6 : 5);
  return (
    <G>
      {selectable ? (
        <Circle
          cx={pocket.x}
          cy={pocket.y}
          r={ringR + 7}
          fill="none"
          stroke={called ? "#2ED47A" : POOL_PALETTE.accent}
          strokeWidth={called ? 3 : 2}
          strokeDasharray={called ? undefined : "5 4"}
        />
      ) : null}
      <Circle cx={pocket.x} cy={pocket.y} r={ringR} fill="url(#brassGrad)" opacity={0.92} />
      <Circle cx={pocket.x} cy={pocket.y} r={pocket.r + 1.5} fill={POOL_PALETTE.railShadow} />
      <Circle cx={pocket.x} cy={pocket.y} r={pocket.r} fill="url(#pocketWellGrad)" />
      <Path
        d={`M ${pocket.x - pocket.r * 0.72} ${pocket.y - pocket.r * 0.45} A ${pocket.r} ${pocket.r} 0 0 1 ${pocket.x + pocket.r * 0.72} ${pocket.y - pocket.r * 0.45}`}
        stroke="rgba(255,255,255,0.12)"
        strokeWidth={1.6}
        fill="none"
      />
    </G>
  );
}

export function PoolBallSvg({
  ball,
  ballInHandActive,
  validPlacement,
}: {
  ball: SimPoolBall;
  ballInHandActive?: boolean;
  validPlacement?: boolean;
}) {
  if (ball.pocketed && ball.dropScale <= 0.02) return null;
  const r = POOL_TABLE_SPEC.ballRadius * (ball.pocketed ? ball.dropScale : 1);
  const cx = POOL_TABLE_SPEC.viewWidth * 0.5;
  const cy = POOL_TABLE_SPEC.centerY - 12;
  const sx = ball.x + (ball.x - cx) * 0.014;
  const sy = ball.y + (ball.y - cy) * 0.014 + 3.6 * (ball.pocketed ? ball.dropScale : 1);
  const clipId = `pool-ball-clip-${ball.id}`;
  const isStripe = ball.group === "stripe";
  const isCue = ball.group === "cue";
  const spinDeg = (ball.rollPhase * 57.2958) % 360;

  return (
    <G opacity={ball.pocketed ? Math.max(0.15, ball.dropScale) : 1}>
      {isCue && ballInHandActive ? (
        <Circle
          cx={ball.x}
          cy={ball.y}
          r={r + 8}
          fill={validPlacement ? "rgba(46, 212, 122, 0.25)" : "rgba(255, 77, 94, 0.25)"}
          stroke={validPlacement ? "#2ED47A" : "#FF4D5E"}
          strokeWidth={2}
        />
      ) : null}

      <Ellipse cx={sx} cy={sy} rx={r * 1.04} ry={r * 0.88} fill="rgba(4, 14, 10, 0.54)" />

      <Defs>
        <ClipPath id={clipId}>
          <Circle cx={ball.x} cy={ball.y} r={r} />
        </ClipPath>
      </Defs>

      <Circle cx={ball.x} cy={ball.y} r={r} fill={isStripe ? "#F6F3EA" : ball.color} />

      <G clipPath={`url(#${clipId})`} transform={`rotate(${spinDeg} ${ball.x} ${ball.y})`}>
        {isStripe ? (
          <Rect x={ball.x - r - 1} y={ball.y - r * 0.52} width={r * 2 + 2} height={r * 1.04} fill={ball.color} />
        ) : null}
        {!isCue ? (
          <G>
            <Circle cx={ball.x} cy={ball.y + 0.5} r={r * 0.44} fill="#FBF9F2" />
            <SvgText
              x={ball.x}
              y={ball.y + 4.3 * (r / POOL_TABLE_SPEC.ballRadius)}
              fill="#14171F"
              fontSize={(ball.id >= 10 ? 9.2 : 10.4) * (r / POOL_TABLE_SPEC.ballRadius)}
              fontWeight="800"
              fontFamily={POOL_FONTS.heading}
              textAnchor="middle"
            >
              {String(ball.id)}
            </SvgText>
          </G>
        ) : (
          <Circle cx={ball.x + r * 0.22} cy={ball.y + r * 0.16} r={1.8} fill="#DA2B38" opacity={0.45} />
        )}
      </G>

      <Circle cx={ball.x} cy={ball.y} r={r} fill="url(#ball3dShade)" />
      <Ellipse
        cx={ball.x - r * 0.34}
        cy={ball.y - r * 0.36}
        rx={r * 0.28}
        ry={r * 0.17}
        fill="rgba(255, 255, 255, 0.78)"
        transform={`rotate(-28 ${ball.x - r * 0.34} ${ball.y - r * 0.36})`}
      />
    </G>
  );
}

export function PoolAimGuideSvg({
  cueX,
  cueY,
  guide,
  mode,
  blocked = false,
}: {
  cueX: number;
  cueY: number;
  guide: AimGuideResult;
  mode: "full" | "short" | "off";
  blocked?: boolean;
}) {
  if (mode === "off") return null;
  const dx = guide.endX - cueX;
  const dy = guide.endY - cueY;
  const dist = Math.hypot(dx, dy) || 1;
  const maxRay = mode === "short" ? Math.min(dist, 120) : dist;
  const tx = cueX + (dx / dist) * maxRay;
  const ty = cueY + (dy / dist) * maxRay;
  const r = POOL_TABLE_SPEC.ballRadius;
  const showHit = mode === "full" || dist <= 135;

  return (
    <G>
      <Line
        x1={cueX}
        y1={cueY}
        x2={tx}
        y2={ty}
        stroke={blocked ? "rgba(255, 77, 94, 0.88)" : "rgba(255, 255, 255, 0.76)"}
        strokeWidth={blocked ? 2.2 : 2}
        strokeDasharray="6 6"
      />
      {showHit && blocked && guide.hitBallId !== null ? (
        <G>
          <Circle
            cx={guide.endX}
            cy={guide.endY}
            r={r}
            fill="rgba(255, 77, 94, 0.25)"
            stroke="#FF4D5E"
            strokeWidth={2.4}
          />
          <Line
            x1={guide.endX - r * 0.58}
            y1={guide.endY + r * 0.58}
            x2={guide.endX + r * 0.58}
            y2={guide.endY - r * 0.58}
            stroke="#FF4D5E"
            strokeWidth={2.6}
            strokeLinecap="round"
          />
        </G>
      ) : showHit ? (
        <Circle
          cx={guide.endX}
          cy={guide.endY}
          r={r}
          fill="none"
          stroke="rgba(255, 255, 255, 0.55)"
          strokeWidth={1.6}
        />
      ) : null}
      {!blocked && mode === "full" && guide.objectEndX !== null && guide.objectEndY !== null ? (
        <Line
          x1={guide.endX}
          y1={guide.endY}
          x2={guide.objectEndX}
          y2={guide.objectEndY}
          stroke={POOL_PALETTE.accent}
          strokeWidth={2.2}
          strokeDasharray="5 5"
        />
      ) : null}
      {!blocked && mode === "full" && guide.cueDeflectX !== null && guide.cueDeflectY !== null ? (
        <Line
          x1={guide.endX}
          y1={guide.endY}
          x2={guide.cueDeflectX}
          y2={guide.cueDeflectY}
          stroke="rgba(255, 255, 255, 0.42)"
          strokeWidth={1.5}
          strokeDasharray="4 4"
        />
      ) : null}
    </G>
  );
}

export function CueStickSvg({
  cueX,
  cueY,
  angleRad,
  pull01,
  aimGlow,
}: {
  cueX: number;
  cueY: number;
  angleRad: number;
  pull01: number;
  aimGlow: boolean;
}) {
  const gap = POOL_TABLE_SPEC.ballRadius + 10 + pull01 * 88;
  const angleDeg = (angleRad * 180) / Math.PI + 180;
  const tipX = cueX;
  const tipY = cueY;
  const cueLen = 305;

  return (
    <G transform={`rotate(${angleDeg} ${tipX} ${tipY})`}>
      {/* Soft shadow beneath cue stick */}
      <Rect
        x={tipX + gap}
        y={tipY + 3}
        width={cueLen}
        height={8}
        rx={4}
        fill="rgba(0,0,0,0.45)"
      />
      {aimGlow ? (
        <Rect
          x={tipX + gap - 2}
          y={tipY - 5.5}
          width={cueLen + 4}
          height={11}
          rx={5.5}
          fill="rgba(255, 201, 60, 0.24)"
        />
      ) : null}
      {/* Blue chalked cue tip */}
      <Rect x={tipX + gap - 3} y={tipY - 2.6} width={4} height={5.2} rx={1.5} fill="#50B2FF" />
      {/* Brass ferrule collar */}
      <Rect x={tipX + gap + 1} y={tipY - 2.8} width={7} height={5.6} fill="url(#brassGrad)" />
      {/* Wood grain shaft & butt */}
      <Polygon
        points={`${tipX + gap + 8},${tipY - 2.7} ${tipX + gap + cueLen},${tipY - 5.6} ${tipX + gap + cueLen},${tipY + 5.6} ${tipX + gap + 8},${tipY + 2.7}`}
        fill="url(#cueWoodGrad)"
        stroke="#221208"
        strokeWidth={0.8}
      />
    </G>
  );
}

export function PoolHudBar({
  match,
  moving,
  timerSec,
  onOpenTuner,
  onOpenPause,
}: {
  match: PoolMatchState;
  moving: boolean;
  timerSec: number;
  onOpenTuner: () => void;
  onOpenPause: () => void;
}) {
  const [p1, p2] = match.players;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        alignSelf: "center",
        width: "100%",
        maxWidth: 980,
        backgroundColor: POOL_PALETTE.panel,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "rgba(201,162,75,0.4)",
        paddingHorizontal: 10,
        paddingVertical: 6,
        gap: 8,
      }}
    >
      {[
        { p: p1, active: match.currentTurn === 0 },
        { p: p2, active: match.currentTurn === 1 },
      ].map(({ p, active }, idx) => (
        <View
          key={p.id}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            borderWidth: 1.5,
            borderColor: active ? POOL_PALETTE.accent : "transparent",
            borderRadius: 12,
            paddingHorizontal: 8,
            paddingVertical: 4,
            backgroundColor: active ? "rgba(255,201,60,0.12)" : "transparent",
          }}
        >
          <Text className="text-[18px]">{p.avatar}</Text>
          <View>
            <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
              {p.name} • {p.group ? p.group.toUpperCase() : "OPEN"}
            </Text>
            <View className="flex-row gap-1 mt-0.5">
              {p.pocketedIds.slice(0, 7).map((id) => (
                <View key={`${idx}-${id}`} style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: BALL_COLORS[id] ?? "#FFF" }} />
              ))}
            </View>
          </View>
        </View>
      ))}

      <View className="flex-1 items-center px-2">
        <Text style={{ fontFamily: POOL_FONTS.body, fontSize: 11, fontWeight: "700", color: POOL_PALETTE.accent }} numberOfLines={1}>
          {match.banner}
        </Text>
        {match.currentTurn === 0 && !moving ? (
          <Text style={{ fontFamily: POOL_FONTS.heading, fontSize: 11, color: timerSec <= 6 ? "#FF4D5E" : POOL_PALETTE.muted }}>
            {timerSec}s shot clock
          </Text>
        ) : null}
      </View>

      <View className="flex-row gap-1.5">
        <PoolChunkyButton label="TUNER" color="#263140" bottomColor="#111720" textColor="#FFFFFF" small onPress={onOpenTuner} />
        <PoolChunkyButton label="PAUSE" color={POOL_PALETTE.brass} bottomColor={POOL_PALETTE.brassDark} textColor="#0B0F14" small onPress={onOpenPause} />
      </View>
    </View>
  );
}

export function PoolTableCanvas({
  tableW,
  tableH,
  diamondXs,
  diamondYs,
  pockets,
  balls,
  particles,
  ballInHand,
  isMyTurn,
  onEight,
  calledPocketId,
  cueBall,
  cueValidSpot,
  guide,
  guideBlocked,
  aimGuide,
  aimAngle,
  pullPower,
  moving,
  phase,
}: {
  tableW: number;
  tableH: number;
  diamondXs: readonly number[];
  diamondYs: readonly number[];
  pockets: readonly PoolPocket[];
  balls: readonly SimPoolBall[];
  particles: readonly { x: number; y: number; r: number; color: string; opacity: number }[];
  ballInHand: boolean;
  isMyTurn: boolean;
  onEight: boolean;
  calledPocketId: string | null;
  cueBall: SimPoolBall | undefined;
  cueValidSpot: boolean;
  guide: AimGuideResult | null;
  guideBlocked: boolean;
  aimGuide: "full" | "short" | "off";
  aimAngle: number;
  pullPower: number;
  moving: boolean;
  phase: "playing" | "gameOver";
}) {
  const { viewWidth, viewHeight, railThickness, cushionInset, headStringX, footSpotX, centerY } = POOL_TABLE_SPEC;
  const playX = railThickness;
  const playY = railThickness;
  const playW = viewWidth - railThickness * 2;
  const playH = viewHeight - railThickness * 2;

  return (
    <Svg width={tableW} height={tableH} viewBox={`0 0 ${viewWidth} ${viewHeight}`}>
      <PoolTableDefs />

      <Rect x={2} y={2} width={viewWidth - 4} height={viewHeight - 4} rx={30} fill="url(#walnutRailGrad)" stroke="#1C0E07" strokeWidth={3} />
      <Rect x={8} y={8} width={64} height={64} rx={24} fill="url(#brassGrad)" opacity={0.85} />
      <Rect x={viewWidth - 72} y={8} width={64} height={64} rx={24} fill="url(#brassGrad)" opacity={0.85} />
      <Rect x={8} y={viewHeight - 72} width={64} height={64} rx={24} fill="url(#brassGrad)" opacity={0.85} />
      <Rect x={viewWidth - 72} y={viewHeight - 72} width={64} height={64} rx={24} fill="url(#brassGrad)" opacity={0.85} />
      <Rect x={viewWidth * 0.5 - 30} y={5} width={60} height={24} rx={8} fill="url(#brassGrad)" opacity={0.88} />
      <Rect x={viewWidth * 0.5 - 30} y={viewHeight - 29} width={60} height={24} rx={8} fill="url(#brassGrad)" opacity={0.88} />

      <Rect x={playX - cushionInset} y={playY - cushionInset} width={playW + cushionInset * 2} height={playH + cushionInset * 2} rx={16} fill={POOL_PALETTE.cushion} />
      <Rect x={playX} y={playY} width={playW} height={playH} rx={8} fill="url(#feltSpotlight)" />
      <Rect x={playX} y={playY} width={playW} height={playH} rx={8} fill="url(#feltWeave)" />
      <Rect x={playX + 1} y={playY + 1} width={playW - 2} height={playH - 2} rx={7} fill="none" stroke="rgba(4, 15, 11, 0.48)" strokeWidth={7} />

      {ballInHand && isMyTurn ? (
        <Rect
          x={playX + 8}
          y={playY + 8}
          width={playW - 16}
          height={playH - 16}
          rx={6}
          fill="none"
          stroke="rgba(46, 212, 122, 0.55)"
          strokeWidth={2}
          strokeDasharray="7 6"
        />
      ) : null}

      <Line x1={headStringX} y1={playY + 8} x2={headStringX} y2={playY + playH - 8} stroke="rgba(255,255,255,0.16)" strokeWidth={1.6} />
      <Circle cx={headStringX - 40} cy={centerY} r={3.5} fill="rgba(255,255,255,0.22)" />
      <Circle cx={footSpotX} cy={centerY} r={4.5} fill="none" stroke="rgba(201,162,75,0.5)" strokeWidth={1.4} />

      {diamondXs.map((dx) => (
        <G key={`dx-${dx}`}>
          <PoolDiamondSight cx={dx} cy={railThickness * 0.46} />
          <PoolDiamondSight cx={dx} cy={viewHeight - railThickness * 0.46} />
        </G>
      ))}
      {diamondYs.map((dy) => (
        <G key={`dy-${dy}`}>
          <PoolDiamondSight cx={railThickness * 0.46} cy={dy} />
          <PoolDiamondSight cx={viewWidth - railThickness * 0.46} cy={dy} />
        </G>
      ))}

      {pockets.map((p) => (
        <PoolPocketSvg key={p.id} pocket={p} called={calledPocketId === p.id} selectable={isMyTurn && onEight} />
      ))}

      {cueBall && guide ? (
        <PoolAimGuideSvg cueX={cueBall.x} cueY={cueBall.y} guide={guide} mode={aimGuide} blocked={guideBlocked} />
      ) : null}

      {balls.map((b) => (
        <PoolBallSvg
          key={b.id}
          ball={b}
          ballInHandActive={b.id === 0 && ballInHand && isMyTurn}
          validPlacement={cueValidSpot}
        />
      ))}

      {cueBall && !cueBall.pocketed && !moving && phase === "playing" ? (
        <CueStickSvg cueX={cueBall.x} cueY={cueBall.y} angleRad={aimAngle} pull01={pullPower} aimGlow={isMyTurn} />
      ) : null}

      {particles.map((p, idx) => (
        <Circle key={idx} cx={p.x} cy={p.y} r={p.r} fill={p.color} opacity={p.opacity} />
      ))}
    </Svg>
  );
}
