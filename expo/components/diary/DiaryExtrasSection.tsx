import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { Display } from "@/components/bunker/Display";
import { Icon } from "@/components/bunker/Icon";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import {
  createDiaryItem,
  deleteDiaryItem,
  type GetDiaryOutput,
  toggleWish,
} from "@/lib/api.gen";
import { milestoneInfo } from "@/lib/diary-ui";
import { success, tick } from "@/lib/haptics";

function StatBox({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View
      className="flex-1 rounded-[16px] p-3"
      style={{
        flexBasis: "46%",
        backgroundColor: "#0b0d24",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
      }}
    >
      <Text className="text-[20px] font-extrabold" style={{ color }}>
        {value}
      </Text>
      <Text className="mt-0.5 text-[11px] text-muted-foreground">{label}</Text>
    </View>
  );
}

export function DiaryExtrasSection({
  data,
  nowMs,
  onReload,
}: {
  data: GetDiaryOutput;
  nowMs: number;
  onReload: () => Promise<void>;
}) {
  const toast = useToast();
  const [answerDraft, setAnswerDraft] = useState("");
  const [savingAnswer, setSavingAnswer] = useState(false);
  const [showPastQa, setShowPastQa] = useState(false);

  const [wishDraft, setWishDraft] = useState("");
  const [addingWish, setAddingWish] = useState(false);

  const { dailyQuestion, wishes, wrapped } = data;
  const milestone = milestoneInfo(data.bunkerCreatedAt, nowMs);
  const partnerLabel = data.partnerName ?? "Your person";

  const submitDailyAnswer = async () => {
    const clean = answerDraft.trim();
    if (!clean) return;
    setSavingAnswer(true);
    try {
      success();
      await createDiaryItem({
        kind: "dailyAnswer",
        day: dailyQuestion.day,
        body: clean,
      });
      setAnswerDraft("");
      await onReload();
      toast.show({ message: "Answer saved" });
    } catch {
      toast.show({ message: "Couldn't save your answer" });
    } finally {
      setSavingAnswer(false);
    }
  };

  const addWish = async () => {
    const clean = wishDraft.trim();
    if (!clean) return;
    setAddingWish(true);
    try {
      tick();
      await createDiaryItem({ kind: "wish", title: clean });
      setWishDraft("");
      await onReload();
    } catch {
      toast.show({ message: "Couldn't add wish" });
    } finally {
      setAddingWish(false);
    }
  };

  const handleToggleWish = async (id: string, nextDone: boolean) => {
    try {
      if (nextDone) success();
      else tick();
      await toggleWish({ id, done: nextDone });
      await onReload();
    } catch {
      toast.show({ message: "Couldn't update wish" });
    }
  };

  const handleDeleteWish = async (id: string) => {
    try {
      tick();
      await deleteDiaryItem({ kind: "wish", id });
      await onReload();
    } catch {
      toast.show({ message: "Couldn't remove wish" });
    }
  };

  const doneCount = wishes.filter((w) => w.doneAt !== null).length;

  return (
    <View className="gap-5">
      {/* 1. Today's Two-Way Question */}
      <View
        className="gap-3 rounded-[22px] p-4"
        style={{
          backgroundColor: "#15183a",
          borderWidth: 1,
          borderColor: "rgba(45, 212, 191, 0.35)",
        }}
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Icon sf="sparkles" size={17} color="#2dd4bf" />
            <Display medium className="text-[19px]">
              Daily Two-Way Question
            </Display>
          </View>
          <Text className="text-[11px] font-semibold text-accent">{dailyQuestion.day}</Text>
        </View>

        <Text className="text-[16px] font-semibold leading-[22px] text-foreground">
          {dailyQuestion.prompt}
        </Text>

        {dailyQuestion.myAnswer ? (
          <View className="gap-2.5">
            <View className="rounded-[16px] bg-[#0b0d24] p-3.5" style={{ borderWidth: 1, borderColor: "rgba(167, 139, 250, 0.25)" }}>
              <Text className="text-[11px] font-bold text-[#a78bfa]">{data.myName}</Text>
              <Text className="mt-1 text-[14px] leading-[20px] text-foreground">{dailyQuestion.myAnswer}</Text>
            </View>

            <View className="rounded-[16px] bg-[#0b0d24] p-3.5" style={{ borderWidth: 1, borderColor: "rgba(45, 212, 191, 0.25)" }}>
              <Text className="text-[11px] font-bold text-[#2dd4bf]">{partnerLabel}</Text>
              <Text className="mt-1 text-[14px] leading-[20px] text-foreground">
                {dailyQuestion.partnerAnswer ?? `Waiting for ${partnerLabel} to answer today...`}
              </Text>
            </View>
          </View>
        ) : (
          <View className="gap-2.5">
            <Text className="text-[12px] text-muted-foreground">
              {partnerLabel}&apos;s answer stays sealed until you answer too.
            </Text>
            <TextInput
              value={answerDraft}
              onChangeText={setAnswerDraft}
              placeholder="Write your honest answer..."
              placeholderTextColor="#a6a3cc"
              multiline
              maxLength={500}
              className="min-h-[76px] rounded-[14px] bg-[#0b0d24] px-3.5 py-2.5 text-[14px] text-foreground"
              style={{ borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", textAlignVertical: "top" }}
            />
            <Button onPress={submitDailyAnswer} disabled={savingAnswer || !answerDraft.trim()}>
              {savingAnswer ? "Saving..." : "Reveal Today's Match"}
            </Button>
          </View>
        )}

        {dailyQuestion.history.length > 0 ? (
          <View className="pt-1">
            <Pressable
              onPress={() => setShowPastQa((v) => !v)}
              className="flex-row items-center justify-between py-1"
            >
              <Text className="text-[12px] font-semibold text-muted-foreground">
                Past answers ({dailyQuestion.history.length})
              </Text>
              <Icon sf={showPastQa ? "chevron.up" : "chevron.down"} size={14} color="#a6a3cc" />
            </Pressable>
            {showPastQa ? (
              <View className="mt-2 gap-2">
                {dailyQuestion.history.map((h) => (
                  <View key={h.day} className="rounded-[14px] bg-[#0b0d24] p-3">
                    <Text className="text-[10px] font-semibold text-muted-foreground">{h.day}</Text>
                    <Text className="mt-0.5 text-[12px] font-semibold text-foreground">{h.prompt}</Text>
                    <Text className="mt-1 text-[12px] text-[#a78bfa]">{data.myName}: {h.myAnswer}</Text>
                    {h.partnerAnswer ? (
                      <Text className="mt-0.5 text-[12px] text-[#2dd4bf]">{partnerLabel}: {h.partnerAnswer}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* 2. Shared Wish / Bucket List */}
      <View
        className="gap-3 rounded-[22px] p-4"
        style={{
          backgroundColor: "#15183a",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.1)",
        }}
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Icon sf="checklist" size={18} color="#fbbf24" />
            <Display medium className="text-[19px]">
              Shared Wish List
            </Display>
          </View>
          <Text className="text-[12px] font-semibold text-muted-foreground">
            {doneCount}/{wishes.length} done
          </Text>
        </View>

        <View className="flex-row gap-2">
          <TextInput
            value={wishDraft}
            onChangeText={setWishDraft}
            placeholder="Add a dream, trip or cozy plan..."
            placeholderTextColor="#a6a3cc"
            maxLength={120}
            className="flex-1 rounded-[14px] bg-[#0b0d24] px-3.5 py-2.5 text-[14px] text-foreground"
            style={{ borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" }}
          />
          <Button className="px-4 py-2.5" onPress={addWish} disabled={addingWish || !wishDraft.trim()}>
            Add
          </Button>
        </View>

        {wishes.length === 0 ? (
          <Text className="text-[13px] text-muted-foreground">
            Nothing pinned yet — add the next date spot or adventure you two want to tick off.
          </Text>
        ) : (
          <View className="gap-2">
            {wishes.map((w) => {
              const done = w.doneAt !== null;
              return (
                <View
                  key={w.id}
                  className="flex-row items-center justify-between rounded-[14px] bg-[#0b0d24] px-3.5 py-2.5"
                >
                  <Pressable
                    onPress={() => handleToggleWish(w.id, !done)}
                    className="flex-1 flex-row items-center gap-3 pr-2"
                  >
                    <View
                      className="h-5 w-5 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: done ? "#2dd4bf" : "transparent",
                        borderWidth: 2,
                        borderColor: done ? "#2dd4bf" : "rgba(255,255,255,0.3)",
                      }}
                    >
                      {done ? <Icon sf="checkmark" size={12} color="#061e22" /> : null}
                    </View>
                    <Text
                      className="flex-1 text-[14px]"
                      style={{
                        color: done ? "#a6a3cc" : "#f1efff",
                        textDecorationLine: done ? "line-through" : "none",
                      }}
                    >
                      {w.title}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => handleDeleteWish(w.id)} hitSlop={8}>
                    <Icon sf="trash" size={14} color="#a6a3cc" />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* 3. Milestones & Our Story Wrapped */}
      <View
        className="gap-3 rounded-[22px] p-4"
        style={{
          backgroundColor: "#15183a",
          borderWidth: 1,
          borderColor: "rgba(167, 139, 250, 0.25)",
        }}
      >
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <Icon sf="heart" size={17} color="#fb7185" />
            <Display medium className="text-[19px]">
              Our Story &amp; Milestones
            </Display>
          </View>
          <Text className="shrink-0 text-[12px] font-bold text-[#fb7185]">
            Day {milestone.daysTogether}
          </Text>
        </View>

        <View className="gap-1.5 rounded-[16px] bg-[#0b0d24] p-3.5">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text className="text-[13px] font-semibold text-foreground">
              Next milestone: {milestone.nextMilestoneDays} days
            </Text>
            <Text className="text-[12px] text-accent">
              {milestone.daysLeft} {milestone.daysLeft === 1 ? "day" : "days"} left
            </Text>
          </View>
          <View className="h-[7px] overflow-hidden rounded-full bg-white/10">
            <View
              style={{
                width: `${Math.round(milestone.progress * 100)}%`,
                height: "100%",
                backgroundColor: "#a78bfa",
              }}
            />
          </View>
        </View>

        {wrapped ? (
          <View className="flex-row flex-wrap gap-2.5">
            <StatBox
              label="Messages traded"
              value={String(wrapped.messagesMine + wrapped.messagesTheirs)}
              color="#a78bfa"
            />
            <StatBox
              label="Longest chat streak"
              value={`${wrapped.longestStreak}d`}
              color="#2dd4bf"
            />
            <StatBox
              label="Hearts sent"
              value={String(wrapped.heartsMine + wrapped.heartsTheirs)}
              color="#fb7185"
            />
            <StatBox
              label="Busiest hour"
              value={wrapped.busiestHour === null ? "—" : `${String(wrapped.busiestHour).padStart(2, "0")}:00`}
              color="#fbbf24"
            />
            <StatBox
              label="Capsules & Wishes done"
              value={`${wrapped.capsules} • ${wrapped.wishesDone}`}
              color="#34d399"
            />
            <StatBox
              label="Paired daily Q&As"
              value={String(wrapped.questionsAnswered)}
              color="#818cf8"
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}
