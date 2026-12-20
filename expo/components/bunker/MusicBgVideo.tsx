import { useVideoPlayer, VideoView } from "expo-video";
import { View } from "react-native";

const BG_VIDEO_ASSET = require("../../assets/media/music-bg.mp4");

/** Native Music Room background playing the looping lofi video at 50% opacity. */
export function MusicBgVideo() {
  const player = useVideoPlayer(BG_VIDEO_ASSET, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = "mixWithOthers";
    p.play();
  });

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
      <VideoView
        player={player}
        nativeControls={false}
        contentFit="cover"
        surfaceType="textureView"
        style={{ width: "100%", height: "100%", opacity: 0.5 }}
      />
      <View
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          backgroundColor: "rgba(11, 13, 36, 0.32)",
        }}
      />
    </View>
  );
}
