import { useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";

import { Text } from "@/components/ui/Text";
import { liveJamSeconds, type JamState } from "@/lib/jam";
import { getSpotifyToken } from "@/lib/spotify-auth";

export type JamEmbedProps = {
  jam: JamState;
  clockOffsetMs: number;
  spotifyConnected?: boolean;
  onPlaybackChange: (isPlaying: boolean, positionMs: number) => void;
  onTogglePlay: () => void;
  onEnded?: () => void;
  onEmbedError?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onSeekBy?: (deltaMs: number) => void;
  onToggleLoop?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
};

function buildYoutubeHtml(videoId: string, startSec: number, autoplay: boolean): string {
  const safeId = videoId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<style>
  html, body, #player { margin: 0; padding: 0; width: 100%; height: 100%; background: #0b0d24; overflow: hidden; }
</style>
</head>
<body>
<div id="player"></div>
<script src="https://www.youtube.com/iframe_api"></script>
<script>
  var player;
  var playerReady = false;
  var desiredPlaying = ${autoplay ? "true" : "false"};
  function syncPlay(nextPlaying) {
    desiredPlaying = nextPlaying;
    if (player && playerReady) {
      if (nextPlaying) player.playVideo();
      else player.pauseVideo();
    }
  }
  function send(msg) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    }
  }
  function onYouTubeIframeAPIReady() {
    player = new YT.Player('player', {
      videoId: '${safeId}',
      playerVars: {
        autoplay: ${autoplay ? 1 : 0},
        playsinline: 1,
        controls: 1,
        rel: 0,
        modestbranding: 1,
        start: ${Math.max(0, Math.floor(startSec))}
      },
      events: {
        onReady: function(e) {
          playerReady = true;
          if (desiredPlaying) e.target.playVideo();
          else e.target.pauseVideo();
        },
        onStateChange: function(e) {
          var posMs = Math.round((e.target.getCurrentTime ? e.target.getCurrentTime() : 0) * 1000);
          if (e.data === 0) send({ type: 'ended' });
          else if (e.data === 1) send({ type: 'state', isPlaying: true, posMs: posMs });
          else if (e.data === 2) send({ type: 'state', isPlaying: false, posMs: posMs });
        },
        onError: function(e) {
          send({ type: 'error', code: e.data });
        }
      }
    });
  }
</script>
</body>
</html>`;
}

/** Native inline YouTube & Spotify player using WebView with synced playback controls. */
export function JamEmbed({
  jam,
  clockOffsetMs,
  spotifyConnected = false,
  onPlaybackChange,
  onTogglePlay,
  onEnded,
  onEmbedError,
  onPrev,
  onNext,
  onSeekBy,
  onToggleLoop,
  hasPrev = false,
  hasNext = false,
}: JamEmbedProps) {
  const webRef = useRef<WebView<object> | null>(null);
  const startSec = useMemo(() => liveJamSeconds(jam, clockOffsetMs), [jam.id, jam.provider]);
  const lastSyncedPosRef = useRef<number>(jam.positionMs);
  const prevTrackRef = useRef<string>(`${jam.provider}:${jam.id}`);
  const prevPlayingRef = useRef<boolean>(jam.isPlaying);
  const [spotifyConnectNote, setSpotifyConnectNote] = useState<string | null>(null);

  useEffect(() => {
    const trackKey = `${jam.provider}:${jam.id}`;
    if (trackKey !== prevTrackRef.current) {
      prevTrackRef.current = trackKey;
      prevPlayingRef.current = jam.isPlaying;
      lastSyncedPosRef.current = jam.positionMs;
      return;
    }

    if (jam.provider === "youtube" && webRef.current) {
      if (jam.isPlaying !== prevPlayingRef.current) {
        prevPlayingRef.current = jam.isPlaying;
        lastSyncedPosRef.current = jam.positionMs;
        const cmd = jam.isPlaying ? "syncPlay(true);" : "syncPlay(false);";
        webRef.current.injectJavaScript(`${cmd} true;`);
        return;
      }

      if (Math.abs(jam.positionMs - lastSyncedPosRef.current) >= 1500) {
        lastSyncedPosRef.current = jam.positionMs;
        const sec = Math.max(0, Math.floor(liveJamSeconds(jam, clockOffsetMs)));
        webRef.current.injectJavaScript(`player && player.seekTo && player.seekTo(${sec}, true); true;`);
      }
    }
  }, [clockOffsetMs, jam]);

  // Sync Spotify Premium playback via Spotify Connect Web API when a Spotify app device is active.
  useEffect(() => {
    if (jam.provider !== "spotify" || !spotifyConnected) {
      setSpotifyConnectNote(null);
      return;
    }
    let cancelled = false;
    void getSpotifyToken().then(async (token) => {
      if (!token || cancelled) return;
      const endpoint = jam.isPlaying
        ? "https://api.spotify.com/v1/me/player/play"
        : "https://api.spotify.com/v1/me/player/pause";
      const body = jam.isPlaying
        ? JSON.stringify({
            uris: [`spotify:${jam.kind}:${jam.id}`],
            position_ms: Math.max(0, Math.round(liveJamSeconds(jam, clockOffsetMs) * 1000)),
          })
        : undefined;
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body } : {}),
      }).catch(() => null);

      if (cancelled) return;
      if (res && res.ok) {
        setSpotifyConnectNote(jam.isPlaying ? "Streaming full track via Spotify App ✓" : "Paused on Spotify App");
        return;
      }

      // If no default active device, find the user's phone/active Spotify device and target it explicitly.
      if (res && res.status === 404 && jam.isPlaying) {
        const devRes = await fetch("https://api.spotify.com/v1/me/player/devices", {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null);
        const devJson: unknown = devRes && devRes.ok ? await devRes.json().catch(() => null) : null;
        const devs =
          typeof devJson === "object" && devJson !== null ? Reflect.get(devJson, "devices") : null;
        const firstDev = Array.isArray(devs) && devs.length > 0 ? devs[0] : null;
        const devId =
          typeof firstDev === "object" && firstDev !== null ? Reflect.get(firstDev, "id") : null;
        if (typeof devId === "string" && devId) {
          const retry = await fetch(`${endpoint}?device_id=${encodeURIComponent(devId)}`, {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body,
          }).catch(() => null);
          if (!cancelled && retry && retry.ok) {
            setSpotifyConnectNote("Streaming full track via Spotify App ✓");
            return;
          }
        }
        if (!cancelled) {
          setSpotifyConnectNote("Open Spotify app once to wake Premium Connect, or tap Play Full Audio below.");
        }
        return;
      }

      if (res && res.status === 403 && !cancelled) {
        setSpotifyConnectNote("Spotify returned 403: add both Spotify emails in Dashboard → User Management.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [clockOffsetMs, jam.id, jam.isPlaying, jam.kind, jam.provider, spotifyConnected]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const parsed: unknown = JSON.parse(event.nativeEvent.data);
      if (typeof parsed !== "object" || parsed === null) return;
      const msg = Object.fromEntries(Object.entries(parsed));
      if (msg["type"] === "ended") {
        onEnded?.();
      } else if (msg["type"] === "error") {
        onEmbedError?.();
      } else if (msg["type"] === "state" && typeof msg["isPlaying"] === "boolean") {
        const posMs = typeof msg["posMs"] === "number" ? msg["posMs"] : 0;
        if (msg["isPlaying"] !== jam.isPlaying) {
          onPlaybackChange(msg["isPlaying"], posMs);
        }
      }
    } catch {
      // Ignore malformed messages from embedded player.
    }
  };

  if (jam.provider === "youtube") {
    const html = buildYoutubeHtml(jam.id, startSec, jam.isPlaying);
    return (
      <View className="gap-3">
        <View
          className="overflow-hidden rounded-[16px]"
          style={{ height: 205, backgroundColor: "#0b0d24", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" }}
        >
          <WebView<object>
            ref={webRef}
            key={`yt-${jam.id}`}
            source={{ html, baseUrl: "https://bunker-rho-seven.vercel.app" }}
            originWhitelist={["*"]}
            javaScriptEnabled
            domStorageEnabled
            thirdPartyCookiesEnabled
            mixedContentMode="always"
            setSupportMultipleWindows={false}
            allowsInlineMediaPlayback
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            onMessage={handleMessage}
            style={{ flex: 1, backgroundColor: "#0b0d24" }}
          />
        </View>

        <View className="flex-row flex-wrap items-center justify-center gap-2">
          <Pressable
            accessibilityRole="button"
            disabled={!hasPrev}
            onPress={onPrev}
            className="rounded-full bg-secondary/75 px-3 py-2 active:opacity-75"
            style={{ opacity: hasPrev ? 1 : 0.4 }}
          >
            <Text className="text-[12px] font-semibold text-foreground">⏮ Prev</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => onSeekBy?.(-10_000)}
            className="rounded-full bg-secondary/75 px-3 py-2 active:opacity-75"
          >
            <Text className="text-[12px] font-semibold text-foreground">-10s</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onTogglePlay}
            className="min-w-[84px] items-center rounded-full bg-primary px-4 py-2 active:opacity-80"
          >
            <Text className="text-[13px] font-bold text-primary-foreground">
              {jam.isPlaying ? "Pause" : "Play"}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => onSeekBy?.(10_000)}
            className="rounded-full bg-secondary/75 px-3 py-2 active:opacity-75"
          >
            <Text className="text-[12px] font-semibold text-foreground">+10s</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!hasNext}
            onPress={onNext}
            className="rounded-full bg-secondary/75 px-3 py-2 active:opacity-75"
            style={{ opacity: hasNext ? 1 : 0.4 }}
          >
            <Text className="text-[12px] font-semibold text-foreground">Next ⏭</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onToggleLoop}
            className="rounded-full px-3 py-2 active:opacity-75"
            style={{
              backgroundColor: jam.loop ? "rgba(167, 139, 250, 0.3)" : "rgba(255,255,255,0.08)",
              borderWidth: 1,
              borderColor: jam.loop ? "#a78bfa" : "rgba(255,255,255,0.14)",
            }}
          >
            <Text className="text-[12px] font-semibold text-foreground">🔁 {jam.loop ? "On" : "Off"}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // Spotify inline mobile embed + Play/Pause, Prev, Next & Open in Spotify controls
  const embedUri = `https://open.spotify.com/embed/${jam.kind}/${jam.id}?utm_source=generator&theme=0`;
  return (
    <View className="gap-3">
      <View
        className="overflow-hidden rounded-[16px]"
        style={{ height: 156, backgroundColor: "#0b0d24", borderWidth: 1, borderColor: "rgba(52, 211, 153, 0.32)" }}
      >
        <WebView
          key={`sp-${jam.kind}-${jam.id}`}
          source={{ uri: embedUri }}
          originWhitelist={["*"]}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          style={{ flex: 1, backgroundColor: "#0b0d24" }}
        />
      </View>

      <View className="flex-row flex-wrap items-center justify-center gap-2">
        <Pressable
          accessibilityRole="button"
          disabled={!hasPrev}
          onPress={onPrev}
          className="rounded-full bg-secondary/75 px-3 py-2 active:opacity-75"
          style={{ opacity: hasPrev ? 1 : 0.4 }}
        >
          <Text className="text-[12px] font-semibold text-foreground">⏮ Prev</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onTogglePlay}
          className="min-w-[84px] items-center rounded-full bg-primary px-4 py-2 active:opacity-80"
        >
          <Text className="text-[13px] font-bold text-primary-foreground">
            {jam.isPlaying ? "Pause" : "Play"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={!hasNext}
          onPress={onNext}
          className="rounded-full bg-secondary/75 px-3 py-2 active:opacity-75"
          style={{ opacity: hasNext ? 1 : 0.4 }}
        >
          <Text className="text-[12px] font-semibold text-foreground">Next ⏭</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => void Linking.openURL(`https://open.spotify.com/${jam.kind}/${jam.id}`)}
          className="rounded-full bg-secondary px-4 py-2 active:opacity-80"
        >
          <Text className="text-[12px] font-medium text-foreground">Open in Spotify</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onEmbedError}
          className="rounded-full bg-secondary/75 px-3.5 py-2 active:opacity-80"
        >
          <Text className="text-[12px] font-semibold text-accent">▶ Play Full Audio</Text>
        </Pressable>
      </View>
      {spotifyConnectNote ? (
        <Text className="text-center text-[11px] text-foreground/75">{spotifyConnectNote}</Text>
      ) : null}
    </View>
  );
}
