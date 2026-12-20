import { Stack, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/bunker/Icon";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { listMessages, type ListMessagesOutput, sendMessage } from "@/lib/api.gen";
import { useBunker, useDoorbell } from "@/lib/bunker";
import { readable } from "@/lib/layout";
import { useThemeColors } from "@/lib/theme";
import { clock, ONLINE_WINDOW_MS } from "@/lib/time";
import { cn } from "@/lib/utils";

type Message = ListMessagesOutput["messages"][number] & { pending?: boolean; failed?: boolean };

// Newest first, as the inverted list wants them; a sent message replaces its placeholder.
function merge(current: Message[], incoming: Message[]): Message[] {
  const byId = new Map<string, Message>();
  for (const m of [...current.filter((m) => m.pending || m.failed), ...current, ...incoming]) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : a.id < b.id ? 1 : -1));
}

export default function Chat() {
  const { home, clockOffsetMs } = useBunker();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState("");
  const loadingMore = useRef(false);
  const counter = useRef(0);

  const load = useCallback(() => {
    listMessages()
      .then((r) => {
        setMessages((cur) => merge(cur ?? [], r.messages));
        setHasMore((prev) => prev || r.hasMore);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  useFocusEffect(load);
  useDoorbell(["messages_changed"], load);

  const older = () => {
    const last = messages?.[messages.length - 1];
    if (!hasMore || loadingMore.current || !last) return;
    loadingMore.current = true;
    listMessages({ before: last.createdAt })
      .then((r) => {
        setMessages((cur) => merge(cur ?? [], r.messages));
        setHasMore(r.hasMore);
      })
      .catch(() => {})
      .finally(() => {
        loadingMore.current = false;
      });
  };

  const deliver = (body: string, id: string) => {
    sendMessage({ body })
      .then((sent) => setMessages((cur) => merge((cur ?? []).filter((m) => m.id !== id), [sent])))
      .catch(() => setMessages((cur) => (cur ?? []).map((m) => (m.id === id ? { ...m, pending: false, failed: true } : m))));
  };
  const send = () => {
    const body = text.trim();
    if (!body) return;
    counter.current += 1;
    const id = `local-${counter.current}`;
    setText("");
    setMessages((cur) =>
      merge(cur ?? [], [
        {
          id,
          kind: "text",
          body,
          photoUrl: null,
          mine: true,
          lovedByMe: false,
          lovedByThem: false,
          createdAt: new Date(Date.now() + clockOffsetMs).toISOString(),
          pending: true,
        },
      ]),
    );
    deliver(body, id);
  };

  const partner = home?.bunker?.partner;
  const online = partner ? Date.now() + clockOffsetMs - new Date(partner.lastSeenAt).getTime() < ONLINE_WINDOW_MS : false;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 96 : 0} className="bg-background">
      <Stack.Screen options={{ headerShown: true, title: partner ? `${partner.displayName}${online ? " · here now" : ""}` : "Chat", headerBackTitle: "Lounge" }} />
      {messages === null ? (
        failed ? (
          <View className="flex-1 items-center justify-center gap-item px-margin">
            <Text className="text-center text-muted-foreground">Couldn't load your messages.</Text>
            <Button variant="tinted" onPress={load}>
              Try again
            </Button>
          </View>
        ) : (
          <View className="flex-1 justify-end gap-stack px-margin pb-inset">
            <View className="h-[40px] w-[55%] self-start rounded-[18px] bg-muted" />
            <View className="h-[40px] w-[40%] self-end rounded-[18px] bg-muted" />
            <View className="h-[40px] w-[62%] self-start rounded-[18px] bg-muted" />
          </View>
        )
      ) : (
        <FlatList
          inverted={messages.length > 0}
          data={messages}
          keyExtractor={(m) => m.id}
          keyboardShouldPersistTaps="handled"
          onEndReached={older}
          onEndReachedThreshold={0.4}
          style={{ flex: 1 }}
          contentContainerStyle={[readable, { paddingHorizontal: 20, paddingVertical: 12, flexGrow: 1 }]}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center gap-stack">
              <Text className="text-center text-[17px]">Nothing said yet.</Text>
              <Text className="text-center text-[15px] text-muted-foreground">{partner ? `Say hi to ${partner.displayName} below.` : "Leave a note — they'll see it when they move in."}</Text>
            </View>
          }
          renderItem={({ item, index }) => {
            const newer = messages[index - 1];
            const lastOfRun = !newer || newer.mine !== item.mine;
            return (
              <View className={cn(lastOfRun ? "pb-item" : "pb-inline", item.mine ? "items-end" : "items-start")}>
                <Pressable
                  accessibilityRole={item.failed ? "button" : "text"}
                  disabled={!item.failed}
                  onPress={() => {
                    setMessages((cur) => (cur ?? []).map((m) => (m.id === item.id ? { ...m, pending: true, failed: false } : m)));
                    deliver(item.body, item.id);
                  }}
                  className={cn("max-w-[82%] rounded-[20px] px-inset py-stack", item.mine ? "bg-primary" : "bg-card", item.pending && "opacity-60")}
                >
                  <Text selectable className={cn("text-[17px] leading-[22px]", item.mine ? "text-primary-foreground" : "text-foreground")}>
                    {item.body}
                  </Text>
                </Pressable>
                {item.failed ? (
                  <Text className="pt-inline text-[13px] text-destructive">Not sent — tap the message to retry</Text>
                ) : lastOfRun ? (
                  <Text className="pt-inline text-[13px] text-muted-foreground">{item.pending ? "Sending…" : clock(item.createdAt)}</Text>
                ) : null}
              </View>
            );
          }}
        />
      )}
      <View style={[readable, { paddingBottom: insets.bottom + 8 }]} className="flex-row items-end gap-stack px-margin pt-stack">
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={partner ? `Message ${partner.displayName}` : "Leave a note"}
          placeholderTextColor={c.mutedForeground}
          multiline
          maxLength={2000}
          accessibilityLabel="Message"
          className="max-h-[120px] min-h-[44px] flex-1 rounded-[22px] bg-input px-inset py-[11px] text-[17px] text-foreground"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          disabled={!text.trim()}
          onPress={send}
          className={cn("h-[44px] w-[44px] items-center justify-center rounded-full bg-primary active:opacity-80", !text.trim() && "opacity-40")}
        >
          <Icon sf="arrow.up" size={20} color={c.primaryForeground} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
