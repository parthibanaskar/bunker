import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Reanimated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Display } from "@/components/bunker/Display";
import { Text } from "@/components/ui/Text";
import { useBunker } from "@/lib/bunker";
import { tick } from "@/lib/haptics";
import { READABLE_WIDTH } from "@/lib/layout";
import { pausePianoMusic, startPianoMusic, stopPianoMusic } from "@/lib/piano-music";
import { palette } from "@/lib/theme";

export default function PianoRoom() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home } = useBunker();
  const win = useWindowDimensions();
  const width = Math.min(win.width, READABLE_WIDTH);
  const [playing, setPlaying] = useState(true);

  const noteFloat = useSharedValue(0);

  useEffect(() => {
    const ok = startPianoMusic();
    setPlaying(ok);
    return () => {
      stopPianoMusic();
    };
  }, []);

  useEffect(() => {
    if (!playing) {
      noteFloat.value = withTiming(0, { duration: 300 });
      return;
    }

    noteFloat.value = withRepeat(
      withTiming(1, { duration: 2800, easing: Easing.out(Easing.quad) }),
      -1,
      false,
    );
  }, [noteFloat, playing]);

  const togglePlay = () => {
    tick();
    if (playing) {
      pausePianoMusic();
      setPlaying(false);
    } else {
      const ok = startPianoMusic();
      setPlaying(ok);
    }
  };

  const leaveRoom = () => {
    stopPianoMusic();
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const notesStyle = useAnimatedStyle(() => {
    const p = noteFloat.value;
    const opacity = !playing ? 0.18 : p < 0.2 ? p * 5 : p > 0.8 ? (1 - p) * 5 : 1;
    return {
      opacity,
      transform: [{ translateY: -p * 36 }],
    };
  });

  const meName = home?.me.displayName || "You";
  const partnerName = home?.bunker?.partner?.displayName || "Partner";

  return (
    <View
      className="flex-1 items-center bg-background"
      style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }}
    >
      <View className="flex-1" style={{ width }}>
        {/* Header */}
        <View className="flex-row items-center justify-between px-margin pb-3">
          <Pressable
            accessibilityRole="button"
            onPress={leaveRoom}
            className="min-h-[40px] flex-row items-center gap-1 rounded-full px-3.5 py-1.5 active:opacity-75"
            style={{
              backgroundColor: "rgba(15, 16, 40, 0.75)",
              borderWidth: 1,
              borderColor: "rgba(233, 213, 255, 0.28)",
            }}
          >
            <Text className="text-[14px] text-foreground">← Room</Text>
          </Pressable>
          <Display className="text-[22px] leading-[28px]">Music Room</Display>
          <View style={{ width: 76 }} />
        </View>

        {/* Still Music Room Scene with floating notes */}
        <View className="flex-1 overflow-hidden">
          <Image
            source={require("../assets/music_room.jpg")}
            style={StyleSheet.absoluteFillObject}
            contentFit="cover"
            accessibilityLabel="Music room with an upright piano, guitars, record player, fairy lights, the boy playing piano, the girl watching beside him, and both cats"
          />
          <LinearGradient
            colors={["rgba(11, 13, 36, 0.45)", "transparent", "rgba(11, 13, 36, 0.5)", palette.dark.background]}
            locations={[0, 0.25, 0.8, 1]}
            style={StyleSheet.absoluteFillObject}
          />

          {/* Floating musical notes */}
          <Reanimated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                top: "20%",
                alignSelf: "center",
                flexDirection: "row",
                gap: 22,
              },
              notesStyle,
            ]}
          >
            <Text style={{ fontSize: 22, color: "#fde68a" }}>♪</Text>
            <Text style={{ fontSize: 24, color: "#c4b5fd" }}>♫</Text>
            <Text style={{ fontSize: 20, color: "#f9a8d4" }}>♪</Text>
          </Reanimated.View>

          <View style={{ position: "absolute", left: 0, right: 0, bottom: "5%", alignItems: "center" }}>
            <Text className="text-[13px] text-foreground/85">
              {meName} at the piano • {partnerName} watching beside him
            </Text>
          </View>
        </View>

        {/* Bottom Audio Control */}
        <View className="items-center px-margin pt-4">
          <Pressable
            accessibilityRole="button"
            onPress={togglePlay}
            className="min-h-[44px] flex-row items-center gap-2 rounded-full px-6 py-2.5 active:opacity-80"
            style={{
              backgroundColor: "rgba(15, 16, 40, 0.78)",
              borderWidth: 1,
              borderColor: "rgba(233, 213, 255, 0.35)",
            }}
          >
            <Text className="text-[15px]">{playing ? "❚❚" : "▶"}</Text>
            <Text className="text-[15px] font-medium text-foreground">
              {playing ? "Pause music" : "Play music"}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
