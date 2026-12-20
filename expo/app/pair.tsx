import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Display } from "@/components/bunker/Display";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { ApiError, createBunker, joinBunker, updateProfile } from "@/lib/api.gen";
import { useBunker } from "@/lib/bunker";
import { readable } from "@/lib/layout";
import { signOut } from "@/lib/supabase-auth";
import { cn } from "@/lib/utils";

export default function Pair() {
  const { session, loading, home, refresh, selectRoom } = useBunker();
  const router = useRouter();
  const params = useLocalSearchParams<{ add?: string }>();
  const addingRoom = params.add === "1";
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"create" | "join">("create");
  const [bunkerName, setBunkerName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (home?.me.displayName) setName((n) => n || home.me.displayName);
  }, [home?.me.displayName]);

  if (!loading && !session) return <Redirect href="/welcome" />;
  if (!addingRoom && home?.bunker && home.me.displayName) return <Redirect href="/" />;
  const housed = !addingRoom && Boolean(home?.bunker);

  const submit = async () => {
    if (!name.trim()) return setError("Tell your partner what to call you.");
    if (!housed && mode === "join" && code.trim().length < 4) return setError("Enter the code your partner shared.");
    setBusy(true);
    setError(null);
    try {
      await updateProfile({ displayName: name.trim() });
      if (!housed) {
        const res =
          mode === "create"
            ? await createBunker({ name: bunkerName.trim() })
            : await joinBunker({ code: code.trim() });
        await selectRoom(res.id);
      } else {
        await refresh();
      }
      router.replace("/");
    } catch (e) {
      let msg = "Something went wrong. Try again.";
      if (e instanceof ApiError && e.status < 500) {
        if (typeof e.body === "object" && e.body !== null) {
          const rec = Object.fromEntries(Object.entries(e.body));
          if (typeof rec["error"] === "string" && rec["error"]) msg = rec["error"];
          else if (typeof rec["message"] === "string" && rec["message"]) msg = rec["message"];
          else msg = e.message;
        } else {
          msg = e.message;
        }
      }
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[readable, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 32 }]}>
        <View className="gap-group px-margin">
          <View className="gap-stack">
            <Display className="text-[34px] leading-[40px]">Who's moving in?</Display>
            <Text className="text-[17px] leading-[22px] text-muted-foreground">A bunker holds exactly two people.</Text>
          </View>
          <View className="gap-stack">
            <Text className="text-[13px] text-muted-foreground">Your name</Text>
            <Input value={name} onChangeText={setName} placeholder="What your partner calls you" maxLength={30} textContentType="nickname" accessibilityLabel="Your name" />
          </View>
          {housed ? null : (
            <View className="gap-item">
              <View className="flex-row gap-stack rounded-control bg-secondary p-inline">
                {(["create", "join"] as const).map((m) => (
                  <Pressable
                    key={m}
                    accessibilityRole="button"
                    accessibilityState={{ selected: mode === m }}
                    onPress={() => {
                      setMode(m);
                      setError(null);
                    }}
                    className={cn("min-h-[44px] flex-1 items-center justify-center rounded-[8px]", mode === m ? "bg-primary" : "active:opacity-70")}
                  >
                    <Text className={cn("text-[15px] font-semibold", mode === m ? "text-primary-foreground" : "text-muted-foreground")}>
                      {m === "create" ? "Start a bunker" : "I have a code"}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {mode === "create" ? (
                <Input value={bunkerName} onChangeText={setBunkerName} placeholder="Name it (optional), e.g. The Den" maxLength={40} accessibilityLabel="Bunker name" />
              ) : (
                <Input value={code} onChangeText={(t) => setCode(t.toUpperCase())} placeholder="Invite code" autoCapitalize="characters" autoCorrect={false} maxLength={12} accessibilityLabel="Invite code" />
              )}
              <Text className="text-[13px] text-muted-foreground">
                {mode === "create" ? "You'll get a code to send to your person." : "Ask your person for the code on their Lounge screen."}
              </Text>
            </View>
          )}
          {error ? <Text className="text-[15px] text-destructive">{error}</Text> : null}
          <View className="gap-stack">
            <Button onPress={submit} disabled={busy} className={busy ? "opacity-60" : ""}>
              {busy ? "One moment…" : housed ? "Come in" : mode === "create" ? "Open the bunker" : "Join the bunker"}
            </Button>
            <Button variant="ghost" onPress={() => signOut()}>
              Sign out
            </Button>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
