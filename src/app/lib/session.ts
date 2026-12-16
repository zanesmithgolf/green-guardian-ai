import { registerCloudAccount, signInOrMigrate, type CloudProfile } from "./cloud-auth";
import { isCloudConfigured, loadRuntimeConfig } from "./runtime-config";
import { createAccount, findAccount, type StoredAccount } from "./storage";
import { readStoredDocuments, type UserDocuments } from "./user-documents";

export interface AccountSession {
  ok: true;
  account: StoredAccount;
  isNew: boolean;
}

function toStored(profile: CloudProfile): StoredAccount {
  return {
    username: profile.username,
    password: "",
    name: profile.name,
    role: profile.role,
    course: profile.course,
    email: profile.email,
    accessLevel: profile.accessLevel,
    userId: profile.id,
  };
}

async function gateway() {
  const { createGateway } = await import("./supabase-gateway");
  return createGateway();
}

function browserDocuments(username: string): UserDocuments {
  if (typeof localStorage === "undefined") return {};
  return readStoredDocuments(username, localStorage);
}

export async function signInAccount(username: string, password: string): Promise<AccountSession | { ok: false; error: string }> {
  const config = await loadRuntimeConfig();
  if (!isCloudConfigured(config)) {
    const found = findAccount(username, password);
    if (!found) return { ok: false, error: "Incorrect username or password. Please try again." };
    return { ok: true, account: found, isNew: false };
  }

  const local = findAccount(username, password);
  const result = await signInOrMigrate(
    {
      username,
      password,
      localAccount: local,
      localDocuments: browserDocuments(local?.username ?? username.trim()),
    },
    await gateway(),
  );
  if (!result.ok) return result;
  return { ok: true, account: toStored(result.account), isNew: result.isNew };
}

export async function createAccountSession(input: {
  name: string;
  email: string;
  course: string;
  username: string;
  password: string;
  accessLevel: "admin" | "staff";
}): Promise<AccountSession | { ok: false; error: string }> {
  const config = await loadRuntimeConfig();
  if (!isCloudConfigured(config)) {
    const account: StoredAccount = {
      username: input.username,
      password: input.password,
      name: input.name,
      role: input.accessLevel === "staff" ? "Staff Member" : "Superintendent",
      course: input.course,
      email: input.email,
      accessLevel: input.accessLevel,
    };
    const created = createAccount(account);
    if (!created.ok) return { ok: false, error: created.error ?? "Could not create account." };
    return { ok: true, account, isNew: true };
  }

  const result = await registerCloudAccount(
    { ...input, localDocuments: browserDocuments(input.username.trim()) },
    await gateway(),
  );
  if (!result.ok) return result;
  return { ok: true, account: toStored(result.account), isNew: true };
}

export async function restoreCloudSession(): Promise<StoredAccount | null> {
  const config = await loadRuntimeConfig();
  if (!isCloudConfigured(config)) return null;
  const { getSupabase } = await import("./supabase-gateway");
  const supabase = await getSupabase();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const cloud = await gateway();
  const profile = await cloud.getProfile(data.user.id);
  if ("error" in profile || !profile.profile) return null;
  return toStored(profile.profile);
}

export async function signOutCloud(): Promise<void> {
  const config = await loadRuntimeConfig();
  if (!isCloudConfigured(config)) return;
  const { getSupabase } = await import("./supabase-gateway");
  const supabase = await getSupabase();
  await supabase.auth.signOut();
}

export async function pullCloudDocuments(userId: string): Promise<{ docs: UserDocuments } | { error: string }> {
  return (await gateway()).listDocuments(userId);
}

export async function pushCloudDocuments(userId: string, docs: UserDocuments): Promise<{ ok: true } | { ok: false; error: string }> {
  const result = await (await gateway()).saveDocuments(userId, docs);
  return result.error ? { ok: false, error: result.error } : { ok: true };
}

export async function emailAuth(): Promise<{ token: string } | { error: string }> {
  const config = await loadRuntimeConfig();
  if (!isCloudConfigured(config)) {
    return { error: "Email is not configured. Add Supabase and RESEND_API_KEY on the server. Nothing was sent." };
  }
  const { getSupabase } = await import("./supabase-gateway");
  const supabase = await getSupabase();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token ?? "";
  if (!token) return { error: "Sign in again before sending email. Nothing was sent." };
  return { token };
}
