import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect, useRouter } from "expo-router";
import { type ReactNode, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Display } from "@/components/bunker/Display";
import { EntranceTransition } from "@/components/bunker/EntranceTransition";
import { Icon } from "@/components/bunker/Icon";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useBunker } from "@/lib/bunker";
import { playEntranceMusic, stopEntranceMusic } from "@/lib/entrance-music";
import { tick } from "@/lib/haptics";
import { signOut } from "@/lib/supabase-auth";
import { palette } from "@/lib/theme";
import { ago, ONLINE_WINDOW_MS } from "@/lib/time";

/** Lets rooms render only for someone signed in, after choosing a room and tapping Enter. */
export function Gate({ children }: { children: ReactNode }) {
  const {
    session,
    loading,
    failed,
    home,
    clockOffsetMs,
    entered,
    roomPicked,
    enterBunker,
    selectRoom,
    leaveRoom,
    refresh,
  } = useBunker();
  const router = useRouter();
  const [transitioning, setTransitioning] = useState(false);
  const [switchingRoomId, setSwitchingRoomId] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  if (loading) return <View className="flex-1 bg-background" />;
  if (!session) return <Redirect href="/welcome" />;
  if (!home) {
    return (
      <View className="flex-1 items-center justify-center gap-inset bg-background px-margin">
        <Text className="text-center text-muted-foreground">
          {failed ? "Couldn't reach your rooms. Check your connection and try again." : "Opening your rooms…"}
        </Text>
        {failed ? <Button onPress={() => refresh()}>Try again</Button> : null}
      </View>
    );
  }
  if (!home.bunker || !home.me.displayName) return <Redirect href="/pair" />;

  const bunkerTitle = home.bunker.name || "Bunker";

  if (transitioning) {
    return (
      <EntranceTransition
        bunkerName={bunkerTitle}
        durationMs={8000}
        onFinish={() => {
          stopEntranceMusic();
          setTransitioning(false);
          enterBunker();
        }}
      />
    );
  }

  // Step 1 on every app launch: Choose Room
  if (!roomPicked) {
    const rooms = home.rooms.length > 0
      ? home.rooms
      : [
          {
            id: home.bunker.id,
            name: home.bunker.name,
            inviteCode: home.bunker.inviteCode,
            createdAt: home.bunker.createdAt,
            partnerName: home.bunker.partner?.displayName ?? null,
            partnerLastSeenAt: home.bunker.partner?.lastSeenAt ?? null,
          },
        ];
    const nowMs = Date.now() + clockOffsetMs;

    return (
      <View className="flex-1 bg-background">
        <Image
          source={require("../../assets/enter-bg.jpg")}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition="bottom"
        />
        <LinearGradient
          colors={["rgba(11, 13, 36, 0.72)", "rgba(11, 13, 36, 0.88)", "rgba(11, 13, 36, 0.94)"]}
          style={StyleSheet.absoluteFill}
        />

        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 28,
            paddingHorizontal: 20,
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View className="w-full max-w-[380px] gap-5">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-1 min-w-0">
                <Text className="text-[12px] tracking-[1.2px] text-muted-foreground uppercase">
                  Signed in as {home.me.displayName}
                </Text>
                <Display className="mt-1 text-[32px] leading-[38px]">Choose a room</Display>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => void signOut()}
                className="shrink-0 rounded-full px-3.5 py-2 active:opacity-75"
                style={{
                  backgroundColor: "rgba(255,255,255,0.08)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.16)",
                }}
              >
                <Text className="text-[12px] font-semibold text-foreground">Log out</Text>
              </Pressable>
            </View>

            <View className="gap-3">
              {rooms.map((room) => {
                const lastMs = room.partnerLastSeenAt ? new Date(room.partnerLastSeenAt).getTime() : null;
                const isOnline = lastMs !== null && nowMs - lastMs <= ONLINE_WINDOW_MS;
                const statusLabel = lastMs !== null ? (isOnline ? "Online now" : `Last seen ${ago(lastMs, nowMs)}`) : null;
                const busy = switchingRoomId === room.id;

                return (
                  <Pressable
                    key={room.id}
                    accessibilityRole="button"
                    disabled={switchingRoomId !== null}
                    onPress={() => {
                      tick();
                      setSwitchingRoomId(room.id);
                      void selectRoom(room.id).finally(() => setSwitchingRoomId(null));
                    }}
                    className="rounded-[22px] p-4 active:scale-[0.98]"
                    style={{
                      backgroundColor: "rgba(21, 24, 58, 0.88)",
                      borderWidth: 1,
                      borderColor:
                        home.bunker?.id === room.id
                          ? "rgba(167, 139, 250, 0.55)"
                          : "rgba(255,255,255,0.14)",
                    }}
                  >
                    <View className="flex-row items-center justify-between gap-3">
                      <View className="flex-1 min-w-0">
                        <Text className="text-[18px] font-bold text-foreground" numberOfLines={1}>
                          {room.name || "Our Bunker"}
                        </Text>
                        <Text className="mt-1 text-[13px] text-muted-foreground" numberOfLines={1}>
                          {room.partnerName
                            ? `With ${room.partnerName}`
                            : `Waiting for partner • Code ${room.inviteCode}`}
                        </Text>
                        {statusLabel ? (
                          <View className="mt-1.5 flex-row items-center gap-1.5">
                            <View
                              style={{
                                width: 7,
                                height: 7,
                                borderRadius: 99,
                                backgroundColor: isOnline ? "#2dd4bf" : "#94a3b8",
                              }}
                            />
                            <Text
                              className="text-[11px]"
                              style={{ color: isOnline ? "#2dd4bf" : "#a6a3cc" }}
                            >
                              {statusLabel}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View
                        className="shrink-0 flex-row items-center gap-1.5 rounded-full px-3.5 py-2"
                        style={{ backgroundColor: "#7c4df0" }}
                      >
                        <Text className="text-[12px] font-bold text-white">
                          {busy ? "Opening…" : "Choose"}
                        </Text>
                        <Icon sf="chevron.right" size={13} color="#FFFFFF" />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                router.push("/pair?add=1");
              }}
              className="flex-row items-center justify-center gap-2 rounded-[18px] border border-dashed py-3.5 active:opacity-80"
              style={{ borderColor: "rgba(167, 139, 250, 0.48)", backgroundColor: "rgba(15, 16, 40, 0.6)" }}
            >
              <Icon sf="plus" size={16} color="#a78bfa" />
              <Text className="text-[14px] font-semibold text-foreground">
                Create or Join Another Room
              </Text>
            </Pressable>
          </View>

          <Text className="mt-6 text-center text-[11px] text-muted-foreground">
            All chats, diary pages, music &amp; game scores stay saved per room.
          </Text>
        </ScrollView>
      </View>
    );
  }

  // Step 2: Enter the chosen room
  if (!entered) {
    return (
      <View className="flex-1 bg-background">
        <Image
          source={require("../../assets/enter-bg.jpg")}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition="bottom"
          accessibilityLabel="A purple starry night sky over a quiet village with a black cat and a white cat sitting together"
        />
        <LinearGradient
          colors={["rgba(11, 13, 36, 0.35)", "rgba(11, 13, 36, 0.62)", "rgba(11, 13, 36, 0.25)"]}
          locations={[0, 0.48, 1]}
          style={StyleSheet.absoluteFill}
        />

        <View
          className="flex-1 items-center justify-center px-margin"
          style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}
        >
          <View className="w-full max-w-[340px] items-center">
            <Text className="text-center text-[13px] tracking-[1.5px] text-muted-foreground">
              Welcome back, {home.me.displayName}
            </Text>
            <Display className="mt-2 text-center text-[48px] leading-[56px]">{bunkerTitle}</Display>
            <Text className="mt-2 text-center text-[17px] leading-[24px] text-foreground/85">
              {home.bunker.partner
                ? `With ${home.bunker.partner.displayName}`
                : "Hello Dear, Come Near"}
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                playEntranceMusic(8_000);
                setTransitioning(true);
              }}
              className="mt-8 rounded-full px-11 py-3.5 active:scale-[0.98] active:opacity-80"
              style={{
                backgroundColor: "rgba(15, 16, 40, 0.55)",
                borderWidth: 1,
                borderColor: "rgba(233, 213, 255, 0.38)",
              }}
            >
              <Text
                className="text-center text-[15px] font-medium text-foreground"
                style={{ letterSpacing: 2.5 }}
              >
                ENTER
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                leaveRoom();
              }}
              className="mt-5 py-2 active:opacity-75"
            >
              <Text className="text-[13px] text-muted-foreground">← Choose another room</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return <>{children}</>;
}

const _keep = palette;
void _keep;
