import { Image } from "expo-image";
import { View } from "react-native";

const DIARY_POSTER_ASSET = require("../../assets/media/diary-bg.jpg");

/** Native Diary background rendering the lofi rainy window backdrop at 50% opacity. */
export function DiaryBgMedia() {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        overflow: "hidden",
      }}
    >
      <Image
        source={DIARY_POSTER_ASSET}
        style={{ width: "100%", height: "100%", opacity: 0.5 }}
        contentFit="cover"
      />
      <View
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          backgroundColor: "rgba(11, 13, 36, 0.34)",
        }}
      />
    </View>
  );
}
