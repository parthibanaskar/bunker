import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";

import { Display } from "@/components/bunker/Display";
import { Icon } from "@/components/bunker/Icon";
import { DiaryBgMedia } from "@/components/diary/DiaryBgMedia";
import { DiaryCapsulesSection } from "@/components/diary/DiaryCapsulesSection";
import { DiaryExtrasSection } from "@/components/diary/DiaryExtrasSection";
import { DiaryJournalSection } from "@/components/diary/DiaryJournalSection";
import { DiaryMoodBoard } from "@/components/diary/DiaryMoodBoard";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getDiary, type GetDiaryOutput } from "@/lib/api.gen";
import { useBunker, useDoorbell } from "@/lib/bunker";
import { tick } from "@/lib/haptics";
import { READABLE_WIDTH } from "@/lib/layout";
import { useTabPadding } from "@/lib/tab-padding";

type DiaryTabId = "mood" | "journal" | "personal" | "capsules" | "extras";

const DIARY_SECTIONS: readonly { id: DiaryTabId; label: string; sf: string }[] = [
  { id: "mood", label: "Mood Board", sf: "sparkles" },
  { id: "journal", label: "Journal", sf: "square.and.pencil" },
  { id: "personal", label: "Personal", sf: "lock" },
  { id: "capsules", label: "Capsules", sf: "hourglass" },
  { id: "extras", label: "Q&A • Wishes", sf: "heart" },
];

export default function DiaryTab() {
  const { home, clockOffsetMs } = useBunker();
  const pad = useTabPadding();
  const win = useWindowDimensions();
  const [section, setSection] = useState<DiaryTabId>("mood");
  const [data, setData] = useState<GetDiaryOutput | null>(null);
  const [failed, setFailed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tickNow, setTickNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setTickNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(async () => {
    try {
      const tzMinutes = -new Date().getTimezoneOffset();
      const next = await getDiary({ tzMinutes });
      setData(next);
      setFailed(false);
      setErrorMsg(null);
    } catch (err: unknown) {
      setFailed(true);
      setErrorMsg(err instanceof Error ? err.message : "Failed to load diary");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useDoorbell(
    ["journal_entries_changed", "time_capsules_changed", "wishes_changed", "daily_answers_changed"],
    () => {
      void load();
    },
  );

  const nowMs = tickNow + clockOffsetMs;
  const contentMaxW = Math.min(win.width - 32, READABLE_WIDTH + 180);
  const partnerName = data?.partnerName ?? home?.bunker?.partner?.displayName ?? "your person";

  return (
    <View className="flex-1 bg-background">
      <DiaryBgMedia />
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: pad.paddingTop + 8,
          paddingBottom: pad.paddingBottom + 32,
          paddingHorizontal: 16,
          alignItems: "center",
        }}
      >
      <View className="w-full gap-4" style={{ maxWidth: contentMaxW }}>
        {/* Header */}
        <View className="flex-row items-start justify-between gap-3 pt-1">
          <View className="flex-1 min-w-0">
            <Display className="text-[28px] leading-[34px]">Our Diary</Display>
            <Text className="text-[13px] leading-[18px] text-muted-foreground">
              Shared memories, vibes &amp; private pages with {partnerName}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh diary"
            onPress={() => {
              tick();
              void load();
            }}
            className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card active:opacity-75"
            style={{ borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" }}
          >
            <Icon sf="arrow.clockwise" size={16} color="#a78bfa" />
          </Pressable>
        </View>

        {/* Sub-area Pill Switcher */}
        <View className="flex-row flex-wrap gap-2">
          {DIARY_SECTIONS.map((tab) => {
            const active = section === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  tick();
                  setSection(tab.id);
                }}
                className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5 active:scale-[0.96]"
                style={{
                  backgroundColor: active ? "#7c4df0" : "rgba(21, 24, 58, 0.88)",
                  borderWidth: 1,
                  borderColor: active ? "#a78bfa" : "rgba(255,255,255,0.12)",
                }}
              >
                <Icon sf={tab.sf} size={13} color={active ? "#FFFFFF" : "#a6a3cc"} />
                <Text
                  className="text-[12px] font-semibold"
                  style={{ color: active ? "#FFFFFF" : "#f1efff" }}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Body */}
        {!data ? (
          failed ? (
            <View
              className="items-center gap-3 rounded-[22px] p-6"
              style={{ backgroundColor: "#15183a", borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" }}
            >
              <Text className="text-center text-[14px] text-muted-foreground">
                Couldn&apos;t load your Diary yet. Make sure you&apos;ve paired in a bunker.
              </Text>
              {errorMsg ? (
                <Text className="text-center text-[12px] text-destructive">{errorMsg}</Text>
              ) : null}
              <Button variant="tinted" onPress={() => void load()}>
                Try again
              </Button>
            </View>
          ) : (
            <View className="gap-3">
              <View className="h-[118px] rounded-[20px] bg-card/70" />
              <View className="h-[160px] rounded-[20px] bg-card/50" />
            </View>
          )
        ) : (
          <View className="pb-4">
            {section === "mood" ? <DiaryMoodBoard data={data} nowMs={nowMs} onReload={load} /> : null}
            {section === "journal" ? (
              <DiaryJournalSection mode="journal" data={data} onReload={load} />
            ) : null}
            {section === "personal" ? (
              <DiaryJournalSection mode="private" data={data} onReload={load} />
            ) : null}
            {section === "capsules" ? (
              <DiaryCapsulesSection data={data} nowMs={nowMs} onReload={load} />
            ) : null}
            {section === "extras" ? (
              <DiaryExtrasSection data={data} nowMs={nowMs} onReload={load} />
            ) : null}
          </View>
        )}
      </View>
      </ScrollView>
    </View>
  );
}
