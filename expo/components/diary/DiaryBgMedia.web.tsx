import { useEffect, useRef } from "react";
import { View } from "react-native";

const BG_VIDEO_ASSET: unknown = require("../../assets/media/diary-bg.mp4");
const BG_POSTER_ASSET: unknown = require("../../assets/media/diary-bg.jpg");

function resolveAssetUri(asset: unknown): string {
  if (typeof asset === "string") return asset;
  if (typeof asset === "object" && asset !== null) {
    if ("uri" in asset && typeof asset.uri === "string") return asset.uri;
    if ("default" in asset && typeof asset.default === "string") return asset.default;
  }
  return "";
}

/** Web Diary background rendering the looping lofi rainy window video at 50% opacity. */
export function DiaryBgMedia() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const src = resolveAssetUri(BG_VIDEO_ASSET);
  const poster = resolveAssetUri(BG_POSTER_ASSET);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = true;
    el.defaultMuted = true;
    el.loop = true;
    el.playsInline = true;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === "function") {
      void playPromise.catch(() => {
        // Ignore browser autoplay gating until user interacts.
      });
    }
  }, [src]);

  if (!src && !poster) return null;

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
      {src ? (
        <video
          ref={videoRef}
          src={src}
          poster={poster || undefined}
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: 0.5,
            pointerEvents: "none",
          }}
        />
      ) : (
        <img
          src={poster}
          alt=""
          aria-hidden="true"
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: 0.5,
            pointerEvents: "none",
          }}
        />
      )}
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
