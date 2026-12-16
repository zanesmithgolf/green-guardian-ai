import assert from "node:assert/strict";
import test from "node:test";
import { registerCloudAccount, signInOrMigrate, type CloudGateway, type CloudProfile, type LocalAccountRecord } from "./cloud-auth.ts";

const LOCAL: LocalAccountRecord = {
  username: "hgraylegends",
  password: "thelegendsclub",
  name: "Hal Gray",
  role: "Head Superintendent",
  course: "The Legends",
  email: "hal@chateauelan.com",
};

function gateway(overrides: Partial<CloudGateway> = {}): CloudGateway & { profiles: CloudProfile[]; docs: Record<string, unknown>[] } {
  const profiles: CloudProfile[] = [];
  const docs: Record<string, unknown>[] = [];
  const base: CloudGateway = {
    lookupEmail: async () => ({ email: null }),
    signIn: async () => ({ error: "Invalid login credentials", code: "invalid_credentials" }),
    signUp: async () => ({ userId: "user-1" }),
    getProfile: async () => ({ profile: profiles[0] ?? null }),
    saveProfile: async profile => {
      profiles.push(profile);
      return {};
    },
    listDocuments: async () => ({ docs: {} }),
    saveDocuments: async (_userId, next) => {
      docs.push(next);
      return {};
    },
  };
  return Object.assign(base, overrides, { profiles, docs });
}

test("an existing cloud user signs in without creating another account", async () => {
  let signedUp = false;
  const profile: CloudProfile = {
    id: "user-1",
    username: "hgraylegends",
    name: "Hal Gray",
    role: "Head Superintendent",
    course: "The Legends",
    email: "hal@chateauelan.com",
    accessLevel: "admin",
  };
  const cloud = gateway({
    lookupEmail: async () => ({ email: profile.email }),
    signIn: async () => ({ userId: profile.id }),
    getProfile: async () => ({ profile }),
    signUp: async () => {
      signedUp = true;
      return { userId: "other" };
    },
  });
  const result = await signInOrMigrate(
    { username: "hgraylegends", password: "thelegendsclub", localAccount: LOCAL, localDocuments: { tasks: [{ id: "local" }] } },
    cloud,
  );
  assert.equal(result.ok, true);
  assert.equal(signedUp, false);
  if (result.ok) {
    assert.equal(result.account.username, "hgraylegends");
    assert.equal(result.isNew, false);
    assert.equal("password" in result.account, false);
  }
});

test("a matching device account is copied to the cloud on first sign-in", async () => {
  const cloud = gateway();
  const result = await signInOrMigrate(
    {
      username: "hgraylegends",
      password: "thelegendsclub",
      localAccount: LOCAL,
      localDocuments: { tasks: [{ id: "mow" }], annualBudget: 180000 },
    },
    cloud,
  );
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.migrated, true);
  assert.equal(cloud.profiles.length, 1);
  assert.equal(JSON.stringify(cloud.profiles[0]).includes("thelegendsclub"), false);
  assert.deepEqual(cloud.docs[0], { tasks: [{ id: "mow" }], annualBudget: 180000 });
});

test("email confirmation is an error and does not open the app", async () => {
  const cloud = gateway({
    signUp: async () => ({ needsConfirmation: true }),
  });
  const result = await signInOrMigrate(
    { username: "hgraylegends", password: "thelegendsclub", localAccount: LOCAL, localDocuments: { tasks: [] } },
    cloud,
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /Confirm your email/);
  assert.equal(cloud.profiles.length, 0);
  assert.equal(cloud.docs.length, 0);
});

test("a wrong password with no device account does not create a cloud user", async () => {
  let signedUp = false;
  const cloud = gateway({
    signUp: async () => {
      signedUp = true;
      return { userId: "new" };
    },
  });
  const result = await signInOrMigrate(
    { username: "nobody", password: "wrong-password", localAccount: null, localDocuments: {} },
    cloud,
  );
  assert.equal(result.ok, false);
  assert.equal(signedUp, false);
});

test("registration stores the profile without the password", async () => {
  const cloud = gateway();
  const result = await registerCloudAccount(
    {
      name: "Ada Lovelace",
      email: "ada@club.test",
      course: "Pine Club",
      username: "ada_club",
      password: "correct-horse",
      accessLevel: "admin",
      localDocuments: { staff: [{ name: "Ada" }] },
    },
    cloud,
  );
  assert.equal(result.ok, true);
  assert.equal(JSON.stringify(cloud.profiles[0]).includes("correct-horse"), false);
  assert.equal(cloud.profiles[0]?.email, "ada@club.test");
  assert.deepEqual(cloud.docs[0], { staff: [{ name: "Ada" }] });
});

test("registration waits for email confirmation instead of reporting success", async () => {
  const cloud = gateway({ signUp: async () => ({ needsConfirmation: true }) });
  const result = await registerCloudAccount(
    {
      name: "Ada Lovelace",
      email: "ada@club.test",
      course: "Pine Club",
      username: "ada_club",
      password: "correct-horse",
      accessLevel: "staff",
      localDocuments: {},
    },
    cloud,
  );
  assert.equal(result.ok, false);
  assert.equal(cloud.profiles.length, 0);
});
