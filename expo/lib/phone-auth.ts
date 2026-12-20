import { supabase } from "../integrations/supabase/client";

const E164_RE = /^\+[1-9]\d{6,14}$/;

/** Strip formatting characters (spaces, hyphens, parentheses) from a phone input. */
export function normalizePhone(raw: string): string {
  return raw.replace(/[\s\-()]/g, "").trim();
}

/** Check whether a normalized phone string is valid E.164 (e.g. +919876543210). */
export function isValidE164(phone: string): boolean {
  return E164_RE.test(phone);
}

/** Sign in with an E.164 phone number and password. */
export async function signInWithPhone(phone: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ phone, password });
  if (error) throw error;
}

/** Create an account with an E.164 phone number and password. */
export async function signUpWithPhone(
  phone: string,
  password: string,
): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({ phone, password });
  if (error) throw error;
  return { needsConfirmation: data.session === null };
}

/** Verify the SMS confirmation code sent after phone sign-up. */
export async function verifyPhoneOtp(phone: string, token: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
  if (error) throw error;
}
