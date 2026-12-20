import { useEffect, useRef } from "react";
import { View } from "react-native";

const BG_VIDEO_ASSET: unknown = require("../../assets/media/music-bg.mp4");

function resolveAssetUri(asset: unknown): string {
  if (typeof asset === "string") return asset;
  if (typeof asset === "object" && asset !== null) {
    if ("uri" in asset && typeof asset.uri === "string") return asset.uri;
    if ("default" in asset && typeof asset.default === "string") return asset.default;
  }
  return "";
}

/** Looping muted background video for the Music Player at 50% opacity. */
export function MusicBgVideo() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const src = resolveAssetUri(BG_VIDEO_ASSET);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = true;
    void el.play().catch(() => {});
  }, [src]);

  if (!src) return null;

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
      <video
        ref={videoRef}
        src={src}
        autoPlay
        loop
        muted
        playsInline
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity: 0.5,
          pointerEvents: "none",
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          backgroundColor: "rgba(11, 13, 36, 0.28)",
        }}
      />
    </View>
  );
}
