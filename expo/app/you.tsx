import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Display } from "@/components/bunker/Display";
import { Icon } from "@/components/bunker/Icon";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { updateBunker, updateProfile } from "@/lib/api.gen";
import { useBunker } from "@/lib/bunker";
import { readable } from "@/lib/layout";
import { signOut } from "@/lib/supabase-auth";
import { useThemeColors } from "@/lib/theme";

export default function You() {
  const { home, session, setHome, refresh, leaveRoom } = useBunker();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const toast = useToast();
  const [name, setName] = useState(home?.me.displayName ?? "");
  const [bunkerName, setBunkerName] = useState(home?.bunker?.name ?? "");
  const [busy, setBusy] = useState(false);
  const bunker = home?.bunker;
  const changed = name.trim() !== (home?.me.displayName ?? "") || bunkerName.trim() !== (bunker?.name ?? "");

  const save = async () => {
    if (!name.trim() || !bunkerName.trim()) return;
    setBusy(true);
    try {
      await Promise.all([updateProfile({ displayName: name.trim() }), updateBunker({ name: bunkerName.trim() })]);
      setHome((h) => ({ ...h, me: { ...h.me, displayName: name.trim() }, bunker: h.bunker ? { ...h.bunker, name: bunkerName.trim() } : h.bunker }));
      toast.show({ message: "Saved" });
    } catch {
      toast.show({ message: "Couldn't save. Try again." });
      refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ headerShown: true, title: "You two", headerBackTitle: "Lounge" }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[readable, { paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 32 }]}>
        <View className="gap-group">
          <View className="gap-item">
            <View className="gap-stack">
              <Text className="text-[13px] text-muted-foreground">Your name</Text>
              <Input value={name} onChangeText={setName} maxLength={30} accessibilityLabel="Your name" />
            </View>
            <View className="gap-stack">
              <Text className="text-[13px] text-muted-foreground">Bunker name</Text>
              <Input value={bunkerName} onChangeText={setBunkerName} maxLength={40} accessibilityLabel="Bunker name" />
            </View>
            {changed ? (
              <Button onPress={save} disabled={busy || !name.trim() || !bunkerName.trim()}>
                {busy ? "Saving…" : "Save"}
              </Button>
            ) : null}
          </View>

          {bunker ? (
            <View className="gap-stack">
              <Text className="text-[13px] text-muted-foreground">{bunker.partner ? `Living here with ${bunker.partner.displayName}` : "Invite code — send it to your person"}</Text>
              {bunker.partner ? null : (
                <View className="flex-row items-center gap-item">
                  <Display className="flex-1 text-[34px] leading-[42px] text-accent" style={{ letterSpacing: 6 }} selectable>
                    {bunker.inviteCode}
                  </Display>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => Share.share({ message: `Join my Bunker — open the app and enter this code: ${bunker.inviteCode}` }).catch(() => {})}
                    className="min-h-[44px] flex-row items-center gap-stack rounded-full bg-primary px-inset active:opacity-80"
                  >
                    <Icon sf="square.and.arrow.up" size={18} color={c.primaryForeground} />
                    <Text className="text-[15px] font-semibold text-primary-foreground">Share</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ) : null}

          <View className="gap-stack">
            <Text className="text-[13px] text-muted-foreground">Signed in as {session?.user.email ?? session?.user.phone ?? "you"}</Text>
            <Button
              variant="tinted"
              onPress={() => {
                leaveRoom();
                router.replace("/");
              }}
            >
              Switch room
            </Button>
            <Button variant="tinted" onPress={() => signOut()}>
              Sign out
            </Button>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
