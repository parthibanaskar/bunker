import { Pressable, ScrollView, View } from "react-native";

import { Display } from "@/components/bunker/Display";
import { JamPlayer } from "@/components/bunker/JamPlayer";
import { MusicBgVideo } from "@/components/bunker/MusicBgVideo";
import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { useMusic } from "@/lib/music";
import { useTabPadding } from "@/lib/tab-padding";
import { AMBIENT_LEVELS, ambientSounds } from "@/lib/tracks";

const LEVEL_NAMES = ["Off", "Soft", "Cozy", "Full"] as const;

export default function MusicRoom() {
  const music = useMusic();
  const pad = useTabPadding();

  return (
    <View className="flex-1 bg-background">
      <MusicBgVideo />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 1080,
          alignSelf: "center",
          paddingTop: pad.paddingTop + 8,
          paddingBottom: pad.paddingBottom + 32,
        }}
      >
        <JamPlayer />

        <View className="px-margin pt-pause">
          <View
            className="gap-3 rounded-[18px] p-3.5"
            style={{
              backgroundColor: "rgba(11, 13, 36, 0.72)",
              borderWidth: 1,
              borderColor: "rgba(196, 181, 253, 0.2)",
            }}
          >
            <View className="gap-0.5">
              <Display medium className="text-[21px] leading-[26px]">
                Room sounds
              </Display>
              <Text className="text-[13px] text-foreground/80">
                Layer nature ambience under your music — synced for both of you.
              </Text>
            </View>

            <View className="flex-row flex-wrap gap-2.5">
              {ambientSounds.map((sound) => {
                const level = music.ambient[sound.id] ?? 0;
                const step = AMBIENT_LEVELS.reduce(
                  (best, l, i) => (Math.abs(l - level) < Math.abs(AMBIENT_LEVELS[best]! - level) ? i : best),
                  0,
                );
                const active = step > 0;
                const nextStep = (step + 1) % AMBIENT_LEVELS.length;
                const nextLevel = AMBIENT_LEVELS[nextStep] ?? 0;

                return (
                  <Pressable
                    key={sound.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${sound.title} (${LEVEL_NAMES[step] ?? "Off"})`}
                    disabled={!music.ready}
                    onPress={() => {
                      tick();
                      music.setAmbient(sound.id, nextLevel);
                    }}
                    className="min-w-[152px] flex-1 rounded-[16px] px-3.5 py-3 active:scale-[0.98] active:opacity-85"
                    style={{
                      backgroundColor: active ? "rgba(139, 92, 246, 0.24)" : "rgba(255, 255, 255, 0.05)",
                      borderWidth: 1,
                      borderColor: active ? "rgba(196, 181, 253, 0.52)" : "rgba(255, 255, 255, 0.1)",
                    }}
                  >
                    <View className="flex-row items-center justify-between gap-2">
                      <View className="flex-row items-center gap-2">
                        <Text className="text-[18px]">{sound.emoji}</Text>
                        <View>
                          <Text className="text-[14px] font-semibold text-foreground">{sound.title}</Text>
                          <Text className="text-[11px] text-foreground/70">{sound.vibe}</Text>
                        </View>
                      </View>
                    </View>

                    <View className="mt-2.5 flex-row items-center justify-between">
                      <Text className={active ? "text-[11px] font-medium text-accent" : "text-[11px] text-foreground/55"}>
                        {active ? LEVEL_NAMES[step] : "Tap to mix"}
                      </Text>
                      <View className="flex-row items-center gap-1">
                        {[1, 2, 3].map((dot) => (
                          <View
                            key={dot}
                            style={{
                              width: 7,
                              height: 7,
                              borderRadius: 999,
                              backgroundColor: dot <= step ? "#c4b5fd" : "rgba(255, 255, 255, 0.18)",
                            }}
                          />
                        ))}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
