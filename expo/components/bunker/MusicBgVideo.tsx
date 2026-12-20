import { Image } from "expo-image";
import { View } from "react-native";

const MUSIC_BG_ASSET = require("../../assets/music_room.jpg");

/** Native Music Room background rendering the music room illustration at 50% opacity. */
export function MusicBgVideo() {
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
        source={MUSIC_BG_ASSET}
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
          backgroundColor: "rgba(11, 13, 36, 0.36)",
        }}
      />
    </View>
  );
}
