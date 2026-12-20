import { View } from "react-native";
import Svg, { Circle, G, Line, Path, Polygon, Rect } from "react-native-svg";

import { Text } from "@/components/ui/Text";
import type { UnoCard, UnoCardColor, UnoColor } from "@/lib/uno";

export const PALETTE = {
  bg: "#0F1630",
  table: "#17224A",
  panel: "rgba(30, 42, 90, 0.85)",
  panelSolid: "#1E2A5A",
  text: "#FFFFFF",
  red: "#FF4D5E",
  redDark: "#C92A3A",
  yellow: "#FFC93C",
  yellowDark: "#D49B12",
  green: "#2ED47A",
  greenDark: "#199B54",
  blue: "#3DA5FF",
  blueDark: "#1C74C9",
  wild: "#151D3F",
} as const;

export const UNO_COLOR_HEX: Record<UnoCardColor, string> = {
  red: PALETTE.red,
  yellow: PALETTE.yellow,
  green: PALETTE.green,
  blue: PALETTE.blue,
  wild: PALETTE.wild,
};

export const UNO_DARK_HEX: Record<UnoColor | "wild", string> = {
  red: PALETTE.redDark,
  yellow: PALETTE.yellowDark,
  green: PALETTE.greenDark,
  blue: PALETTE.blueDark,
  wild: "#0D132B",
};

export const FONT_HEADING = "Fredoka, ui-rounded, system-ui, sans-serif";
export const FONT_BODY = "Nunito, system-ui, sans-serif";

export function cornerSymbol(card: UnoCard): string {
  switch (card.value) {
    case "skip":
      return "⊘";
    case "reverse":
      return "⇄";
    case "draw2":
      return "+2";
    case "wild":
      return "✦";
    case "wild4":
      return "+4";
    default:
      return card.value;
  }
}

/** Original vector icon artwork for Skip, Reverse, Draw 2, Wild, and Wild Draw 4 (no third-party artwork). */
export function ActionVectorIcon({ value, size }: { value: UnoCard["value"]; size: number }) {
  if (value === "skip") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Circle cx={24} cy={24} r={17} stroke="#FFFFFF" strokeWidth={5} fill="rgba(255,255,255,0.14)" />
        <Line x1={12} y1={36} x2={36} y2={12} stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" />
      </Svg>
    );
  }
  if (value === "reverse") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path
          d="M11 20 C11 12, 22 8, 32 13 L35 8 L39 20 L27 19 L30 16 C22 13, 15 16, 15 22 Z"
          fill="#FFFFFF"
        />
        <Path
          d="M37 28 C37 36, 26 40, 16 35 L13 40 L9 28 L21 29 L18 32 C26 35, 33 32, 33 26 Z"
          fill="#FFFFFF"
        />
      </Svg>
    );
  }
  if (value === "draw2") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Rect x={9} y={13} width={19} height={26} rx={4} fill="rgba(255,255,255,0.45)" stroke="#FFFFFF" strokeWidth={2.4} />
        <Rect x={20} y={8} width={19} height={26} rx={4} fill="#FFFFFF" stroke="#0F1630" strokeWidth={2} />
      </Svg>
    );
  }
  if (value === "wild") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <G transform="rotate(15 24 24)">
          <Path d="M24 24 L24 6 A18 18 0 0 1 42 24 Z" fill={PALETTE.red} />
          <Path d="M24 24 L42 24 A18 18 0 0 1 24 42 Z" fill={PALETTE.blue} />
          <Path d="M24 24 L24 42 A18 18 0 0 1 6 24 Z" fill={PALETTE.green} />
          <Path d="M24 24 L6 24 A18 18 0 0 1 24 6 Z" fill={PALETTE.yellow} />
        </G>
        <Circle cx={24} cy={24} r={18} stroke="#FFFFFF" strokeWidth={3} fill="none" />
        <Polygon points="24,16 26.5,21.5 32,24 26.5,26.5 24,32 21.5,26.5 16,24 21.5,21.5" fill="#FFFFFF" />
      </Svg>
    );
  }
  if (value === "wild4") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Rect x={6} y={16} width={13} height={20} rx={3.5} fill={PALETTE.red} stroke="#FFFFFF" strokeWidth={2} transform="rotate(-14 12 26)" />
        <Rect x={14} y={10} width={13} height={20} rx={3.5} fill={PALETTE.yellow} stroke="#FFFFFF" strokeWidth={2} transform="rotate(-4 20 20)" />
        <Rect x={22} y={10} width={13} height={20} rx={3.5} fill={PALETTE.green} stroke="#FFFFFF" strokeWidth={2} transform="rotate(6 28 20)" />
        <Rect x={29} y={16} width={13} height={20} rx={3.5} fill={PALETTE.blue} stroke="#FFFFFF" strokeWidth={2} transform="rotate(15 35 26)" />
      </Svg>
    );
  }
  return null;
}

/** Crisp neon-edged UNO card with 16px corners, thick white border, inner gleam, and corner pips. */
export function UnoCardFace({
  card,
  width = 72,
  height = 104,
  playable = true,
  highlighted = false,
}: {
  card: UnoCard;
  width?: number;
  height?: number;
  playable?: boolean;
  highlighted?: boolean;
}) {
  const bg = UNO_COLOR_HEX[card.color];
  const darkBg = UNO_DARK_HEX[card.color];
  const pip = cornerSymbol(card);
  const isAction = card.value === "skip" || card.value === "reverse" || card.value === "draw2" || card.value === "wild" || card.value === "wild4";
  const textColor = card.color === "yellow" ? "#FFFDF7" : "#FFFFFF";

  return (
    <View
      style={{
        width,
        height,
        borderRadius: 16,
        backgroundColor: "#FFFFFF",
        padding: 4,
        opacity: playable ? 1 : 0.48,
        shadowColor: highlighted ? bg : "#000000",
        shadowOffset: { width: 0, height: highlighted ? 8 : 5 },
        shadowOpacity: highlighted ? 0.65 : 0.42,
        shadowRadius: highlighted ? 14 : 8,
        elevation: highlighted ? 10 : 5,
      }}
    >
      <View
        style={{
          flex: 1,
          borderRadius: 12,
          backgroundColor: bg,
          borderBottomWidth: 3,
          borderBottomColor: darkBg,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {/* Subtle inner neon oval prism */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: width * 0.9,
            height: height * 0.56,
            borderRadius: 999,
            backgroundColor: "rgba(255, 255, 255, 0.16)",
            borderWidth: 2,
            borderColor: "rgba(255, 255, 255, 0.36)",
            transform: [{ rotate: "-26deg" }],
          }}
        />

        {/* Top-left & upside-down bottom-right corner indices */}
        <Text
          style={{
            position: "absolute",
            top: 4,
            left: 6,
            fontFamily: FONT_HEADING,
            fontSize: width >= 84 ? 13 : 11,
            fontWeight: "800",
            color: textColor,
            textShadowColor: "rgba(15, 22, 48, 0.55)",
            textShadowOffset: { width: 0, height: 1 },
            textShadowRadius: 2,
          }}
        >
          {pip}
        </Text>
        <Text
          style={{
            position: "absolute",
            bottom: 4,
            right: 6,
            fontFamily: FONT_HEADING,
            fontSize: width >= 84 ? 13 : 11,
            fontWeight: "800",
            color: textColor,
            transform: [{ rotate: "180deg" }],
            textShadowColor: "rgba(15, 22, 48, 0.55)",
            textShadowOffset: { width: 0, height: 1 },
            textShadowRadius: 2,
          }}
        >
          {pip}
        </Text>

        {/* Center icon or numeral */}
        {isAction ? (
          <View className="items-center">
            <ActionVectorIcon value={card.value} size={Math.round(width * 0.56)} />
            {card.value === "draw2" || card.value === "wild4" ? (
              <Text
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: width >= 84 ? 15 : 12,
                  fontWeight: "900",
                  color: "#FFFFFF",
                  marginTop: -2,
                  textShadowColor: "rgba(15, 22, 48, 0.7)",
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 3,
                }}
              >
                {card.value === "draw2" ? "+2" : "+4"}
              </Text>
            ) : null}
          </View>
        ) : (
          <View className="items-center">
            <Text
              style={{
                fontFamily: FONT_HEADING,
                fontSize: width >= 84 ? 38 : 30,
                fontWeight: "900",
                color: textColor,
                textShadowColor: "rgba(15, 22, 48, 0.45)",
                textShadowOffset: { width: 0, height: 2 },
                textShadowRadius: 4,
              }}
            >
              {card.value}
            </Text>
            {card.value === "6" || card.value === "9" ? (
              <View style={{ width: width >= 84 ? 18 : 13, height: 3, borderRadius: 99, backgroundColor: textColor, marginTop: -4 }} />
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}

/** Dark midnight card back with 16px corners, thick white border, and original 4-gem crest. */
export function UnoCardBack({ width = 48, height = 68 }: { width?: number; height?: number }) {
  return (
    <View
      style={{
        width,
        height,
        borderRadius: width >= 68 ? 16 : 11,
        backgroundColor: "#FFFFFF",
        padding: width >= 68 ? 4 : 3,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.42,
        shadowRadius: 7,
      }}
    >
      <View
        style={{
          flex: 1,
          borderRadius: width >= 68 ? 12 : 8,
          backgroundColor: "#141D42",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <Svg width={Math.round(width * 0.62)} height={Math.round(width * 0.62)} viewBox="0 0 36 36">
          <Polygon points="18,3 24,18 18,33 12,18" fill="rgba(255,255,255,0.14)" />
          <Circle cx={13} cy={13} r={5} fill={PALETTE.red} />
          <Circle cx={23} cy={13} r={5} fill={PALETTE.yellow} />
          <Circle cx={13} cy={23} r={5} fill={PALETTE.green} />
          <Circle cx={23} cy={23} r={5} fill={PALETTE.blue} />
        </Svg>
      </View>
    </View>
  );
}
