import { createClient } from "@supabase/supabase-js";
import type { SendEmailEnv } from "./email-request.ts";

export async function verifySupabaseUser(
  token: string,
  env: SendEmailEnv,
): Promise<{ id: string } | { error: string }> {
  const url = env.SUPABASE_URL?.trim() || env.VITE_SUPABASE_URL?.trim() || "";
  const anonKey = env.SUPABASE_ANON_KEY?.trim() || env.VITE_SUPABASE_ANON_KEY?.trim() || "";
  if (!url || !anonKey) return { error: "Supabase is not configured." };

  try {
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) return { error: "Your sign-in expired or could not be verified." };
    return { id: data.user.id };
  } catch {
    return { error: "Your sign-in could not be verified." };
  }
}
