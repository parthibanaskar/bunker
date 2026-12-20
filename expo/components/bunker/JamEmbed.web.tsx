import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { Linking, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { type JamState, liveJamSeconds } from "@/lib/jam";
import { getSpotifyToken } from "@/lib/spotify-auth";

import type { JamEmbedProps } from "./JamEmbed";

type YTPlayerInstance = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  loadVideoById(videoId: string, startSeconds?: number): void;
  destroy(): void;
};

type SpotifyPlaybackState = {
  paused: boolean;
  position: number;
  duration: number;
  track_window?: {
    current_track?: { uri?: string };
  };
};

type SpotifyPlayerInstance = {
  connect(): Promise<boolean>;
  disconnect(): void;
  pause?: () => Promise<void>;
  resume?: () => Promise<void>;
  setVolume?: (volume: number) => Promise<void>;
  activateElement?: () => Promise<void>;
  addListener(event: "ready" | "not_ready", cb: (data: { device_id: string }) => void): void;
  addListener(event: "autoplay_failed", cb: () => void): void;
  addListener(event: "player_state_changed", cb: (state: SpotifyPlaybackState | null) => void): void;
  addListener(
    event: "initialization_error" | "authentication_error" | "account_error" | "playback_error",
    cb: (data: { message: string }) => void,
  ): void;
};

type WindowWithPlayers = Window & {
  YT?: {
    Player?: new (
      el: string | HTMLElement,
      opts: {
        videoId: string;
        height?: string | number;
        width?: string | number;
        playerVars?: Record<string, number | string>;
        events?: {
          onReady?: () => void;
          onStateChange?: (e: { data: number }) => void;
          onError?: (e: { data: number }) => void;
        };
      },
    ) => YTPlayerInstance;
  };
  onYouTubeIframeAPIReady?: () => void;
  Spotify?: {
    Player?: new (opts: {
      name: string;
      getOAuthToken: (cb: (token: string) => void) => void;
      volume?: number;
    }) => SpotifyPlayerInstance;
  };
  onSpotifyWebPlaybackSDKReady?: () => void;
};

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Web YouTube IFrame & Spotify Web Playback SDK player synced with JamState. */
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
  hasNext,
}: JamEmbedProps) {
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const loadedVideoRef = useRef<string | null>(null);

  const spPlayerRef = useRef<SpotifyPlayerInstance | null>(null);
  const [spDeviceId, setSpDeviceId] = useState<string | null>(null);
  const spLoadedUriRef = useRef<string | null>(null);
  const spEndedGuardRef = useRef(false);

  const suppressRef = useRef(false);
  const jamRef = useRef(jam);
  jamRef.current = jam;
  const offsetRef = useRef(clockOffsetMs);
  offsetRef.current = clockOffsetMs;
  const onChangeRef = useRef(onPlaybackChange);
  onChangeRef.current = onPlaybackChange;
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;
  const onEmbedErrorRef = useRef(onEmbedError);
  onEmbedErrorRef.current = onEmbedError;

  const [progress, setProgress] = useState({ current: 0, duration: 0 });
  const [spStatus, setSpStatus] = useState<string | null>(null);

  // YouTube IFrame Player lifecycle & sync
  useEffect(() => {
    const destroyYt = () => {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore destroy errors.
        }
        ytPlayerRef.current = null;
      }
      ytReadyRef.current = false;
      loadedVideoRef.current = null;
      if (ytHostRef.current) {
        ytHostRef.current.innerHTML = "";
      }
    };

    if (jam.provider !== "youtube") {
      destroyYt();
      return;
    }

    const w = window as WindowWithPlayers;
    const targetSec = liveJamSeconds(jam, Date.now() + offsetRef.current);

    const syncPlayer = () => {
      const player = ytPlayerRef.current;
      if (!player || !ytReadyRef.current) return;
      suppressRef.current = true;
      try {
        if (loadedVideoRef.current !== jam.id) {
          loadedVideoRef.current = jam.id;
          player.loadVideoById(jam.id, targetSec);
        } else {
          const diff = Math.abs(player.getCurrentTime() - targetSec);
          if (diff > 1.2) player.seekTo(targetSec, true);
        }
        if (jam.isPlaying) player.playVideo();
        else player.pauseVideo();
      } catch {
        // Ignore transient YT iframe state errors while mounting/unmounting.
      }
      setTimeout(() => {
        suppressRef.current = false;
      }, 450);
    };

    const createPlayer = () => {
      const YT = w.YT;
      const host = ytHostRef.current;
      if (!YT?.Player || !host) return;
      if (ytPlayerRef.current) {
        syncPlayer();
        return;
      }
      const mount = document.createElement("div");
      mount.style.width = "100%";
      mount.style.height = "100%";
      host.innerHTML = "";
      host.appendChild(mount);

      loadedVideoRef.current = jam.id;
      ytReadyRef.current = false;
      ytPlayerRef.current = new YT.Player(mount, {
        videoId: jam.id,
        width: "100%",
        height: "100%",
        playerVars: {
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
        },
        events: {
          onReady: () => {
            ytReadyRef.current = true;
            const iframe = host.querySelector("iframe");
            if (iframe) {
              iframe.style.width = "100%";
              iframe.style.height = "100%";
              iframe.style.border = "0";
              iframe.style.display = "block";
            }
            syncPlayer();
          },
          onError: () => {
            // Uploader/label disabled embedding or video unavailable; let JamPlayer try an embeddable upload.
            onEmbedErrorRef.current?.();
          },
          onStateChange: (e: { data: number }) => {
            if (suppressRef.current) return;
            const cur = jamRef.current;
            const p = ytPlayerRef.current;
            if (cur.provider !== "youtube" || !p) return;
            try {
              if (e.data === 0) {
                onEndedRef.current?.();
              } else if (e.data === 1 && !cur.isPlaying) {
                onChangeRef.current(true, Math.round(p.getCurrentTime() * 1000));
              } else if (e.data === 2 && cur.isPlaying) {
                onChangeRef.current(false, Math.round(p.getCurrentTime() * 1000));
              }
            } catch {
              // Ignore YT iframe read errors during teardown.
            }
          },
        },
      });
    };

    if (w.YT?.Player) {
      createPlayer();
    } else {
      w.onYouTubeIframeAPIReady = () => createPlayer();
      if (!document.getElementById("yt-iframe-api")) {
        const tag = document.createElement("script");
        tag.id = "yt-iframe-api";
        tag.src = "https://www.youtube.com/iframe_api";
        tag.async = true;
        document.head.appendChild(tag);
      }
    }

    return () => {
      if (jamRef.current.provider !== "youtube") {
        destroyYt();
      }
    };
  }, [jam]);

  // Spotify Web Playback SDK initialization when connected
  useEffect(() => {
    if (!spotifyConnected) {
      spPlayerRef.current?.disconnect();
      spPlayerRef.current = null;
      setSpDeviceId(null);
      return;
    }

    const w = window as WindowWithPlayers;
    const initSpotify = () => {
      if (spPlayerRef.current || !w.Spotify?.Player) return;
      const player = new w.Spotify.Player({
        name: "Bunker",
        getOAuthToken: (cb) => {
          void getSpotifyToken().then((t) => {
            if (t) cb(t);
          });
        },
        volume: 0.85,
      });
      player.addListener("ready", ({ device_id }) => {
        setSpDeviceId(device_id);
        setSpStatus(null);
        void player.activateElement?.().catch(() => {});
        void getSpotifyToken().then((token) => {
          if (!token) return;
          return fetch("https://api.spotify.com/v1/me/player", {
            method: "PUT",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ device_ids: [device_id], play: false }),
          });
        });
      });
      player.addListener("not_ready", () => {
        setSpDeviceId(null);
      });
      player.addListener("autoplay_failed", () => {
        setSpStatus("Browser blocked audio — tap ▶ Play to start sound.");
      });
      for (const errEv of ["initialization_error", "authentication_error", "account_error", "playback_error"] as const) {
        player.addListener(errEv, ({ message }) => {
          setSpStatus(message);
        });
      }
      player.addListener("player_state_changed", (state) => {
        if (!state) return;
        const curSec = state.position / 1000;
        const durSec = state.duration / 1000;
        setProgress({ current: curSec, duration: durSec });
        if (state.paused && state.position === 0 && durSec > 0 && !spEndedGuardRef.current) {
          spEndedGuardRef.current = true;
          onEndedRef.current?.();
          setTimeout(() => {
            spEndedGuardRef.current = false;
          }, 1200);
        }
      });
      void player.connect().then((ok) => {
        if (!ok) {
          setSpStatus("Spotify Web Player failed to connect (enable Protected Content in Chrome or open Spotify app).");
        }
      });
      spPlayerRef.current = player;
    };

    if (w.Spotify?.Player) {
      initSpotify();
    } else {
      w.onSpotifyWebPlaybackSDKReady = () => initSpotify();
      if (!document.getElementById("spotify-sdk")) {
        const tag = document.createElement("script");
        tag.id = "spotify-sdk";
        tag.src = "https://sdk.scdn.co/spotify-player.js";
        tag.async = true;
        document.head.appendChild(tag);
      }
      const poll = setInterval(() => {
        if (w.Spotify?.Player) {
          clearInterval(poll);
          initSpotify();
        }
      }, 300);
      return () => {
        clearInterval(poll);
        spPlayerRef.current?.disconnect();
        spPlayerRef.current = null;
        setSpDeviceId(null);
      };
    }
    return () => {
      spPlayerRef.current?.disconnect();
      spPlayerRef.current = null;
      setSpDeviceId(null);
    };
  }, [spotifyConnected]);

  // Sync Spotify Web Playback state when `jam` or `spDeviceId` changes (and pause Spotify when switching to YouTube!)
  useEffect(() => {
    if (jam.provider === "spotify" && spotifyConnected && !spDeviceId) {
      setSpStatus("Connecting Spotify player…");
      return;
    }
    if (!spotifyConnected || !spDeviceId) return;
    if (jam.provider !== "spotify") {
      spLoadedUriRef.current = null;
      void spPlayerRef.current?.pause?.().catch(() => {});
      void getSpotifyToken().then((token) => {
        if (!token) return;
        return fetch(`https://api.spotify.com/v1/me/player/pause?device_id=${spDeviceId}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      });
      return;
    }

    const uri = `spotify:${jam.kind}:${jam.id}`;
    const targetMs = Math.round(liveJamSeconds(jam, Date.now() + offsetRef.current) * 1000);

    void getSpotifyToken().then(async (token) => {
      if (!token) return;
      void spPlayerRef.current?.activateElement?.().catch(() => {});
      if (jam.isPlaying) {
        const isTrack = jam.kind === "track";
        const body =
          spLoadedUriRef.current !== uri
            ? isTrack
              ? { uris: [uri], position_ms: targetMs }
              : { context_uri: uri, position_ms: targetMs }
            : undefined;
        spLoadedUriRef.current = uri;

        const playAttempt = async (deviceId: string) => {
          if (body) {
            return fetch(`https://api.spotify.com/v1/me/player/play?device_id=${deviceId}`, {
              method: "PUT",
              headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
              body: JSON.stringify(body),
            });
          }
          await fetch(`https://api.spotify.com/v1/me/player/seek?position_ms=${targetMs}&device_id=${deviceId}`, {
            method: "PUT",
            headers: { Authorization: `Bearer ${token}` },
          });
          return fetch(`https://api.spotify.com/v1/me/player/play?device_id=${deviceId}`, {
            method: "PUT",
            headers: { Authorization: `Bearer ${token}` },
          });
        };

        let res = await playAttempt(spDeviceId);
        let activeLabel: string | null = null;

        if (res.status === 404) {
          // Transfer playback to this browser device, wait briefly for Spotify Connect to register it, then retry.
          await fetch("https://api.spotify.com/v1/me/player", {
            method: "PUT",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ device_ids: [spDeviceId], play: false }),
          });
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 450);
          });
          res = await playAttempt(spDeviceId);
        }

        if (res.status === 404) {
          // Look up live Spotify Connect devices (e.g. refreshed Bunker device or open Spotify app).
          const devRes = await fetch("https://api.spotify.com/v1/me/player/devices", {
            headers: { Authorization: `Bearer ${token}` },
          }).catch(() => null);
          const devData = devRes?.ok
            ? ((await devRes.json().catch(() => null)) as {
                devices?: { id?: string; name?: string; is_active?: boolean }[];
              } | null)
            : null;
          const devices = devData?.devices?.filter((d): d is { id: string; name?: string; is_active?: boolean } => Boolean(d.id)) ?? [];
          const picked =
            devices.find((d) => d.name === "Bunker") ??
            devices.find((d) => d.is_active) ??
            devices[0];
          if (picked) {
            if (picked.name === "Bunker") {
              setSpDeviceId(picked.id);
            } else {
              activeLabel = picked.name ? `Playing on ${picked.name}` : null;
            }
            await fetch("https://api.spotify.com/v1/me/player", {
              method: "PUT",
              headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
              body: JSON.stringify({ device_ids: [picked.id], play: false }),
            });
            await new Promise<void>((resolve) => {
              setTimeout(resolve, 300);
            });
            res = await playAttempt(picked.id);
          }
        }

        if (!res.ok) {
          if (res.status === 404) {
            void spPlayerRef.current?.connect().catch(() => false);
            setSpStatus("Spotify device disconnected — tap Play again or open Spotify app.");
          } else {
            const errText = await res.text().catch(() => "");
            setSpStatus(`Spotify playback error (${res.status}): ${errText || "Premium required"}`);
          }
        } else {
          setSpStatus(activeLabel);
          void spPlayerRef.current?.setVolume?.(0.9).catch(() => {});
        }
      } else {
        await fetch(`https://api.spotify.com/v1/me/player/pause?device_id=${spDeviceId}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    });
  }, [jam, spDeviceId, spotifyConnected]);

  // Live progress timer
  useEffect(() => {
    if (jam.provider === "youtube") {
      const id = setInterval(() => {
        const p = ytPlayerRef.current;
        if (!p || !ytReadyRef.current) return;
        try {
          if (typeof p.getCurrentTime === "function" && typeof p.getDuration === "function") {
            setProgress({ current: p.getCurrentTime() || 0, duration: p.getDuration() || 0 });
          }
        } catch {
          // Ignore YT iframe read errors during teardown.
        }
      }, 500);
      return () => clearInterval(id);
    }
    if (jam.provider === "spotify" && spotifyConnected && jam.isPlaying) {
      const id = setInterval(() => {
        setProgress((prev) => ({
          ...prev,
          current: prev.duration > 0 ? Math.min(prev.duration, prev.current + 0.5) : prev.current + 0.5,
        }));
      }, 500);
      return () => clearInterval(id);
    }
  }, [jam.isPlaying, jam.provider, spotifyConnected]);

  const ratio = progress.duration > 0 ? Math.min(1, progress.current / progress.duration) : 0;

  const handleSeekBarClick = (clientX: number, rect: DOMRect) => {
    if (progress.duration <= 0) return;
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const targetMs = Math.round(pct * progress.duration * 1000);
    setProgress((prev) => ({ ...prev, current: targetMs / 1000 }));
    if (jam.provider === "youtube") {
      try {
        ytPlayerRef.current?.seekTo(targetMs / 1000, true);
      } catch {
        // Ignore transient YT seek errors.
      }
    } else if (spotifyConnected && spDeviceId) {
      void spPlayerRef.current?.activateElement?.().catch(() => {});
      void getSpotifyToken().then((token) => {
        if (!token) return;
        return fetch(`https://api.spotify.com/v1/me/player/seek?position_ms=${targetMs}&device_id=${spDeviceId}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      });
    }
    onChangeRef.current(jam.isPlaying, targetMs);
  };

  const transportBar = (
    <>
      <View className="gap-1">
        <div
          role="slider"
          aria-label="Seek track position"
          aria-valuemin={0}
          aria-valuemax={Math.round(progress.duration)}
          aria-valuenow={Math.round(progress.current)}
          onClick={(e) => handleSeekBarClick(e.clientX, e.currentTarget.getBoundingClientRect())}
          style={{
            height: 20,
            display: "flex",
            alignItems: "center",
            cursor: progress.duration > 0 ? "pointer" : "default",
            position: "relative",
          }}
        >
          <View style={{ width: "100%", height: 6, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.16)", overflow: "hidden" }}>
            <View style={{ width: `${Math.round(ratio * 100)}%`, height: "100%", backgroundColor: "#a78bfa" }} />
          </View>
          {progress.duration > 0 ? (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: `${Math.round(ratio * 100)}%`,
                marginLeft: -6,
                width: 12,
                height: 12,
                borderRadius: 999,
                backgroundColor: "#e9d5ff",
                borderWidth: 2,
                borderColor: "#8b5cf6",
              }}
            />
          ) : null}
        </div>
        <View className="flex-row justify-between">
          <Text className="text-[11px] text-muted-foreground">{formatSec(progress.current)}</Text>
          <Text className="text-[11px] text-muted-foreground">{formatSec(progress.duration)}</Text>
        </View>
      </View>

      <View className="flex-row flex-wrap items-center justify-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous or restart"
          onPress={onPrev}
          className="min-h-[40px] items-center justify-center rounded-full bg-secondary px-3.5 py-2 active:opacity-80"
        >
          <Text className="text-[13px] font-medium text-foreground">⏮</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Rewind 10 seconds"
          onPress={() => onSeekBy?.(-10_000)}
          className="min-h-[40px] items-center justify-center rounded-full bg-secondary px-3.5 py-2 active:opacity-80"
        >
          <Text className="text-[12px] font-medium text-foreground">-10s</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={jam.isPlaying ? "Pause for both" : "Play for both"}
          onPress={() => {
            void spPlayerRef.current?.activateElement?.().catch(() => {});
            void spPlayerRef.current?.setVolume?.(0.9).catch(() => {});
            if (!jam.isPlaying) {
              void spPlayerRef.current?.resume?.().catch(() => {});
            }
            onTogglePlay();
          }}
          className="min-h-[44px] items-center justify-center rounded-full bg-primary px-5 py-2 active:opacity-80"
        >
          <Text className="text-[14px] font-semibold text-primary-foreground">
            {jam.isPlaying ? "❚❚ Pause" : "▶ Play"}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Forward 10 seconds"
          onPress={() => onSeekBy?.(10_000)}
          className="min-h-[40px] items-center justify-center rounded-full bg-secondary px-3.5 py-2 active:opacity-80"
        >
          <Text className="text-[12px] font-medium text-foreground">+10s</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next song"
          disabled={!hasNext}
          onPress={onNext}
          className={`min-h-[40px] items-center justify-center rounded-full bg-secondary px-3.5 py-2 active:opacity-80 ${!hasNext ? "opacity-40" : ""}`}
        >
          <Text className="text-[13px] font-medium text-foreground">⏭</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Toggle loop"
          onPress={onToggleLoop}
          className={`min-h-[40px] items-center justify-center rounded-full px-3.5 py-2 active:opacity-80 ${jam.loop ? "bg-primary/40 border border-accent" : "bg-secondary"}`}
        >
          <Text className="text-[13px] font-medium text-foreground">🔁</Text>
        </Pressable>
      </View>
    </>
  );

  if (jam.provider === "youtube") {
    return (
      <View key="youtube" className="gap-3">
        <View style={{ width: "100%", height: 200, borderRadius: 12, overflow: "hidden", backgroundColor: "#000" }}>
          <div ref={ytHostRef} style={{ width: "100%", height: "100%" }} />
        </View>
        {transportBar}
      </View>
    );
  }

  if (spotifyConnected) {
    return (
      <View key="spotify-sdk" className="gap-3">
        <View className="flex-row items-center gap-3 rounded-[12px] p-2" style={{ backgroundColor: "rgba(0,0,0,0.28)" }}>
          {jam.thumbnail ? (
            <Image source={{ uri: jam.thumbnail }} style={{ width: 64, height: 64, borderRadius: 8 }} contentFit="cover" />
          ) : null}
          <View className="flex-1">
            <Text className="text-[15px] font-semibold text-foreground" numberOfLines={1}>
              {jam.title}
            </Text>
            <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
              {jam.artist}
            </Text>
            {spStatus ? <Text className="mt-0.5 text-[11px] text-accent">{spStatus}</Text> : null}
          </View>
        </View>
        {transportBar}
      </View>
    );
  }

  return (
    <View key="spotify-embed" className="gap-3">
      <iframe
        title="Spotify Jam"
        src={`https://open.spotify.com/embed/${jam.kind}/${jam.id}?theme=0`}
        width="100%"
        height="152"
        frameBorder="0"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        style={{ borderRadius: 12 }}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => Linking.openURL(`https://open.spotify.com/${jam.kind}/${jam.id}`)}
        className="min-h-[44px] items-center justify-center rounded-full bg-secondary px-5 py-2.5 active:opacity-80"
      >
        <Text className="text-[14px] font-medium text-foreground">Open in Spotify</Text>
      </Pressable>
    </View>
  );
}
