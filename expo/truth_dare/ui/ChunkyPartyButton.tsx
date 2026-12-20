import { Pressable } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { Text } from "@/components/ui/Text";

import { TD_FONTS } from "../config/theme";

/** Chunky rounded nightlife button with glowing edge and press-down squash animation. */
export function ChunkyPartyButton({
  label,
  color,
  bottomColor,
  textColor = "#FFFFFF",
  glowColor,
  small,
  disabled,
  onPress,
}: {
  label: string;
  color: string;
  bottomColor: string;
  textColor?: string;
  glowColor?: string;
  small?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const press = useSharedValue(0);
  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: press.value * 3 },
      { scaleX: 1 + press.value * 0.024 },
      { scaleY: 1 - press.value * 0.045 },
    ],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={() => {
        press.value = withSpring(1, { damping: 14, stiffness: 320 });
      }}
      onPressOut={() => {
        press.value = withSpring(0, { damping: 12, stiffness: 260 });
      }}
      onPress={onPress}
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View
        style={[
          animStyle,
          {
            backgroundColor: color,
            borderRadius: small ? 16 : 22,
            borderBottomWidth: small ? 4 : 5,
            borderBottomColor: bottomColor,
            borderWidth: 1.5,
            borderColor: "rgba(255,255,255,0.28)",
            paddingHorizontal: small ? 16 : 24,
            paddingVertical: small ? 10 : 14,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: glowColor ?? color,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.48,
            shadowRadius: 14,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            fontFamily: TD_FONTS.heading,
            fontSize: small ? 13 : 17,
            fontWeight: "700",
            color: textColor,
            letterSpacing: 0.4,
            textAlign: "center",
          }}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}
