import { useMemo, useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { Display } from "@/components/bunker/Display";
import { Icon } from "@/components/bunker/Icon";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { createDiaryItem, deleteDiaryItem, type GetDiaryOutput } from "@/lib/api.gen";
import { formatDateTime, JOURNAL_SPARKS, MOOD_TAGS, moodInfo } from "@/lib/diary-ui";
import { tick } from "@/lib/haptics";

export function DiaryJournalSection({
  mode,
  data,
  onReload,
}: {
  mode: "journal" | "private";
  data: GetDiaryOutput;
  onReload: () => Promise<void>;
}) {
  const toast = useToast();
  const isPrivate = mode === "private";
  const entries = isPrivate ? data.privateDiary : data.journal;

  const [body, setBody] = useState("");
  const [mood, setMood] = useState(isPrivate ? "calm" : "warm");
  const [sparkIdx, setSparkIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [moodFilter, setMoodFilter] = useState<string>("all");
  const [veilPrivate, setVeilPrivate] = useState(false);

  const insertSpark = () => {
    tick();
    const prompt = JOURNAL_SPARKS[sparkIdx % JOURNAL_SPARKS.length] ?? JOURNAL_SPARKS[0]!;
    setSparkIdx((i) => i + 1);
    setBody((cur) => (cur.trim() ? `${cur.trim()}\n\n${prompt} ` : `${prompt} `));
  };

  const saveEntry = async () => {
    const clean = body.trim();
    if (!clean) {
      toast.show({ message: "Write a line or two first" });
      return;
    }
    setSaving(true);
    try {
      tick();
      await createDiaryItem({
        kind: isPrivate ? "private" : "journal",
        body: clean,
        mood,
      });
      setBody("");
      await onReload();
      toast.show({ message: isPrivate ? "Saved to your personal diary" : "Added to shared journal" });
    } catch {
      toast.show({ message: "Couldn't save entry. Try again." });
    } finally {
      setSaving(false);
    }
  };

  const removeEntry = async (id: string) => {
    try {
      tick();
      await deleteDiaryItem({ kind: "journal", id });
      await onReload();
      toast.show({ message: "Entry removed" });
    } catch {
      toast.show({ message: "Couldn't remove entry" });
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      if (moodFilter !== "all" && item.mood !== moodFilter) return false;
      if (q && !item.body.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [entries, moodFilter, search]);

  return (
    <View className="gap-4">
      {/* Section Header */}
      <View
        className="flex-row items-center justify-between rounded-[20px] p-4"
        style={{
          backgroundColor: "#15183a",
          borderWidth: 1,
          borderColor: isPrivate ? "rgba(167, 139, 250, 0.35)" : "rgba(45, 212, 191, 0.25)",
        }}
      >
        <View className="flex-1 pr-3">
          <View className="flex-row items-center gap-2">
            <Icon sf={isPrivate ? "lock.fill" : "square.and.pencil"} size={18} color={isPrivate ? "#a78bfa" : "#2dd4bf"} />
            <Display medium className="text-[20px]">
              {isPrivate ? "Personal Diary" : "Shared Journal"}
            </Display>
          </View>
          <Text className="mt-1 text-[12px] leading-[17px] text-muted-foreground">
            {isPrivate
              ? "Private space only for you. Never shown to your partner."
              : "Pages the two of you leave for each other whenever the mood hits."}
          </Text>
        </View>

        {isPrivate ? (
          <Pressable
            onPress={() => {
              tick();
              setVeilPrivate((v) => !v);
            }}
            className="flex-row items-center gap-1.5 rounded-full px-3 py-2 active:scale-[0.96]"
            style={{
              backgroundColor: veilPrivate ? "#7c4df0" : "#0b0d24",
              borderWidth: 1,
              borderColor: "rgba(167, 139, 250, 0.4)",
            }}
          >
            <Icon sf={veilPrivate ? "eye" : "eye.slash"} size={14} color="#FFFFFF" />
            <Text className="text-[11px] font-bold text-foreground">
              {veilPrivate ? "Reveal" : "Hide"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Entry Composer */}
      <View
        className="gap-3 rounded-[22px] p-4"
        style={{
          backgroundColor: "#15183a",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.1)",
        }}
      >
        <View className="flex-row flex-wrap gap-1.5">
          {MOOD_TAGS.map((m) => {
            const active = mood === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => {
                  tick();
                  setMood(m.id);
                }}
                className="flex-row items-center gap-1 rounded-full px-2.5 py-1 active:scale-[0.96]"
                style={{
                  backgroundColor: active ? `${m.color}30` : "#0b0d24",
                  borderWidth: 1,
                  borderColor: active ? m.color : "rgba(255,255,255,0.1)",
                }}
              >
                <Text className="text-[12px]">{m.emoji}</Text>
                <Text className="text-[11px] font-semibold text-foreground">{m.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder={
            isPrivate
              ? "Write freely — only your eyes ever read this..."
              : "Tell them how today felt, or drop a sweet memory..."
          }
          placeholderTextColor="#a6a3cc"
          multiline
          maxLength={4000}
          className="min-h-[112px] rounded-[16px] bg-[#0b0d24] px-3.5 py-3 text-[15px] leading-[22px] text-foreground"
          style={{ borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", textAlignVertical: "top" }}
        />

        <View className="flex-row items-center justify-between gap-2">
          <Pressable
            onPress={insertSpark}
            className="flex-row items-center gap-1.5 rounded-full px-3 py-2 active:opacity-80"
            style={{ backgroundColor: "#1e2250" }}
          >
            <Icon sf="sparkles" size={14} color="#2dd4bf" />
            <Text className="text-[12px] font-semibold text-accent">Prompt spark</Text>
          </Pressable>

          <View className="flex-row items-center gap-3">
            <Text className="text-[11px] text-muted-foreground">{body.length}/4000</Text>
            <Button className="px-4 py-2.5" onPress={saveEntry} disabled={saving || !body.trim()}>
              {saving ? "Saving..." : isPrivate ? "Lock Entry" : "Post Entry"}
            </Button>
          </View>
        </View>
      </View>

      {/* Search & Mood Filter */}
      {entries.length > 0 ? (
        <View className="gap-2">
          <View
            className="flex-row items-center gap-2 rounded-full bg-[#15183a] px-3.5 py-2"
            style={{ borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}
          >
            <Icon sf="magnifyingglass" size={15} color="#a6a3cc" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search pages..."
              placeholderTextColor="#a6a3cc"
              className="flex-1 text-[13px] text-foreground"
            />
            {search ? (
              <Pressable onPress={() => setSearch("")}>
                <Icon sf="xmark.circle" size={16} color="#a6a3cc" />
              </Pressable>
            ) : null}
          </View>

          <View className="flex-row flex-wrap gap-1.5">
            <Pressable
              onPress={() => setMoodFilter("all")}
              className="rounded-full px-3 py-1"
              style={{
                backgroundColor: moodFilter === "all" ? "#7c4df0" : "#15183a",
                borderWidth: 1,
                borderColor: moodFilter === "all" ? "#a78bfa" : "rgba(255,255,255,0.08)",
              }}
            >
              <Text className="text-[11px] font-semibold text-foreground">All ({entries.length})</Text>
            </Pressable>
            {MOOD_TAGS.map((m) => (
              <Pressable
                key={m.id}
                onPress={() => setMoodFilter(m.id)}
                className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
                style={{
                  backgroundColor: moodFilter === m.id ? `${m.color}30` : "#15183a",
                  borderWidth: 1,
                  borderColor: moodFilter === m.id ? m.color : "rgba(255,255,255,0.08)",
                }}
              >
                <Text className="text-[11px]">{m.emoji}</Text>
                <Text className="text-[11px] text-foreground">{m.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {/* Timeline List */}
      {isPrivate && veilPrivate ? (
        <Pressable
          onPress={() => setVeilPrivate(false)}
          className="items-center rounded-[22px] p-8 active:opacity-80"
          style={{
            backgroundColor: "#15183a",
            borderWidth: 1,
            borderColor: "rgba(167, 139, 250, 0.35)",
          }}
        >
          <Icon sf="lock" size={28} color="#a78bfa" />
          <Text className="mt-3 text-[15px] font-bold text-foreground">
            {entries.length} private {entries.length === 1 ? "entry" : "entries"} hidden
          </Text>
          <Text className="mt-1 text-[12px] text-muted-foreground">Tap to reveal your personal pages</Text>
        </Pressable>
      ) : filtered.length === 0 ? (
        <View
          className="items-center rounded-[22px] p-6"
          style={{ backgroundColor: "#15183a", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}
        >
          <Text className="text-[26px]">{isPrivate ? "🔏" : "📖"}</Text>
          <Text className="mt-2 text-[15px] font-semibold text-foreground">
            {entries.length === 0
              ? isPrivate
                ? "Your private notebook is empty"
                : "No shared journal pages yet"
              : "No entries match your filter"}
          </Text>
          <Text className="mt-1 text-center text-[13px] text-muted-foreground">
            {entries.length === 0
              ? "Try a prompt spark above to capture how tonight feels."
              : "Clear your search or choose All moods."}
          </Text>
        </View>
      ) : (
        <View className="gap-3">
          {filtered.map((entry) => {
            const info = moodInfo(entry.mood);
            return (
              <View
                key={entry.id}
                className="rounded-[20px] p-4"
                style={{
                  backgroundColor: "#15183a",
                  borderWidth: 1,
                  borderLeftWidth: 4,
                  borderColor: "rgba(255,255,255,0.09)",
                  borderLeftColor: info.color,
                }}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <View
                      className="flex-row items-center gap-1 rounded-full px-2.5 py-0.5"
                      style={{ backgroundColor: `${info.color}26` }}
                    >
                      <Text className="text-[12px]">{info.emoji}</Text>
                      <Text className="text-[11px] font-bold" style={{ color: info.color }}>
                        {info.label}
                      </Text>
                    </View>
                    <Text className="text-[12px] font-semibold text-muted-foreground">
                      {entry.mine ? data.myName : (data.partnerName ?? "Partner")}
                    </Text>
                  </View>

                  <View className="flex-row items-center gap-2.5">
                    <Text className="text-[11px] text-muted-foreground">{formatDateTime(entry.createdAt)}</Text>
                    {entry.mine ? (
                      <Pressable onPress={() => removeEntry(entry.id)} hitSlop={8}>
                        <Icon sf="trash" size={14} color="#a6a3cc" />
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                <Text className="mt-2.5 text-[15px] leading-[22px] text-foreground">{entry.body}</Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
