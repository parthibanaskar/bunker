import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { Display } from "@/components/bunker/Display";
import { Icon } from "@/components/bunker/Icon";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { createDiaryItem, type GetDiaryOutput } from "@/lib/api.gen";
import { capsuleCountdown, formatDateTime, formatShortDate } from "@/lib/diary-ui";
import { tick } from "@/lib/haptics";

const PRESETS: readonly { id: string; label: string; days: number }[] = [
  { id: "1d", label: "Tomorrow", days: 1 },
  { id: "7d", label: "1 Week", days: 7 },
  { id: "30d", label: "1 Month", days: 30 },
  { id: "180d", label: "6 Months", days: 180 },
  { id: "365d", label: "1 Year", days: 365 },
];

export function DiaryCapsulesSection({
  data,
  nowMs,
  onReload,
}: {
  data: GetDiaryOutput;
  nowMs: number;
  onReload: () => Promise<void>;
}) {
  const toast = useToast();
  const [body, setBody] = useState("");
  const [selectedPreset, setSelectedPreset] = useState<string>("30d");
  const [customDate, setCustomDate] = useState("");
  const [sealing, setSealing] = useState(false);

  const resolveOpenIso = (): string | null => {
    if (selectedPreset === "custom") {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(customDate.trim());
      if (!m) return null;
      const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 9, 0, 0);
      if (Number.isNaN(d.getTime()) || d.getTime() <= nowMs + 60_000) return null;
      return d.toISOString();
    }
    const preset = PRESETS.find((p) => p.id === selectedPreset) ?? PRESETS[2]!;
    return new Date(nowMs + preset.days * 86_400_000).toISOString();
  };

  const sealCapsule = async () => {
    const clean = body.trim();
    if (!clean) {
      toast.show({ message: "Write a letter to seal inside" });
      return;
    }
    const opensAt = resolveOpenIso();
    if (!opensAt) {
      toast.show({ message: "Pick a valid future date (YYYY-MM-DD)" });
      return;
    }
    setSealing(true);
    try {
      tick();
      await createDiaryItem({
        kind: "capsule",
        body: clean,
        opensAt,
      });
      setBody("");
      setCustomDate("");
      await onReload();
      toast.show({ message: "Time capsule sealed ✨" });
    } catch {
      toast.show({ message: "Couldn't seal capsule right now" });
    } finally {
      setSealing(false);
    }
  };

  const locked = data.capsules.filter((c) => c.body === null);
  const unlocked = data.capsules.filter((c) => c.body !== null).toReversed();

  return (
    <View className="gap-4">
      {/* Seal Composer */}
      <View
        className="gap-3 rounded-[22px] p-4"
        style={{
          backgroundColor: "#15183a",
          borderWidth: 1,
          borderColor: "rgba(167, 139, 250, 0.32)",
        }}
      >
        <View className="flex-row items-center gap-2">
          <Icon sf="hourglass" size={18} color="#a78bfa" />
          <Display medium className="text-[20px]">
            Seal a Time Capsule
          </Display>
        </View>
        <Text className="text-[12px] leading-[17px] text-muted-foreground">
          Stay locked for both of you until the unlock moment arrives.
        </Text>

        <View className="flex-row flex-wrap gap-1.5">
          {PRESETS.map((p) => {
            const active = selectedPreset === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => {
                  tick();
                  setSelectedPreset(p.id);
                }}
                className="rounded-full px-3 py-1.5 active:scale-[0.96]"
                style={{
                  backgroundColor: active ? "#7c4df0" : "#0b0d24",
                  borderWidth: 1,
                  borderColor: active ? "#a78bfa" : "rgba(255,255,255,0.12)",
                }}
              >
                <Text className="text-[12px] font-semibold text-foreground">{p.label}</Text>
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => {
              tick();
              setSelectedPreset("custom");
            }}
            className="rounded-full px-3 py-1.5"
            style={{
              backgroundColor: selectedPreset === "custom" ? "#7c4df0" : "#0b0d24",
              borderWidth: 1,
              borderColor: selectedPreset === "custom" ? "#a78bfa" : "rgba(255,255,255,0.12)",
            }}
          >
            <Text className="text-[12px] font-semibold text-foreground">Custom date</Text>
          </Pressable>
        </View>

        {selectedPreset === "custom" ? (
          <TextInput
            value={customDate}
            onChangeText={setCustomDate}
            placeholder="Unlock date (YYYY-MM-DD, e.g. 2027-02-14)"
            placeholderTextColor="#a6a3cc"
            maxLength={10}
            className="rounded-[14px] bg-[#0b0d24] px-3.5 py-2.5 text-[14px] text-foreground"
            style={{ borderWidth: 1, borderColor: "rgba(167, 139, 250, 0.3)" }}
          />
        ) : null}

        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder="Dear future us..."
          placeholderTextColor="#a6a3cc"
          multiline
          maxLength={4000}
          className="min-h-[104px] rounded-[16px] bg-[#0b0d24] px-3.5 py-3 text-[15px] leading-[22px] text-foreground"
          style={{ borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", textAlignVertical: "top" }}
        />

        <Button onPress={sealCapsule} disabled={sealing || !body.trim()}>
          {sealing ? "Sealing..." : "Seal Capsule"}
        </Button>
      </View>

      {/* Sealed Vault */}
      <View className="gap-2.5">
        <Text className="text-[13px] font-bold uppercase tracking-wider text-muted-foreground">
          Sealed Vault ({locked.length})
        </Text>
        {locked.length === 0 ? (
          <View
            className="items-center rounded-[18px] p-5"
            style={{ backgroundColor: "#15183a", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}
          >
            <Text className="text-[13px] text-muted-foreground">
              No sealed capsules waiting right now. Seal a note above for later!
            </Text>
          </View>
        ) : (
          locked.map((cap) => {
            const status = capsuleCountdown(cap.opensAt, nowMs);
            return (
              <View
                key={cap.id}
                className="flex-row flex-wrap items-center justify-between gap-2 rounded-[18px] p-4"
                style={{
                  backgroundColor: "rgba(21, 24, 58, 0.88)",
                  borderWidth: 1,
                  borderColor: "rgba(167, 139, 250, 0.28)",
                }}
              >
                <View className="flex-row items-center gap-3 flex-1 min-w-[200px] pr-2">
                  <View
                    className="h-10 w-10 items-center justify-center rounded-full"
                    style={{ backgroundColor: "rgba(124, 77, 240, 0.22)" }}
                  >
                    <Icon sf="lock" size={18} color="#a78bfa" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[14px] font-bold text-foreground">
                      From {cap.mine ? data.myName : (data.partnerName ?? "Your person")}
                    </Text>
                    <Text className="text-[12px] text-muted-foreground">
                      Sealed {formatShortDate(cap.createdAt)} • Opens {formatDateTime(cap.opensAt)}
                    </Text>
                  </View>
                </View>

                <View
                  className="rounded-full px-3 py-1"
                  style={{ backgroundColor: "rgba(167, 139, 250, 0.16)" }}
                >
                  <Text className="text-[11px] font-bold text-accent">{status.label}</Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Unlocked Letters */}
      {unlocked.length > 0 ? (
        <View className="gap-2.5">
          <Text className="text-[13px] font-bold uppercase tracking-wider text-accent">
            Opened Capsules ({unlocked.length})
          </Text>
          {unlocked.map((cap) => (
            <View
              key={cap.id}
              className="rounded-[20px] p-4"
              style={{
                backgroundColor: "#15183a",
                borderWidth: 1,
                borderColor: "rgba(45, 212, 191, 0.42)",
              }}
            >
              <View className="flex-row flex-wrap items-center justify-between gap-1.5">
                <View className="flex-row items-center gap-2">
                  <Icon sf="lock.open" size={16} color="#2dd4bf" />
                  <Text className="text-[13px] font-bold text-accent">
                    {cap.mine ? data.myName : (data.partnerName ?? "Your person")}
                  </Text>
                </View>
                <Text className="text-[11px] text-muted-foreground">
                  Sealed {formatShortDate(cap.createdAt)} • Opened {formatShortDate(cap.opensAt)}
                </Text>
              </View>
              <Text className="mt-2.5 text-[15px] leading-[22px] text-foreground">{cap.body}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
