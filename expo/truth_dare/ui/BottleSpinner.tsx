import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";

import { Text } from "@/components/ui/Text";

import { type ModeThemeSpec, TD_FONTS } from "../config/theme";
import type { PartyPlayer } from "../game_logic/gameState";

/** Responsive radial Spin-the-Bottle party table scaling cleanly from 340px phones upward. */
export function BottleSpinner({
  theme,
  players,
  highlightedIndex,
  tableSize,
  bottleDeg,
  spinning,
  onSpinPress,
}: {
  theme: ModeThemeSpec;
  players: readonly PartyPlayer[];
  highlightedIndex: number | null;
  tableSize: number;
  bottleDeg: SharedValue<number>;
  spinning: boolean;
  onSpinPress: () => void;
}) {
  const radius = Math.max(106, tableSize * 0.37);
  const center = tableSize / 2;
  const chipSize = players.length > 8 ? 50 : 58;

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${bottleDeg.value}deg` }],
  }));

  return (
    <View
      style={{
        width: tableSize,
        height: tableSize,
        alignSelf: "center",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Felt Table Ring */}
      <View
        style={{
          position: "absolute",
          width: radius * 2,
          height: radius * 2,
          borderRadius: radius,
          borderWidth: 2,
          borderColor: `${theme.primary}44`,
          backgroundColor: `${theme.panel}`,
          shadowColor: theme.primary,
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.25,
          shadowRadius: 24,
        }}
      />

      {/* Inner Table Marker Circle */}
      <View
        style={{
          position: "absolute",
          width: radius * 1.15,
          height: radius * 1.15,
          borderRadius: radius,
          borderWidth: 1,
          borderStyle: "dashed",
          borderColor: "rgba(255,255,255,0.14)",
        }}
      />

      {/* Player Chips arranged around circumference */}
      {players.map((p, idx) => {
        const angle = (idx / Math.max(1, players.length)) * Math.PI * 2 - Math.PI / 2;
        const cx = center + Math.cos(angle) * radius;
        const cy = center + Math.sin(angle) * radius;
        const isActive = highlightedIndex === idx;

        return (
          <View
            key={p.id}
            style={{
              position: "absolute",
              left: cx - chipSize / 2,
              top: cy - chipSize / 2,
              width: chipSize,
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: chipSize - 8,
                height: chipSize - 8,
                borderRadius: 99,
                backgroundColor: isActive ? theme.primary : "#12132A",
                borderWidth: isActive ? 3 : 2,
                borderColor: isActive ? "#FFFFFF" : p.color,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: isActive ? theme.primary : "#000000",
                shadowOpacity: isActive ? 0.75 : 0.3,
                shadowRadius: isActive ? 14 : 5,
                transform: [{ scale: isActive ? 1.12 : 1 }],
              }}
            >
              <Text style={{ fontSize: players.length > 8 ? 18 : 22 }}>{p.avatar}</Text>
            </View>
            <View
              className="mt-0.5 rounded-full px-1.5 py-0.5"
              style={{
                backgroundColor: isActive ? theme.primary : "rgba(10, 10, 18, 0.88)",
                maxWidth: chipSize + 14,
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: TD_FONTS.heading,
                  fontSize: 10,
                  fontWeight: "700",
                  color: isActive && theme.id !== "dark" ? "#14123A" : "#FFFFFF",
                }}
              >
                {p.name}
              </Text>
            </View>
          </View>
        );
      })}

      {/* Rotating Neon Bottle in Center */}
      <Pressable
        onPress={onSpinPress}
        disabled={spinning}
        accessibilityRole="button"
        accessibilityLabel="Spin the bottle"
        style={{
          width: 96,
          height: 96,
          borderRadius: 48,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Animated.View style={spinStyle}>
          <Svg width={86} height={86} viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id="bottleGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={theme.primary} />
                <Stop offset="55%" stopColor={theme.secondary} />
                <Stop offset="100%" stopColor="#1B1B36" />
              </LinearGradient>
            </Defs>
            {/* Bottle Body pointing UP toward 12 o'clock (0 deg) */}
            <Path
              d="M44 10 L56 10 L56 26 L64 38 L64 82 Q64 90 56 90 L44 90 Q36 90 36 82 L36 38 L44 26 Z"
              fill="url(#bottleGrad)"
              stroke="#FFFFFF"
              strokeWidth={2.5}
            />
            {/* Neck highlight / pointer triangle */}
            <Circle cx={50} cy={14} r={3.5} fill="#FFFFFF" />
            <Path d="M46 28 L54 28" stroke="rgba(255,255,255,0.65)" strokeWidth={2} />
            <Circle cx={50} cy={58} r={10} fill="rgba(255,255,255,0.16)" />
          </Svg>
        </Animated.View>
      </Pressable>
    </View>
  );
}
