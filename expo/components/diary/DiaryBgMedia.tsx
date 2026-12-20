import { useVideoPlayer, VideoView } from "expo-video";
import { View } from "react-native";

const DIARY_VIDEO_ASSET = require("../../assets/media/diary-bg.mp4");

/** Native Diary background playing the looping lofi rainy window video at 50% opacity. */
export function DiaryBgMedia() {
  const player = useVideoPlayer(DIARY_VIDEO_ASSET, (p) => {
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
          backgroundColor: "rgba(11, 13, 36, 0.34)",
        }}
      />
    </View>
  );
}
