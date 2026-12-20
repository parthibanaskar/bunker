import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Pressable, TextInput, useWindowDimensions, View } from "react-native";

import { Display } from "@/components/bunker/Display";
import { Icon } from "@/components/bunker/Icon";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { supabase } from "@/integrations/supabase/client";
import { createDiaryItem, deleteDiaryItem, type GetDiaryOutput, startPhoto } from "@/lib/api.gen";
import {
  formatShortDate,
  MOOD_TAGS,
  moodInfo,
  TILE_ACCENTS,
  TILE_KIND_OPTIONS,
} from "@/lib/diary-ui";
import { tick } from "@/lib/haptics";
import { READABLE_WIDTH } from "@/lib/layout";
import { ago } from "@/lib/time";

type Vibe = GetDiaryOutput["myVibe"];
type Tile = GetDiaryOutput["tiles"][number];
type MoodStat = GetDiaryOutput["moodStats"][number];
type TileKind = "quote" | "memory" | "date" | "song" | "swatch" | "photo";

function VibeCheckCard({
  who,
  vibe,
  accent,
  nowMs,
  onPressUpdate,
}: {
  who: string;
  vibe: Vibe;
  accent: string;
  nowMs: number;
  onPressUpdate?: () => void;
}) {
  const info = moodInfo(vibe?.mood ?? "warm");
  const energy = vibe?.energy ?? 3;

  return (
    <Pressable
      onPress={onPressUpdate}
      disabled={!onPressUpdate}
      className="flex-1 rounded-[20px] p-3.5 active:scale-[0.98]"
      style={{
        minWidth: 0,
        backgroundColor: "rgba(21, 24, 58, 0.88)",
        borderWidth: 1,
        borderColor: vibe ? `${info.color}66` : "rgba(196, 181, 253, 0.16)",
      }}
    >
      <View className="flex-row items-center justify-between gap-1.5">
        <Text className="flex-1 min-w-0 text-[12px] font-semibold text-muted-foreground" numberOfLines={1}>
          {who}
        </Text>
        <Text className="shrink-0 text-[17px]">{vibe ? info.emoji : "🌙"}</Text>
      </View>

      <Text className="mt-1 text-[15px] font-bold leading-[20px]" style={{ color: vibe ? info.color : accent }}>
        {vibe ? info.label : "No check-in yet"}
      </Text>

      <View className="mt-2 flex-row items-center gap-1">
        {[1, 2, 3, 4, 5].map((dot) => (
          <View
            key={dot}
            style={{
              flex: 1,
              maxWidth: 16,
              height: 4,
              borderRadius: 99,
              backgroundColor: dot <= energy && vibe ? info.color : "rgba(255,255,255,0.12)",
            }}
          />
        ))}
      </View>

      <Text className="mt-2 text-[12px] leading-[16px] text-foreground/85" numberOfLines={2}>
        {vibe?.note ? `“${vibe.note}”` : onPressUpdate ? "Tap to share vibe" : "Waiting on check-in"}
      </Text>

      {vibe ? (
        <Text className="mt-1.5 text-[10px] text-muted-foreground">
          {ago(new Date(vibe.updatedAt).getTime(), nowMs)}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function DiaryMoodBoard({
  data,
  nowMs,
  onReload,
}: {
  data: GetDiaryOutput;
  nowMs: number;
  onReload: () => Promise<void>;
}) {
  const toast = useToast();
  const win = useWindowDimensions();
  const wide = win.width >= 680;
  const cardBasis = wide ? "31.5%" : "48%";

  const [editingVibe, setEditingVibe] = useState(false);
  const [selectedMood, setSelectedMood] = useState(data.myVibe?.mood ?? "warm");
  const [energy, setEnergy] = useState(data.myVibe?.energy ?? 4);
  const [vibeNote, setVibeNote] = useState(data.myVibe?.note ?? "");
  const [savingVibe, setSavingVibe] = useState(false);

  const [addingTile, setAddingTile] = useState(false);
  const [tileKind, setTileKind] = useState<TileKind>("quote");
  const [tileTitle, setTileTitle] = useState("");
  const [tileText, setTileText] = useState("");
  const [tileAccent, setTileAccent] = useState<string>(TILE_ACCENTS[0]!);
  const [tileEmoji, setTileEmoji] = useState("✨");
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [pickedMime, setPickedMime] = useState<"image/jpeg" | "image/png" | "image/webp" | "image/heic">("image/jpeg");
  const [savingTile, setSavingTile] = useState(false);
  const [filterKind, setFilterKind] = useState<TileKind | "all">("all");

  const saveVibe = async () => {
    setSavingVibe(true);
    try {
      tick();
      await createDiaryItem({
        kind: "vibe",
        mood: selectedMood,
        energy,
        note: vibeNote.trim(),
      });
      setEditingVibe(false);
      await onReload();
      toast.show({ message: "Vibe updated" });
    } catch {
      toast.show({ message: "Couldn't update vibe right now" });
    } finally {
      setSavingVibe(false);
    }
  };

  const pickPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        toast.show({ message: "Photo permission needed to pin a picture" });
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.78,
        allowsEditing: true,
      });
      if (res.canceled || !res.assets[0]) return;
      const asset = res.assets[0];
      const mime = asset.mimeType;
      const normalized =
        mime === "image/png" || mime === "image/webp" || mime === "image/heic" ? mime : "image/jpeg";
      setPickedUri(asset.uri);
      setPickedMime(normalized);
    } catch {
      toast.show({ message: "Couldn't open image picker" });
    }
  };

  const saveTile = async () => {
    const title = tileTitle.trim();
    if (!title) {
      toast.show({ message: "Add a short title first" });
      return;
    }
    if (tileKind === "photo" && !pickedUri) {
      toast.show({ message: "Choose a photo to pin" });
      return;
    }
    setSavingTile(true);
    try {
      let photoPath: string | undefined;
      if (tileKind === "photo" && pickedUri) {
        const slot = await startPhoto({ contentType: pickedMime });
        const bytes = await (await fetch(pickedUri)).arrayBuffer();
        const up = await supabase.storage
          .from("chat-photos")
          .uploadToSignedUrl(slot.path, slot.token, bytes, { contentType: pickedMime });
        if (up.error) throw up.error;
        photoPath = slot.path;
      }

      tick();
      await createDiaryItem({
        kind: "tile",
        tileKind,
        title,
        body: tileText.trim(),
        accent: tileAccent,
        emoji: tileEmoji,
        photoPath,
      });
      setTileTitle("");
      setTileText("");
      setPickedUri(null);
      setAddingTile(false);
      await onReload();
      toast.show({ message: "Pinned to mood board" });
    } catch {
      toast.show({ message: "Couldn't pin this tile" });
    } finally {
      setSavingTile(false);
    }
  };

  const removeTile = async (tile: Tile) => {
    try {
      tick();
      await deleteDiaryItem({ kind: "journal", id: tile.id });
      await onReload();
    } catch {
      toast.show({ message: "Couldn't remove that tile" });
    }
  };

  const totalMoodCount = data.moodStats.reduce((sum, s) => sum + s.count, 0);
  const shownTiles = filterKind === "all" ? data.tiles : data.tiles.filter((t) => t.kind === filterKind);
  const maxBoardW = Math.min(win.width - 32, READABLE_WIDTH + 180);

  return (
    <View className="gap-4 self-center w-full" style={{ maxWidth: maxBoardW }}>
      {/* Live Partner + Self Vibe Check-Ins */}
      <View className="flex-row gap-3">
        <VibeCheckCard
          who={data.myName}
          vibe={data.myVibe}
          accent="#a78bfa"
          nowMs={nowMs}
          onPressUpdate={() => setEditingVibe((v) => !v)}
        />
        <VibeCheckCard
          who={data.partnerName ?? "Your person"}
          vibe={data.partnerVibe}
          accent="#2dd4bf"
          nowMs={nowMs}
        />
      </View>

      {/* Vibe Check-in Drawer */}
      {editingVibe ? (
        <View
          className="gap-3 rounded-[22px] p-4"
          style={{
            backgroundColor: "#15183a",
            borderWidth: 1,
            borderColor: "rgba(167, 139, 250, 0.35)",
          }}
        >
          <View className="flex-row items-center justify-between">
            <Display medium className="text-[18px]">
              How do you feel right now?
            </Display>
            <Pressable onPress={() => setEditingVibe(false)}>
              <Text className="text-[13px] text-muted-foreground">Close</Text>
            </Pressable>
          </View>

          <View className="flex-row flex-wrap gap-2">
            {MOOD_TAGS.map((m) => {
              const active = selectedMood === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => {
                    tick();
                    setSelectedMood(m.id);
                  }}
                  className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5 active:scale-[0.96]"
                  style={{
                    backgroundColor: active ? `${m.color}30` : "#0b0d24",
                    borderWidth: 1,
                    borderColor: active ? m.color : "rgba(255,255,255,0.12)",
                  }}
                >
                  <Text className="text-[14px]">{m.emoji}</Text>
                  <Text className="text-[12px] font-semibold text-foreground">{m.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <View className="flex-row items-center justify-between">
            <Text className="text-[12px] font-medium text-muted-foreground">Social energy</Text>
            <View className="flex-row gap-2">
              {[1, 2, 3, 4, 5].map((lv) => (
                <Pressable
                  key={lv}
                  onPress={() => {
                    tick();
                    setEnergy(lv);
                  }}
                  className="h-7 w-7 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: energy === lv ? "#7c4df0" : "#0b0d24",
                    borderWidth: 1,
                    borderColor: energy === lv ? "#a78bfa" : "rgba(255,255,255,0.14)",
                  }}
                >
                  <Text className="text-[12px] font-bold text-foreground">{lv}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <TextInput
            value={vibeNote}
            onChangeText={setVibeNote}
            placeholder="One short thought (tea, work, missing you)..."
            placeholderTextColor="#a6a3cc"
            maxLength={180}
            className="rounded-[14px] bg-[#0b0d24] px-3.5 py-2.5 text-[14px] text-foreground"
            style={{ borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" }}
          />

          <Button onPress={saveVibe} disabled={savingVibe}>
            {savingVibe ? "Saving..." : "Update Vibe"}
          </Button>
        </View>
      ) : null}

      {/* Mood Spectrum Bar */}
      {totalMoodCount > 0 ? (
        <View
          className="gap-2 rounded-[18px] p-3.5"
          style={{ backgroundColor: "#15183a", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}
        >
          <View className="flex-row items-center justify-between">
            <Text className="text-[12px] font-semibold text-foreground/90">Recent Mood Palette</Text>
            <Text className="text-[11px] text-muted-foreground">{totalMoodCount} logged moments</Text>
          </View>
          <View className="h-[8px] flex-row overflow-hidden rounded-full bg-[#0b0d24]">
            {data.moodStats.map((s: MoodStat) => {
              const info = moodInfo(s.mood);
              return (
                <View
                  key={s.mood}
                  style={{
                    flex: s.count,
                    backgroundColor: info.color,
                  }}
                />
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Mood Board Pinboard Header + Action */}
      <View className="flex-row items-center justify-between gap-3 pt-1">
        <View className="flex-1 min-w-0">
          <Display medium className="text-[20px]">
            Shared Mood Board
          </Display>
          <Text className="text-[12px] leading-[16px] text-muted-foreground">
            Pin photos, lyrics, date ideas &amp; aesthetic scraps together
          </Text>
        </View>
        <Pressable
          onPress={() => {
            tick();
            setAddingTile((v) => !v);
          }}
          className="shrink-0 flex-row items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 active:scale-[0.96]"
        >
          <Icon sf={addingTile ? "xmark" : "plus"} size={14} color="#FFFFFF" />
          <Text className="text-[13px] font-semibold text-primary-foreground">
            {addingTile ? "Cancel" : "Pin Tile"}
          </Text>
        </Pressable>
      </View>

      {/* Add Tile Composer */}
      {addingTile ? (
        <View
          className="gap-3 rounded-[22px] p-4"
          style={{
            backgroundColor: "#15183a",
            borderWidth: 1,
            borderColor: `${tileAccent}66`,
          }}
        >
          <View className="flex-row flex-wrap gap-2">
            {TILE_KIND_OPTIONS.map((opt) => {
              const active = tileKind === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    tick();
                    setTileKind(opt.id);
                    setTileEmoji(opt.emoji);
                  }}
                  className="flex-row items-center gap-1 rounded-full px-3 py-1.5"
                  style={{
                    backgroundColor: active ? `${tileAccent}2c` : "#0b0d24",
                    borderWidth: 1,
                    borderColor: active ? tileAccent : "rgba(255,255,255,0.12)",
                  }}
                >
                  <Text className="text-[12px]">{opt.emoji}</Text>
                  <Text className="text-[12px] font-semibold text-foreground">{opt.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={tileTitle}
            onChangeText={setTileTitle}
            placeholder="Title (e.g. Late night drive playlist, Rainy coffee...)"
            placeholderTextColor="#a6a3cc"
            maxLength={60}
            className="rounded-[14px] bg-[#0b0d24] px-3.5 py-2.5 text-[14px] font-semibold text-foreground"
            style={{ borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" }}
          />

          {tileKind === "photo" ? (
            <View className="gap-2">
              <Pressable
                onPress={pickPhoto}
                className="flex-row items-center justify-center gap-2 rounded-[14px] border border-dashed py-3 active:opacity-80"
                style={{ borderColor: tileAccent, backgroundColor: "#0b0d24" }}
              >
                <Icon sf="photo" size={18} color={tileAccent} />
                <Text className="text-[13px] font-semibold text-foreground">
                  {pickedUri ? "Change photo" : "Pick photo from gallery"}
                </Text>
              </Pressable>
              {pickedUri ? (
                <Image
                  source={{ uri: pickedUri }}
                  style={{ width: "100%", height: 150, borderRadius: 14 }}
                  contentFit="cover"
                />
              ) : null}
            </View>
          ) : null}

          <TextInput
            value={tileText}
            onChangeText={setTileText}
            placeholder={
              tileKind === "song"
                ? "Lyric line or why this song hits..."
                : tileKind === "date"
                  ? "Where, when, and what snacks we're bringing..."
                  : "Caption, quote, or little note..."
            }
            placeholderTextColor="#a6a3cc"
            multiline
            maxLength={500}
            className="min-h-[78px] rounded-[14px] bg-[#0b0d24] px-3.5 py-2.5 text-[14px] text-foreground"
            style={{ borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", textAlignVertical: "top" }}
          />

          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text className="text-[12px] text-muted-foreground">Card accent</Text>
            <View className="flex-row gap-2">
              {TILE_ACCENTS.map((hex) => (
                <Pressable
                  key={hex}
                  onPress={() => setTileAccent(hex)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 99,
                    backgroundColor: hex,
                    borderWidth: tileAccent === hex ? 3 : 0,
                    borderColor: "#FFFFFF",
                  }}
                />
              ))}
            </View>
          </View>

          <Button onPress={saveTile} disabled={savingTile}>
            {savingTile ? "Pinning..." : "Pin to Mood Board"}
          </Button>
        </View>
      ) : null}

      {/* Filter Row */}
      {data.tiles.length > 0 ? (
        <View className="flex-row flex-wrap gap-1.5">
          {(["all", "photo", "quote", "memory", "date", "song", "swatch"] as const).map((k) => {
            const active = filterKind === k;
            return (
              <Pressable
                key={k}
                onPress={() => setFilterKind(k)}
                className="rounded-full px-3 py-1"
                style={{
                  backgroundColor: active ? "#7c4df0" : "#15183a",
                  borderWidth: 1,
                  borderColor: active ? "#a78bfa" : "rgba(255,255,255,0.08)",
                }}
              >
                <Text className="text-[11px] font-semibold capitalize text-foreground">{k}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Pinboard Tiles Grid */}
      {shownTiles.length === 0 ? (
        <View
          className="items-center rounded-[22px] p-6"
          style={{ backgroundColor: "#15183a", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}
        >
          <Text className="text-[28px]">📌</Text>
          <Text className="mt-2 text-[15px] font-semibold text-foreground">Your mood board is a blank canvas</Text>
          <Text className="mt-1 text-center text-[13px] text-muted-foreground">
            Tap &ldquo;Pin Tile&rdquo; to collect shared photos, date sparks, song lyrics &amp; quotes.
          </Text>
        </View>
      ) : (
        <View className="flex-row flex-wrap gap-3">
          {shownTiles.map((tile) => (
            <View
              key={tile.id}
              className="justify-between overflow-hidden rounded-[20px] p-3.5"
              style={{
                flexBasis: cardBasis,
                flexGrow: 1,
                minWidth: 140,
                backgroundColor: "rgba(21, 24, 58, 0.88)",
                borderWidth: 1,
                borderColor: `${tile.accent}55`,
                minHeight: tile.photoUrl ? 195 : 132,
              }}
            >
              <View>
                <View
                  style={{
                    position: "absolute",
                    top: -14,
                    left: -14,
                    right: -14,
                    height: 4,
                    backgroundColor: tile.accent,
                  }}
                />
                <View className="flex-row items-center justify-between pt-1">
                  <View
                    className="flex-row items-center gap-1 rounded-full px-2 py-0.5"
                    style={{ backgroundColor: `${tile.accent}24` }}
                  >
                    <Text className="text-[11px]">{tile.emoji}</Text>
                    <Text className="text-[10px] font-bold uppercase" style={{ color: tile.accent }}>
                      {tile.kind === "__unknown__" ? "tile" : tile.kind}
                    </Text>
                  </View>
                  {tile.mine ? (
                    <Pressable onPress={() => removeTile(tile)} hitSlop={8}>
                      <Icon sf="trash" size={14} color="#a6a3cc" />
                    </Pressable>
                  ) : null}
                </View>

                {tile.photoUrl ? (
                  <Image
                    source={{ uri: tile.photoUrl }}
                    style={{ width: "100%", height: 112, borderRadius: 12, marginTop: 8 }}
                    contentFit="cover"
                  />
                ) : null}

                <Text className="mt-2 text-[14px] font-bold leading-[18px] text-foreground">{tile.title}</Text>
                {tile.text ? (
                  <Text className="mt-1 text-[12px] leading-[17px] text-foreground/80">{tile.text}</Text>
                ) : null}
              </View>

              <Text className="mt-2.5 text-[10px] text-muted-foreground">
                {tile.mine ? data.myName : (data.partnerName ?? "Partner")} • {formatShortDate(tile.createdAt)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
