import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Display } from "@/components/bunker/Display";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useBunker } from "@/lib/bunker";
import { readable } from "@/lib/layout";
import {
  isValidE164,
  normalizePhone,
  signInWithPhone,
  signUpWithPhone,
  verifyPhoneOtp,
} from "@/lib/phone-auth";
import { useThemeColors } from "@/lib/theme";

function authProblem(code: string, mode: "in" | "up"): string {
  if (code === "phone_provider_disabled") {
    return "Phone sign-in isn't enabled on the backend yet. Enable Phone Auth in your Supabase settings.";
  }
  if (mode === "in") {
    if (code === "phone_not_confirmed") return "Your phone number isn't confirmed yet.";
    return "That phone number and password don't match.";
  }
  if (code === "weak_password") {
    return "That password is too common and easy to guess. Pick a more unusual one, like a few random words with a number.";
  }
  if (code === "user_already_exists" || code === "phone_exists") {
    return "There's already an account with that phone number. Sign in instead.";
  }
  if (code === "over_sms_send_rate_limit" || code === "over_request_rate_limit") {
    return "Too many tries just now. Wait a minute and try again.";
  }
  if (code === "validation_failed") {
    return "Enter your phone number with country code (e.g. +919876543210).";
  }
  return "Couldn't create that account. Check your connection and try again.";
}

export default function Welcome() {
  const { session, loading } = useBunker();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const [mode, setMode] = useState<"in" | "up">("up");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [awaitingOtp, setAwaitingOtp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: "error" | "sent"; text: string } | null>(null);

  if (!loading && session) return <Redirect href="/" />;

  const submit = async () => {
    const normalized = normalizePhone(phone);
    if (!isValidE164(normalized)) {
      return setNote({
        kind: "error",
        text: "Enter your phone number with country code (e.g. +919876543210).",
      });
    }
    if (awaitingOtp) {
      const code = otp.trim();
      if (code.length < 4) {
        return setNote({ kind: "error", text: "Enter the verification code sent to your phone." });
      }
      setBusy(true);
      setNote(null);
      try {
        await verifyPhoneOtp(normalized, code);
      } catch {
        setNote({ kind: "error", text: "That code didn't work or expired. Try again." });
      } finally {
        setBusy(false);
      }
      return;
    }
    if (password.length < 8) {
      return setNote({ kind: "error", text: "Use a password of at least 8 characters." });
    }
    setBusy(true);
    setNote(null);
    try {
      if (mode === "in") {
        await signInWithPhone(normalized, password);
      } else {
        const { needsConfirmation } = await signUpWithPhone(normalized, password);
        if (needsConfirmation) {
          setAwaitingOtp(true);
          setNote({ kind: "sent", text: `We sent a code to ${normalized}. Enter it below to finish.` });
        }
      }
    } catch (e) {
      const code = typeof e === "object" && e !== null && "code" in e ? String(e.code) : "";
      setNote({ kind: "error", text: authProblem(code, mode) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <View style={{ height: 360 }}>
          <Image source={require("../assets/room.jpg")} style={{ width: "100%", height: "100%" }} contentFit="cover" contentPosition="top" accessibilityLabel="A dark room with a violet neon strip and a window onto a city at night" />
          <LinearGradient colors={["transparent", c.background]} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 200 }} />
          <View className="absolute bottom-0 left-0 right-0 px-margin">
            <Display className="text-[52px] leading-[60px]">Bunker</Display>
            <Text className="text-[17px] leading-[22px] text-muted-foreground">A little home for the two of you.</Text>
          </View>
        </View>
        <View style={readable} className="gap-item px-margin pt-group">
          <Input
            value={phone}
            onChangeText={setPhone}
            placeholder="Phone number (e.g. +919876543210)"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            editable={!awaitingOtp}
            accessibilityLabel="Phone number"
          />
          {awaitingOtp ? (
            <Input
              value={otp}
              onChangeText={setOtp}
              placeholder="Verification code"
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="sms-otp"
              onSubmitEditing={submit}
              accessibilityLabel="Verification code"
            />
          ) : (
            <Input
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              secureTextEntry
              textContentType={mode === "in" ? "password" : "newPassword"}
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              onSubmitEditing={submit}
              accessibilityLabel="Password"
            />
          )}
          {note ? <Text className={note.kind === "error" ? "text-[15px] text-destructive" : "text-[15px] text-accent"}>{note.text}</Text> : null}
          <Button onPress={submit} disabled={busy} className={busy ? "opacity-60" : ""}>
            {busy ? "One moment…" : awaitingOtp ? "Verify code" : mode === "in" ? "Sign in" : "Create account"}
          </Button>
          <Pressable
            accessibilityRole="button"
            className="min-h-[44px] items-center justify-center active:opacity-70"
            onPress={() => {
              setMode(mode === "in" ? "up" : "in");
              setAwaitingOtp(false);
              setOtp("");
              setNote(null);
            }}
          >
            <Text className="text-[15px] text-muted-foreground">{mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
