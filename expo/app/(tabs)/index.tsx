import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";

import { Display } from "@/components/bunker/Display";
import { Icon } from "@/components/bunker/Icon";
import { PressScale } from "@/components/bunker/PressScale";
import { Room } from "@/components/bunker/Room";
import { Text } from "@/components/ui/Text";
import { listMessages, type ListMessagesOutput, updateBunker } from "@/lib/api.gen";
import { useBunker, useDoorbell } from "@/lib/bunker";
import { catalog, type DecorItem, type DecorKind, decorKinds, dropSpot, starterDecor } from "@/lib/decor";
import { tick } from "@/lib/haptics";
import { READABLE_WIDTH } from "@/lib/layout";
import { startPianoMusic } from "@/lib/piano-music";
import { useTabPadding } from "@/lib/tab-padding";
import { useThemeColors } from "@/lib/theme";
import { ago, ONLINE_WINDOW_MS } from "@/lib/time";
import { cn } from "@/lib/utils";

type Message = ListMessagesOutput["messages"][number];

function formatTogether(elapsedMs: number): string {
  const totalSec = Math.max(0, Math.floor(elapsedMs / 1000));
  const days = Math.floor(totalSec / 86_400);
  const hours = Math.floor((totalSec % 86_400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad2 = (n: number) => String(n).padStart(2, "0");
  const dayLabel = days === 1 ? "1 day" : `${days} days`;
  return `${dayLabel} • ${pad2(hours)}:${pad2(mins)}:${pad2(secs)} together`;
}

export default function Lounge() {
  const { home, clockOffsetMs, setHome, hugging, hugVariant, sendHug } = useBunker();
  const router = useRouter();
  const c = useThemeColors();
  const pad = useTabPadding();
  const window = useWindowDimensions();
  const width = Math.min(window.width, READABLE_WIDTH);
  const height = Math.round(width * 1.24);
  const [draft, setDraft] = useState<DecorItem[] | null>(null);
  const [recent, setRecent] = useState<Message[] | null>(null);
  const [tickNow, setTickNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setTickNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const loadRecent = useCallback(() => {
    listMessages()
      .then((r) => setRecent(r.messages.slice(0, 2).toReversed()))
      .catch(() => {});
  }, []);
  useFocusEffect(loadRecent);
  useDoorbell(["messages_changed"], loadRecent);

  const move = useCallback((id: string, x: number, y: number) => setDraft((d) => d?.map((p) => (p.id === id ? { ...p, x, y } : p)) ?? d), []);

  const bunker = home?.bunker;
  if (!home || !bunker) return <View className="flex-1 bg-background" />;
  const partner = bunker.partner;
  const saved = bunker.decor.length ? bunker.decor : starterDecor;
  const editing = draft !== null;
  const decor = draft ?? saved;
  const now = tickNow + clockOffsetMs;
  const createdMs = new Date(bunker.createdAt).getTime();
  const togetherText = formatTogether(now - createdMs);
  const seen = partner ? new Date(partner.lastSeenAt).getTime() : 0;
  const online = partner ? now - seen < ONLINE_WINDOW_MS : false;

  const toggle = (kind: DecorKind) => {
    tick();
    setDraft((d) => {
      if (!d) return d;
      return d.some((p) => p.kind === kind) ? d.filter((p) => p.kind !== kind) : [...d, { id: kind, kind, ...dropSpot(kind, d.length) }];
    });
  };
  const finish = () => {
    if (!draft) return;
    const next = draft;
    setDraft(null);
    setHome((h) => (h.bunker ? { ...h, bunker: { ...h.bunker, decor: next } } : h));
    updateBunker({ decor: next }).catch(() => {});
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      scrollEnabled={!editing}
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: pad.paddingTop,
        paddingBottom: pad.paddingBottom + 24,
        alignItems: "center",
      }}
    >
      <View style={{ width, flex: 1 }}>
        <View style={{ width, height }}>
          <Room
            width={width}
            height={height}
            decor={decor}
            editing={editing}
            onMove={move}
            meName={home.me.displayName}
            partnerName={partner?.displayName}
            partnerOnline={online}
            hugging={hugging}
            hugVariant={hugVariant}
          />
          <LinearGradient pointerEvents="none" colors={["rgba(11,13,36,0.85)", "transparent"]} style={{ position: "absolute", top: 0, left: 0, right: 0, height: 120 }} />
          <LinearGradient pointerEvents="none" colors={["transparent", c.background]} style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 56 }} />
          <View pointerEvents="box-none" className="absolute left-0 right-0 top-0 flex-row items-start gap-item px-margin pt-inset">
            <View className="flex-1 gap-inline">
              <Display className="text-[28px] leading-[34px]" numberOfLines={1}>
                {bunker.name}
              </Display>
              <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
                <View className="flex-row items-center gap-1.5">
                  <View className="h-[8px] w-[8px] rounded-full bg-emerald-400" />
                  <Text className="text-[13px] font-medium text-foreground/90">
                    {home.me.displayName} • Online
                  </Text>
                </View>
                <View className="flex-row items-center gap-1.5">
                  <View className={cn("h-[8px] w-[8px] rounded-full", online ? "bg-emerald-400" : "bg-muted-foreground")} />
                  <Text className={cn("text-[13px]", online ? "font-medium text-emerald-300" : "text-muted-foreground")} numberOfLines={1}>
                    {!partner
                      ? "Waiting for partner"
                      : online
                        ? `${partner.displayName} • Online`
                        : `${partner.displayName} • Last seen ${ago(seen, now)}`}
                  </Text>
                </View>
              </View>
              <View
                className="mt-1 self-start rounded-full px-3 py-1"
                style={{
                  backgroundColor: "rgba(15, 16, 40, 0.65)",
                  borderWidth: 1,
                  borderColor: "rgba(196, 181, 253, 0.3)",
                }}
              >
                <Text className="text-[12px] font-medium text-foreground/90">{togetherText}</Text>
              </View>
            </View>
            {editing ? (
              <Pressable accessibilityRole="button" onPress={finish} className="min-h-[44px] items-center justify-center rounded-full bg-primary px-inset active:opacity-80">
                <Text className="text-[15px] font-semibold text-primary-foreground">Done</Text>
              </Pressable>
            ) : (
              <View className="flex-row gap-stack">
                <RoundButton label="You and your bunker" sf="person" onPress={() => router.push("/you")} />
              </View>
            )}
          </View>

          {!editing ? (
            <View
              pointerEvents="box-none"
              style={{ position: "absolute", right: 16, top: 82, gap: 10, alignItems: "flex-end" }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Hug"
                onPress={sendHug}
                disabled={hugging}
                className="min-h-[40px] flex-row items-center justify-center gap-1.5 rounded-full px-4 py-2 active:scale-[0.98] active:opacity-80"
                style={{
                  backgroundColor: hugging ? "rgba(139, 92, 246, 0.45)" : "rgba(15, 16, 40, 0.72)",
                  borderWidth: 1,
                  borderColor: "rgba(233, 213, 255, 0.38)",
                }}
              >
                <Text className="text-[14px]">{hugging ? "♡" : "🤍"}</Text>
                <Text className="text-[14px] font-medium text-foreground">
                  {hugging ? "Hugging…" : "Hug"}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open piano room"
                onPress={() => {
                  tick();
                  startPianoMusic();
                  router.push("/piano");
                }}
                className="min-h-[40px] flex-row items-center justify-center gap-1.5 rounded-full px-4 py-2 active:scale-[0.98] active:opacity-80"
                style={{
                  backgroundColor: "rgba(15, 16, 40, 0.72)",
                  borderWidth: 1,
                  borderColor: "rgba(233, 213, 255, 0.38)",
                }}
              >
                <Text className="text-[14px]">🎹</Text>
                <Text className="text-[14px] font-medium text-foreground">Piano</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {editing ? (
          <View className="gap-item pt-stack">
            <Text className="px-margin text-[15px] text-muted-foreground">Drag a piece to move it. Tap below to bring one in or put it away.</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
              {decorKinds.map((kind) => {
                const placed = decor.some((p) => p.kind === kind);
                return (
                  <Pressable
                    key={kind}
                    accessibilityRole="button"
                    accessibilityLabel={catalog[kind].title}
                    accessibilityState={{ selected: placed }}
                    onPress={() => toggle(kind)}
                    className={cn("w-[88px] items-center gap-inline rounded-control border-hairline p-stack active:opacity-70", placed ? "border-primary bg-primary/20" : "border-border bg-card")}
                  >
                    <Image source={catalog[kind].image} style={{ width: 64, height: 64 }} contentFit="contain" />
                    <Text className={cn("text-[13px]", placed ? "text-foreground" : "text-muted-foreground")} numberOfLines={1}>
                      {catalog[kind].title}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : (
          <View className="flex-1 justify-between gap-4 px-margin pt-stack">
            <PressScale accessibilityLabel="Open chat" onPress={() => router.push("/chat")} className="gap-item">
              {recent && recent.length > 0 ? (
                <View className="gap-stack">
                  {recent.map((m) => (
                    <View key={m.id} className={cn("max-w-[82%] rounded-[18px] px-inset py-stack", m.mine ? "self-end bg-primary" : "self-start bg-card")}>
                      <Text className={cn("text-[15px] leading-[20px]", m.mine ? "text-primary-foreground" : "text-foreground")} numberOfLines={2}>
                        {m.body}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View
                  className="rounded-[20px] px-4 py-3"
                  style={{
                    backgroundColor: "rgba(15, 16, 40, 0.58)",
                    borderWidth: 1,
                    borderColor: "rgba(196, 181, 253, 0.16)",
                  }}
                >
                  <Text className="text-[13px] font-medium text-foreground/85">Shared Notes</Text>
                  <Text className="mt-0.5 text-[12px] text-muted-foreground">
                    {partner
                      ? `Send ${partner.displayName} a quick thought or check your chat history.`
                      : "No notes yet — tap below to leave a sweet message for when they arrive."}
                  </Text>
                </View>
              )}
              <View className="min-h-[48px] flex-row items-center gap-item rounded-full bg-input px-inset">
                <Text className="flex-1 text-[17px] text-muted-foreground" numberOfLines={1}>
                  {partner ? `Message ${partner.displayName}` : "Leave a note for when they arrive"}
                </Text>
                <Icon sf="paperplane.fill" size={20} color={c.accent} />
              </View>
            </PressScale>

            <View className="flex-row gap-3">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open music room"
                onPress={() => {
                  tick();
                  router.push("/music");
                }}
                className="flex-1 min-w-0 rounded-[20px] px-3.5 py-3.5 active:scale-[0.98] active:opacity-80"
                style={{
                  backgroundColor: "rgba(15, 16, 40, 0.72)",
                  borderWidth: 1,
                  borderColor: "rgba(196, 181, 253, 0.22)",
                }}
              >
                <View className="flex-row items-center gap-2">
                  <Icon sf="music.note" size={18} color={c.accent} />
                  <Text className="text-[14px] font-semibold text-foreground">Listen Together</Text>
                </View>
                <Text className="mt-1 text-[12px] text-muted-foreground" numberOfLines={1}>
                  Synced Spotify & YT jam
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open games"
                onPress={() => {
                  tick();
                  router.push("/games");
                }}
                className="flex-1 min-w-0 rounded-[20px] px-3.5 py-3.5 active:scale-[0.98] active:opacity-80"
                style={{
                  backgroundColor: "rgba(15, 16, 40, 0.72)",
                  borderWidth: 1,
                  borderColor: "rgba(196, 181, 253, 0.22)",
                }}
              >
                <View className="flex-row items-center gap-2">
                  <Icon sf="gamecontroller" size={18} color={c.accent} />
                  <Text className="text-[14px] font-semibold text-foreground">Play Together</Text>
                </View>
                <Text className="mt-1 text-[12px] text-muted-foreground" numberOfLines={1}>
                  Mini games for two
                </Text>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open diary and mood board"
              onPress={() => {
                tick();
                router.push("/diary");
              }}
              className="rounded-[20px] px-4 py-3 active:scale-[0.98] active:opacity-80"
              style={{
                backgroundColor: "rgba(15, 16, 40, 0.72)",
                borderWidth: 1,
                borderColor: "rgba(167, 139, 250, 0.26)",
              }}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Icon sf="book" size={18} color={c.accent} />
                  <Text className="text-[14px] font-semibold text-foreground">Our Diary &amp; Mood Board</Text>
                </View>
                <Icon sf="chevron.right" size={16} color={c.mutedForeground} />
              </View>
              <Text className="mt-0.5 text-[12px] text-muted-foreground" numberOfLines={1}>
                Mood check-ins, private diary, time capsules &amp; wishes
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function RoundButton({ label, sf, onPress }: { label: string; sf: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} className="h-[44px] w-[44px] items-center justify-center rounded-full bg-background/70 active:opacity-70">
      <Icon sf={sf} size={20} />
    </Pressable>
  );
}
