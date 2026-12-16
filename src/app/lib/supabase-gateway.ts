import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { CloudGateway, CloudProfile } from "./cloud-auth";
import { isCloudConfigured, loadRuntimeConfig } from "./runtime-config";
import { isUserDataKey, type UserDocuments } from "./user-documents";

let client: SupabaseClient | null = null;

export async function getSupabase(): Promise<SupabaseClient> {
  const config = await loadRuntimeConfig();
  if (!isCloudConfigured(config)) throw new Error("Supabase is not configured.");
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

function profileFromRow(row: {
  id: string;
  username: string;
  name: string;
  role: string;
  course: string;
  email: string;
  access_level: string;
}): CloudProfile {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role,
    course: row.course,
    email: row.email,
    accessLevel: row.access_level === "staff" ? "staff" : "admin",
  };
}

export async function createGateway(): Promise<CloudGateway> {
  const supabase = await getSupabase();
  return {
    async lookupEmail(username) {
      const { data, error } = await supabase.rpc("email_for_username", { p_username: username });
      if (error) return { email: null, error: error.message };
      return { email: typeof data === "string" && data ? data : null };
    },
    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user) return { error: error?.message ?? "Sign-in failed.", code: error?.code };
      return { userId: data.user.id };
    },
    async signUp(email, password) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) return { error: error.message, code: error.code };
      if (!data.session || !data.user) return { needsConfirmation: true };
      return { userId: data.user.id };
    },
    async getProfile(userId) {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, name, role, course, email, access_level")
        .eq("id", userId)
        .maybeSingle();
      if (error) return { error: error.message };
      if (!data) return { profile: null };
      return { profile: profileFromRow(data) };
    },
    async saveProfile(profile) {
      const { error } = await supabase.from("profiles").upsert({
        id: profile.id,
        username: profile.username,
        name: profile.name,
        role: profile.role,
        course: profile.course,
        email: profile.email,
        access_level: profile.accessLevel,
      });
      return error ? { error: error.message } : {};
    },
    async listDocuments(userId) {
      const { data, error } = await supabase
        .from("user_documents")
        .select("doc_key, data")
        .eq("user_id", userId);
      if (error) return { error: error.message };
      const docs: UserDocuments = {};
      for (const row of data ?? []) {
        if (typeof row.doc_key === "string" && isUserDataKey(row.doc_key)) docs[row.doc_key] = row.data;
      }
      return { docs };
    },
    async saveDocuments(userId, docs) {
      const rows = Object.entries(docs)
        .filter((entry): entry is [string, unknown] => isUserDataKey(entry[0]))
        .map(([docKey, data]) => ({ user_id: userId, doc_key: docKey, data }));
      if (rows.length === 0) return {};
      const { error } = await supabase.from("user_documents").upsert(rows, { onConflict: "user_id,doc_key" });
      return error ? { error: error.message } : {};
    },
  };
}
