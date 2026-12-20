import { View } from "react-native";
import Svg, {
  Circle,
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
} from "react-native-svg";

import { Text } from "@/components/ui/Text";
import { CARROM_BOARD_SPEC, CARROM_FONTS, CARROM_PALETTE } from "@/carrom/config/theme";
import type { CarromPocket } from "@/carrom/game_logic/board";
import type { CarromMatchState } from "@/carrom/game_logic/rules";
import type { CarromAimGuide, SimCarromPiece } from "@/carrom/physics/engine";

import { CarromChunkyButton } from "./CarromControls";

export function CarromBoardDefs() {
  return (
    <Defs>
      <LinearGradient id="carromFrameGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor={CARROM_PALETTE.frameHighlight} />
        <Stop offset="50%" stopColor={CARROM_PALETTE.frame} />
        <Stop offset="100%" stopColor={CARROM_PALETTE.frameShadow} />
      </LinearGradient>

      <LinearGradient id="carromBrassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor={CARROM_PALETTE.brassLight} />
        <Stop offset="55%" stopColor={CARROM_PALETTE.brass} />
        <Stop offset="100%" stopColor={CARROM_PALETTE.brassDark} />
      </LinearGradient>

      <RadialGradient id="mapleSpotlight" cx="50%" cy="48%" r="68%">
        <Stop offset="0%" stopColor={CARROM_PALETTE.boardHighlight} />
        <Stop offset="62%" stopColor={CARROM_PALETTE.boardSurface} />
        <Stop offset="100%" stopColor={CARROM_PALETTE.boardEdge} />
      </RadialGradient>

      <Pattern id="mapleGrain" width="28" height="14" patternUnits="userSpaceOnUse">
        <Path d="M 0 5 Q 14 7 28 5" stroke="rgba(125, 82, 34, 0.08)" strokeWidth="1" fill="none" />
        <Path d="M 0 11 Q 14 9 28 11" stroke="rgba(255, 248, 224, 0.14)" strokeWidth="0.9" fill="none" />
      </Pattern>

      <RadialGradient id="carromPocketShadow" cx="50%" cy="55%" r="55%">
        <Stop offset="0%" stopColor="#050403" />
        <Stop offset="75%" stopColor={CARROM_PALETTE.pockets} />
        <Stop offset="100%" stopColor={CARROM_PALETTE.pocketShadow} />
      </RadialGradient>
    </Defs>
  );
}

export function CarromBaselineMark({
  x1,
  y1,
  x2,
  y2,
  endR,
  activeHighlight,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  endR: number;
  activeHighlight?: boolean;
}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const band = 12;

  return (
    <G>
      {activeHighlight ? (
        <Line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="rgba(255, 201, 60, 0.25)"
          strokeWidth={24}
          strokeLinecap="round"
        />
      ) : null}
      <Line x1={x1 + nx * band} y1={y1 + ny * band} x2={x2 + nx * band} y2={y2 + ny * band} stroke={CARROM_PALETTE.espresso} strokeWidth={2.2} />
      <Line x1={x1 - nx * band} y1={y1 - ny * band} x2={x2 - nx * band} y2={y2 - ny * band} stroke={CARROM_PALETTE.espresso} strokeWidth={1.3} />
      {[{ x: x1, y: y1 }, { x: x2, y: y2 }].map((pt, idx) => (
        <G key={idx}>
          <Circle cx={pt.x} cy={pt.y} r={endR} fill={CARROM_PALETTE.crimson} stroke={CARROM_PALETTE.espresso} strokeWidth={1.8} />
          <Circle cx={pt.x} cy={pt.y} r={endR * 0.48} fill={CARROM_PALETTE.brass} />
          <Circle cx={pt.x} cy={pt.y} r={endR * 0.24} fill={CARROM_PALETTE.boardSurface} />
        </G>
      ))}
    </G>
  );
}

export function CarromDiagonalArrow({ cx, cy, angleDeg }: { cx: number; cy: number; angleDeg: number }) {
  return (
    <G transform={`rotate(${angleDeg} ${cx} ${cy})`}>
      <Path d={`M ${cx + 96} ${cy} L ${cx + 216} ${cy}`} stroke={CARROM_PALETTE.espresso} strokeWidth={2.2} strokeLinecap="round" />
      <Circle cx={cx + 104} cy={cy} r={9} fill="none" stroke={CARROM_PALETTE.crimson} strokeWidth={2} />
      <Circle cx={cx + 104} cy={cy} r={3.5} fill={CARROM_PALETTE.espresso} />
      <Path
        d={`M ${cx + 204} ${cy - 8} Q ${cx + 214} ${cy} ${cx + 220} ${cy} Q ${cx + 214} ${cy} ${cx + 204} ${cy + 8}`}
        fill="none"
        stroke={CARROM_PALETTE.crimson}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    </G>
  );
}

export function CarromPocketSvg({ pocket }: { pocket: CarromPocket }) {
  return (
    <G>
      <Circle cx={pocket.x} cy={pocket.y} r={pocket.r + 5} fill="url(#carromBrassGrad)" />
      <Circle cx={pocket.x} cy={pocket.y} r={pocket.r} fill={CARROM_PALETTE.pockets} />
      <Circle cx={pocket.x} cy={pocket.y} r={pocket.r - 2} fill="url(#carromPocketShadow)" />
      <Line x1={pocket.x - 10} y1={pocket.y - 10} x2={pocket.x + 10} y2={pocket.y + 10} stroke="rgba(255,255,255,0.08)" strokeWidth={1} />
      <Line x1={pocket.x + 10} y1={pocket.y - 10} x2={pocket.x - 10} y2={pocket.y + 10} stroke="rgba(255,255,255,0.08)" strokeWidth={1} />
    </G>
  );
}

export function CarromPieceSvg({
  piece,
  strikerSelected,
  strikerValid,
}: {
  piece: SimCarromPiece;
  strikerSelected?: boolean;
  strikerValid?: boolean;
}) {
  if (piece.pocketed && piece.dropScale <= 0.02) return null;
  const { center } = CARROM_BOARD_SPEC;
  const scale = piece.pocketed ? piece.dropScale : 1;
  const r = piece.r * scale;
  const sx = piece.x + (piece.x - center) * 0.018;
  const sy = piece.y + (piece.y - center) * 0.018 + 3.2 * scale;

  const isWhite = piece.kind === "white";
  const isBlack = piece.kind === "black";
  const isQueen = piece.kind === "queen";
  const isStriker = piece.kind === "striker";

  const baseFill = isWhite
    ? CARROM_PALETTE.whitePiece
    : isBlack
      ? CARROM_PALETTE.blackPiece
      : isQueen
        ? CARROM_PALETTE.queenRed
        : CARROM_PALETTE.strikerCore;

  const rimColor = isWhite
    ? CARROM_PALETTE.whiteRim
    : isBlack
      ? CARROM_PALETTE.blackRim
      : isQueen
        ? CARROM_PALETTE.queenRim
        : strikerValid === false
          ? "#FF4D5E"
          : CARROM_PALETTE.brass;

  const rotDeg = (piece.rotAngle * 57.2958) % 360;

  return (
    <G opacity={piece.pocketed ? Math.max(0.15, scale) : 1}>
      {isStriker && strikerSelected ? (
        <Circle
          cx={piece.x}
          cy={piece.y}
          r={r + 6}
          fill={strikerValid === false ? "rgba(255, 77, 94, 0.25)" : "rgba(255, 201, 60, 0.30)"}
        />
      ) : null}

      <Ellipse cx={sx} cy={sy} rx={r * 1.05} ry={r * 0.92} fill="rgba(20, 12, 8, 0.44)" />
      <Circle cx={piece.x} cy={piece.y} r={r} fill={baseFill} stroke={rimColor} strokeWidth={1.6} />

      <G transform={`rotate(${rotDeg} ${piece.x} ${piece.y})`}>
        <Circle
          cx={piece.x}
          cy={piece.y}
          r={r * 0.72}
          fill="none"
          stroke={isBlack ? "rgba(255,255,255,0.16)" : "rgba(43,27,18,0.22)"}
          strokeWidth={1.2}
        />
        <Circle
          cx={piece.x}
          cy={piece.y}
          r={r * 0.42}
          fill={isStriker ? CARROM_PALETTE.brass : "none"}
          stroke={isQueen ? "#FFE4E8" : isBlack ? "rgba(255,255,255,0.12)" : "rgba(43,27,18,0.18)"}
          strokeWidth={1.1}
        />
        {isStriker ? (
          <Polygon
            points={`${piece.x},${piece.y - 6} ${piece.x + 5},${piece.y} ${piece.x},${piece.y + 6} ${piece.x - 5},${piece.y}`}
            fill={CARROM_PALETTE.espresso}
          />
        ) : null}
        {isQueen ? <Circle cx={piece.x} cy={piece.y} r={2.8} fill="#FFE8A3" /> : null}
      </G>

      <Ellipse
        cx={piece.x - r * 0.3}
        cy={piece.y - r * 0.32}
        rx={r * 0.28}
        ry={r * 0.16}
        fill={isBlack ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.68)"}
        transform={`rotate(-26 ${piece.x - r * 0.3} ${piece.y - r * 0.32})`}
      />
    </G>
  );
}

export function CarromAimGuideSvg({
  strikerX,
  strikerY,
  guide,
  mode,
  pullPower,
  angleRad,
}: {
  strikerX: number;
  strikerY: number;
  guide: CarromAimGuide | null;
  mode: "full" | "short" | "off";
  pullPower: number;
  angleRad: number;
}) {
  const pullLen = pullPower * 78;
  const pullEndX = strikerX - Math.cos(angleRad) * pullLen;
  const pullEndY = strikerY - Math.sin(angleRad) * pullLen;

  const maxReach = mode === "short" ? 72 : 128;

  const renderForwardArrow = () => {
    if (!guide || mode === "off") return null;
    const dx = guide.endX - strikerX;
    const dy = guide.endY - strikerY;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const cap = Math.min(dist, maxReach);
    const tx = strikerX + ux * cap;
    const ty = strikerY + uy * cap;
    const hitInReach = dist <= maxReach && guide.hitKind !== null;

    // Small arrowhead triangle at capped tip `(tx, ty)`.
    const px = -uy;
    const py = ux;
    const tipPts = `${tx + ux * 6},${ty + uy * 6} ${tx - ux * 3 + px * 4.5},${ty - uy * 3 + py * 4.5} ${tx - ux * 3 - px * 4.5},${ty - uy * 3 - py * 4.5}`;

    const clampRay = (sx: number, sy: number, ex: number, ey: number, maxLen: number) => {
      const rdx = ex - sx;
      const rdy = ey - sy;
      const rDist = Math.hypot(rdx, rdy) || 1;
      const rCap = Math.min(rDist, maxLen);
      return { x: sx + (rdx / rDist) * rCap, y: sy + (rdy / rDist) * rCap };
    };

    const shortTarget =
      hitInReach && guide.targetEndX !== null && guide.targetEndY !== null
        ? clampRay(guide.endX, guide.endY, guide.targetEndX, guide.targetEndY, mode === "short" ? 22 : 36)
        : null;
    const shortBounce =
      hitInReach && mode === "full" && guide.bounceX !== null && guide.bounceY !== null
        ? clampRay(guide.endX, guide.endY, guide.bounceX, guide.bounceY, 24)
        : null;

    return (
      <G>
        <Line
          x1={strikerX}
          y1={strikerY}
          x2={tx}
          y2={ty}
          stroke="rgba(43, 27, 18, 0.78)"
          strokeWidth={2.2}
          strokeDasharray="6 5"
        />
        {!hitInReach && cap > 14 ? <Polygon points={tipPts} fill={CARROM_PALETTE.crimson} opacity={0.88} /> : null}

        {hitInReach ? (
          <Circle
            cx={guide.endX}
            cy={guide.endY}
            r={CARROM_BOARD_SPEC.strikerRadius}
            fill="none"
            stroke="rgba(43, 27, 18, 0.45)"
            strokeWidth={1.4}
            strokeDasharray="3 3"
          />
        ) : null}

        {shortTarget ? (
          <Line
            x1={guide.endX}
            y1={guide.endY}
            x2={shortTarget.x}
            y2={shortTarget.y}
            stroke={CARROM_PALETTE.crimson}
            strokeWidth={2}
            strokeDasharray="4 4"
          />
        ) : null}

        {shortBounce ? (
          <Line
            x1={guide.endX}
            y1={guide.endY}
            x2={shortBounce.x}
            y2={shortBounce.y}
            stroke="rgba(43, 27, 18, 0.48)"
            strokeWidth={1.6}
            strokeDasharray="3 4"
          />
        ) : null}
      </G>
    );
  };

  return (
    <G>
      {renderForwardArrow()}

      {/* Slingshot rubber-band pull indicator */}
      {pullPower > 0.04 ? (
        <G>
          <Line
            x1={strikerX}
            y1={strikerY}
            x2={pullEndX}
            y2={pullEndY}
            stroke={pullPower > 0.85 ? CARROM_PALETTE.queenRed : CARROM_PALETTE.accent}
            strokeWidth={3.5}
            strokeLinecap="round"
          />
          <Circle
            cx={pullEndX}
            cy={pullEndY}
            r={8 + pullPower * 4}
            fill="rgba(255, 201, 60, 0.3)"
            stroke={CARROM_PALETTE.accent}
            strokeWidth={2}
          />
        </G>
      ) : null}
    </G>
  );
}

export function CarromHudBar({
  match,
  isMyTurn,
  timerSec,
  onOpenTuner,
  onOpenPause,
}: {
  match: CarromMatchState;
  isMyTurn: boolean;
  timerSec: number;
  onOpenTuner: () => void;
  onOpenPause: () => void;
}) {
  const activeSeat = match.players[match.currentTurn]!;
  const queenBadgeColor =
    match.queenStatus === "covered"
      ? "#2ED47A"
      : match.queenStatus === "needsCover"
        ? CARROM_PALETTE.accent
        : CARROM_PALETTE.queenRim;

  return (
    <View
      style={{
        backgroundColor: CARROM_PALETTE.panel,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "rgba(201,162,75,0.45)",
        padding: 8,
        gap: 6,
        alignSelf: "center",
        width: "100%",
        maxWidth: 540,
      }}
    >
      <View className="flex-row items-center justify-between gap-2">
        <View
          className="flex-row items-center gap-2 rounded-[10px] px-2.5 py-1"
          style={{
            borderWidth: 1.5,
            borderColor: activeSeat.team === "white" ? CARROM_PALETTE.accent : "transparent",
            backgroundColor: activeSeat.team === "white" ? "rgba(255,201,60,0.12)" : "transparent",
          }}
        >
          <Text className="text-[15px]">⚪</Text>
          <View>
            <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
              WHITE • {match.teamScores.white}/{match.targetMatchScore}
            </Text>
            <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 10, color: CARROM_PALETTE.muted }}>
              {match.pocketedCounts.white} potted
            </Text>
          </View>
        </View>

        <View className="items-center">
          <View className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: "rgba(27,20,16,0.9)", borderWidth: 1, borderColor: queenBadgeColor }}>
            <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 11, fontWeight: "700", color: queenBadgeColor }}>
              {match.queenStatus === "covered"
                ? "QUEEN COVERED ✓"
                : match.queenStatus === "needsCover"
                  ? "COVER QUEEN!"
                  : "QUEEN OPEN"}
            </Text>
          </View>
          {isMyTurn ? (
            <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 11, color: timerSec <= 6 ? "#FF4D5E" : CARROM_PALETTE.muted }}>
              {timerSec}s
            </Text>
          ) : null}
        </View>

        <View
          className="flex-row items-center gap-2 rounded-[10px] px-2.5 py-1"
          style={{
            borderWidth: 1.5,
            borderColor: activeSeat.team === "black" ? CARROM_PALETTE.accent : "transparent",
            backgroundColor: activeSeat.team === "black" ? "rgba(255,201,60,0.12)" : "transparent",
          }}
        >
          <Text className="text-[15px]">⚫</Text>
          <View>
            <Text style={{ fontFamily: CARROM_FONTS.heading, fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
              BLACK • {match.teamScores.black}/{match.targetMatchScore}
            </Text>
            <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 10, color: CARROM_PALETTE.muted }}>
              {match.pocketedCounts.black} potted
            </Text>
          </View>
        </View>
      </View>

      <View className="flex-row items-center justify-between">
        <Text style={{ fontFamily: CARROM_FONTS.body, fontSize: 11, color: CARROM_PALETTE.accent, flex: 1 }} numberOfLines={1}>
          {match.banner}
        </Text>
        <View className="flex-row gap-1.5">
          <CarromChunkyButton label="TUNER" color="#3D2E25" bottomColor="#1E140E" textColor="#FFFFFF" small onPress={onOpenTuner} />
          <CarromChunkyButton label="PAUSE" color={CARROM_PALETTE.brass} bottomColor={CARROM_PALETTE.brassDark} textColor="#1B1410" small onPress={onOpenPause} />
        </View>
      </View>
    </View>
  );
}

export function CarromBoardCanvas({
  boardPx,
  rosetteAngles,
  activeSide,
  isMyTurn,
  pockets,
  striker,
  strikerValid,
  guide,
  aimGuide,
  pullPower,
  aimAngle,
  pieces,
  particles,
}: {
  boardPx: number;
  rosetteAngles: readonly number[];
  activeSide: "bottom" | "top" | "left" | "right";
  isMyTurn: boolean;
  pockets: readonly CarromPocket[];
  striker: SimCarromPiece | undefined;
  strikerValid: boolean;
  guide: CarromAimGuide | null;
  aimGuide: "full" | "short" | "off";
  pullPower: number;
  aimAngle: number;
  pieces: readonly SimCarromPiece[];
  particles: readonly { x: number; y: number; r: number; color: string; opacity: number }[];
}) {
  const { size, frameWidth, center, baselineOffset, baselineHalfSpan, endCircleR, centerCircleR } = CARROM_BOARD_SPEC;
  const surfaceStart = frameWidth;
  const surfaceSize = size - frameWidth * 2;

  return (
    <Svg width={boardPx} height={boardPx} viewBox={`0 0 ${size} ${size}`}>
      <CarromBoardDefs />

      <Rect x={2} y={2} width={size - 4} height={size - 4} rx={28} fill="url(#carromFrameGrad)" stroke="#140B06" strokeWidth={3} />
      {[
        { x: 20, y: 20 },
        { x: size - 20, y: 20 },
        { x: 20, y: size - 20 },
        { x: size - 20, y: size - 20 },
      ].map((pin, i) => (
        <Circle key={i} cx={pin.x} cy={pin.y} r={5} fill="url(#carromBrassGrad)" stroke="#28160C" strokeWidth={1} />
      ))}

      <Rect x={surfaceStart} y={surfaceStart} width={surfaceSize} height={surfaceSize} rx={14} fill="url(#mapleSpotlight)" />
      <Rect x={surfaceStart} y={surfaceStart} width={surfaceSize} height={surfaceSize} rx={14} fill="url(#mapleGrain)" />
      <Rect x={surfaceStart + 1} y={surfaceStart + 1} width={surfaceSize - 2} height={surfaceSize - 2} rx={13} fill="none" stroke="rgba(40, 22, 12, 0.35)" strokeWidth={6} />

      <Circle cx={center} cy={center} r={centerCircleR} fill="none" stroke={CARROM_PALETTE.crimson} strokeWidth={2.4} />
      <Circle cx={center} cy={center} r={centerCircleR - 7} fill="none" stroke={CARROM_PALETTE.brass} strokeWidth={1.3} />
      {rosetteAngles.map((deg) => (
        <Polygon
          key={deg}
          points={`${center},${center - centerCircleR + 10} ${center + 6},${center - 14} ${center},${center} ${center - 6},${center - 14}`}
          fill={deg % 90 === 0 ? "rgba(150, 40, 27, 0.24)" : "rgba(43, 27, 18, 0.14)"}
          transform={`rotate(${deg} ${center} ${center})`}
        />
      ))}
      <Circle cx={center} cy={center} r={CARROM_BOARD_SPEC.pieceRadius + 2} fill="rgba(214, 40, 57, 0.22)" stroke={CARROM_PALETTE.crimson} strokeWidth={1.8} />

      <CarromBaselineMark x1={center - baselineHalfSpan} y1={size - baselineOffset} x2={center + baselineHalfSpan} y2={size - baselineOffset} endR={endCircleR} activeHighlight={isMyTurn && activeSide === "bottom"} />
      <CarromBaselineMark x1={center - baselineHalfSpan} y1={baselineOffset} x2={center + baselineHalfSpan} y2={baselineOffset} endR={endCircleR} activeHighlight={activeSide === "top"} />
      <CarromBaselineMark x1={baselineOffset} y1={center - baselineHalfSpan} x2={baselineOffset} y2={center + baselineHalfSpan} endR={endCircleR} activeHighlight={activeSide === "left"} />
      <CarromBaselineMark x1={size - baselineOffset} y1={center - baselineHalfSpan} x2={size - baselineOffset} y2={center + baselineHalfSpan} endR={endCircleR} activeHighlight={activeSide === "right"} />

      {[45, 135, 225, 315].map((deg) => (
        <CarromDiagonalArrow key={deg} cx={center} cy={center} angleDeg={deg} />
      ))}

      {pockets.map((pk) => (
        <CarromPocketSvg key={pk.id} pocket={pk} />
      ))}

      {striker && !striker.pocketed && isMyTurn ? (
        <CarromAimGuideSvg strikerX={striker.x} strikerY={striker.y} guide={guide} mode={aimGuide} pullPower={pullPower} angleRad={aimAngle} />
      ) : null}

      {pieces.map((pc) => (
        <CarromPieceSvg
          key={pc.id}
          piece={pc}
          strikerSelected={pc.kind === "striker" && isMyTurn}
          strikerValid={pc.kind === "striker" ? strikerValid : true}
        />
      ))}

      {particles.map((pt, idx) => (
        <Circle key={idx} cx={pt.x} cy={pt.y} r={pt.r} fill={pt.color} opacity={pt.opacity} />
      ))}
    </Svg>
  );
}
