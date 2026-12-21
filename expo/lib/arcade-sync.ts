import { useCallback, useEffect, useRef } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useBunker } from "@/lib/bunker";

export type ArcadeGameId = "pool" | "carrom" | "uno";

/**
 * Real-time 2-player Supabase Broadcast channel for synced Bunker arcade matches.
 * Allows both partners in the same room to play Pool, Carrom, and UNO together live.
 */
export type ArcadePayload = Record<string, unknown>;

/**
 * Real-time 2-player Supabase Broadcast channel for synced Bunker arcade matches.
 * Allows both partners in the same room to play Pool, Carrom, and UNO together live.
 */
export function useArcadeSync(
  game: ArcadeGameId,
  enabled: boolean,
  onReceive: (payload: ArcadePayload, fromId: string) => void,
  onRequestState?: () => ArcadePayload | null,
): (payload: ArcadePayload) => void {
  const { session, home } = useBunker();
  const userId = session?.user.id ?? null;
  const bunkerId = home?.bunker?.id ?? null;

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const onReceiveRef = useRef(onReceive);
  onReceiveRef.current = onReceive;
  const onRequestRef = useRef(onRequestState);
  onRequestRef.current = onRequestState;

  useEffect(() => {
    if (!enabled || !bunkerId || !userId) {
      channelRef.current = null;
      return;
    }

    const channel = supabase.channel(`bunker-arcade:${bunkerId}:${game}`);
    channel
      .on("broadcast", { event: "arcade_state" }, (msg) => {
        if (typeof msg.payload !== "object" || msg.payload === null) return;
        const raw = Object.fromEntries(Object.entries(msg.payload));
        if (raw["fromId"] === userId) return;
        const fromId = typeof raw["fromId"] === "string" ? raw["fromId"] : "";
        onReceiveRef.current(raw, fromId);
      })
      .on("broadcast", { event: "arcade_request" }, (msg) => {
        if (typeof msg.payload !== "object" || msg.payload === null) return;
        const raw = Object.fromEntries(Object.entries(msg.payload));
        if (raw["fromId"] === userId) return;
        const snapshot = onRequestRef.current?.();
        if (snapshot) {
          void channel.send({
            type: "broadcast",
            event: "arcade_state",
            payload: { ...snapshot, fromId: userId },
          });
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void channel.send({
            type: "broadcast",
            event: "arcade_request",
            payload: { fromId: userId },
          });
        }
      });

    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [bunkerId, enabled, game, userId]);

  return useCallback(
    (payload: ArcadePayload) => {
      if (!channelRef.current || !userId) return;
      void channelRef.current.send({
        type: "broadcast",
        event: "arcade_state",
        payload: { ...payload, fromId: userId },
      });
    },
    [userId],
  );
}
