import { planDocumentSync, type UserDocuments } from "./user-documents.ts";

export interface CloudProfile {
  id: string;
  username: string;
  name: string;
  role: string;
  course: string;
  email: string;
  accessLevel: "admin" | "staff";
}

export interface LocalAccountRecord {
  username: string;
  password: string;
  name: string;
  role: string;
  course: string;
  email: string;
  accessLevel?: "admin" | "staff";
}

export interface CloudGateway {
  lookupEmail(username: string): Promise<{ email: string | null; error?: string }>;
  signIn(email: string, password: string): Promise<{ userId: string } | { error: string; code?: string }>;
  signUp(email: string, password: string): Promise<{ userId: string } | { needsConfirmation: true } | { error: string; code?: string }>;
  getProfile(userId: string): Promise<{ profile: CloudProfile | null } | { error: string }>;
  saveProfile(profile: CloudProfile): Promise<{ error?: string }>;
  listDocuments(userId: string): Promise<{ docs: UserDocuments } | { error: string }>;
  saveDocuments(userId: string, docs: UserDocuments): Promise<{ error?: string }>;
}

export type AuthSuccess = { ok: true; account: CloudProfile; isNew: boolean; migrated: boolean };
export type AuthFailure = { ok: false; error: string };

const USERNAME_RE = /^[A-Za-z0-9._-]{2,40}$/;

export function isUsername(value: string): boolean {
  return USERNAME_RE.test(value);
}

function confirmationFailure(): AuthFailure {
  return {
    ok: false,
    error: "Confirm your email, then sign in. The app stays closed until that confirmation succeeds.",
  };
}

function isCredentialFailure(result: { error: string; code?: string }): boolean {
  const code = result.code ?? "";
  return code === "invalid_credentials" || code === "user_not_found" || /invalid login credentials/i.test(result.error);
}

function isAlreadyRegistered(result: { error: string; code?: string }): boolean {
  const code = result.code ?? "";
  return code === "user_already_exists" || /already registered|already been registered/i.test(result.error);
}

function profileFields(profile: CloudProfile): CloudProfile {
  return {
    id: profile.id,
    username: profile.username,
    name: profile.name,
    role: profile.role,
    course: profile.course,
    email: profile.email,
    accessLevel: profile.accessLevel,
  };
}

async function finishSession(
  userId: string,
  typedName: string,
  email: string,
  local: LocalAccountRecord | null,
  localDocuments: UserDocuments,
  gateway: CloudGateway,
  createdNow: boolean,
): Promise<AuthSuccess | AuthFailure> {
  const existing = await gateway.getProfile(userId);
  if ("error" in existing) return { ok: false, error: existing.error };

  let profile = existing.profile;
  if (!profile) {
    const username = local?.username ?? (typedName.includes("@") ? "" : typedName.trim());
    if (!isUsername(username)) {
      return { ok: false, error: "This sign-in has no course profile yet. Create an account first." };
    }
    const draft = profileFields({
      id: userId,
      username,
      name: local?.name ?? username,
      role: local?.role ?? (local?.accessLevel === "staff" ? "Staff Member" : "Superintendent"),
      course: local?.course ?? "",
      email,
      accessLevel: local?.accessLevel === "staff" ? "staff" : "admin",
    });
    const saved = await gateway.saveProfile(draft);
    if (saved.error) return { ok: false, error: saved.error };
    profile = draft;
  }

  const remote = await gateway.listDocuments(userId);
  if ("error" in remote) return { ok: false, error: remote.error };
  const plan = planDocumentSync(localDocuments, remote.docs);
  if (Object.keys(plan.upload).length > 0) {
    const uploaded = await gateway.saveDocuments(userId, plan.upload);
    if (uploaded.error) return { ok: false, error: uploaded.error };
  }

  return {
    ok: true,
    account: profileFields(profile),
    isNew: createdNow && !local,
    migrated: Object.keys(plan.upload).length > 0,
  };
}

export async function signInOrMigrate(
  input: {
    username: string;
    password: string;
    localAccount: LocalAccountRecord | null;
    localDocuments: UserDocuments;
  },
  gateway: CloudGateway,
): Promise<AuthSuccess | AuthFailure> {
  const username = input.username.trim();
  if (!username || !input.password) return { ok: false, error: "Enter your username and password." };

  const local = input.localAccount
    && input.localAccount.username.toLowerCase() === username.toLowerCase()
    && input.localAccount.password === input.password
    ? input.localAccount
    : null;

  let email: string | null = null;
  if (username.includes("@")) {
    email = username;
  } else {
    const lookedUp = await gateway.lookupEmail(username);
    if (lookedUp.error) return { ok: false, error: `Could not reach the account service. ${lookedUp.error}` };
    email = lookedUp.email ?? local?.email ?? null;
  }

  if (!email && !local) return { ok: false, error: "Incorrect username or password. Please try again." };

  if (email) {
    const signedIn = await gateway.signIn(email, input.password);
    if ("userId" in signedIn) {
      return finishSession(signedIn.userId, username, email, local, input.localDocuments, gateway, false);
    }
    if (signedIn.code === "email_not_confirmed" || /confirm/i.test(signedIn.error)) return confirmationFailure();
    if (!local || !isCredentialFailure(signedIn)) {
      return { ok: false, error: local ? `Could not sign in. ${signedIn.error}` : "Incorrect username or password. Please try again." };
    }
  }

  if (!local) return { ok: false, error: "Incorrect username or password. Please try again." };

  const created = await gateway.signUp(email ?? local.email, input.password);
  if ("needsConfirmation" in created) return confirmationFailure();
  if ("error" in created) {
    if (isAlreadyRegistered(created)) {
      return { ok: false, error: "That email is already registered, but the password did not match. Nothing was changed." };
    }
    return { ok: false, error: created.error };
  }

  return finishSession(created.userId, local.username, local.email, local, input.localDocuments, gateway, true);
}

export async function registerCloudAccount(
  input: {
    name: string;
    email: string;
    course: string;
    username: string;
    password: string;
    accessLevel: "admin" | "staff";
    localDocuments: UserDocuments;
  },
  gateway: CloudGateway,
): Promise<AuthSuccess | AuthFailure> {
  const username = input.username.trim();
  if (!isUsername(username)) {
    return { ok: false, error: "Username must be 2–40 characters: letters, numbers, dots, dashes, or underscores." };
  }

  const created = await gateway.signUp(input.email.trim(), input.password);
  if ("needsConfirmation" in created) return confirmationFailure();
  if ("error" in created) {
    if (isAlreadyRegistered(created)) return { ok: false, error: "That email is already registered. Sign in instead." };
    return { ok: false, error: created.error };
  }

  const profile = profileFields({
    id: created.userId,
    username,
    name: input.name.trim(),
    role: input.accessLevel === "staff" ? "Staff Member" : "Superintendent",
    course: input.course.trim(),
    email: input.email.trim(),
    accessLevel: input.accessLevel,
  });
  const saved = await gateway.saveProfile(profile);
  if (saved.error) {
    if (/duplicate key|username/i.test(saved.error)) return { ok: false, error: "That username is already taken." };
    return { ok: false, error: saved.error };
  }

  const remote = await gateway.listDocuments(created.userId);
  if ("error" in remote) return { ok: false, error: remote.error };
  const plan = planDocumentSync(input.localDocuments, remote.docs);
  if (Object.keys(plan.upload).length > 0) {
    const uploaded = await gateway.saveDocuments(created.userId, plan.upload);
    if (uploaded.error) return { ok: false, error: uploaded.error };
  }

  return { ok: true, account: profile, isNew: true, migrated: Object.keys(plan.upload).length > 0 };
}
