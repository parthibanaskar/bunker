import { Linking, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import type { JamState } from "@/lib/jam";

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

/** Native fallback for YouTube & Spotify Jam links. */
export function JamEmbed({ jam }: JamEmbedProps) {
  if (jam.provider === "youtube") {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${jam.id}`)}
        className="min-h-[44px] items-center justify-center rounded-full bg-primary px-5 py-2.5 active:opacity-80"
      >
        <Text className="text-[14px] font-semibold text-primary-foreground">Open in YouTube</Text>
      </Pressable>
    );
  }

  return (
    <View className="gap-3">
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
