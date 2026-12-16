import assert from "node:assert/strict";
import test from "node:test";
import { processSendEmail, textToHtml, type MailMessage, type SendEmailDeps } from "./email-request.ts";
import { deliverWithClient, type MailClient } from "./email-transport.ts";

const ENV = {
  RESEND_API_KEY: "re_test_key",
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "anon",
};

function deps(overrides: Partial<SendEmailDeps> = {}): SendEmailDeps & { calls: MailMessage[][] } {
  const calls: MailMessage[][] = [];
  return {
    env: ENV,
    calls,
    verifyUser: async () => ({ id: "user-1" }),
    deliver: async (_apiKey, _from, messages) => {
      calls.push(messages);
      return { id: "email_123" };
    },
    ...overrides,
  };
}

const body = {
  kind: "report",
  to: ["delivered@resend.dev"],
  subject: "Maintenance report",
  text: "Greens were mowed.",
  clientRequestId: "req-12345678",
};

test("a missing Resend key never calls the sender", async () => {
  let called = false;
  const result = await processSendEmail(
    { authorization: "Bearer token", body },
    deps({
      env: { ...ENV, RESEND_API_KEY: "  " },
      deliver: async () => {
        called = true;
        return { id: "should-not-send" };
      },
    }),
  );
  assert.equal(called, false);
  assert.equal(result.status, 503);
  assert.equal(result.body.ok, false);
  if (!result.body.ok) assert.match(result.body.error, /Nothing was sent/);
});

test("a missing sign-in token never calls the sender", async () => {
  let called = false;
  const result = await processSendEmail(
    { authorization: null, body },
    deps({
      deliver: async () => {
        called = true;
        return { id: "should-not-send" };
      },
    }),
  );
  assert.equal(called, false);
  assert.equal(result.status, 401);
  assert.equal(result.body.ok, false);
});

test("an invalid recipient never calls the sender", async () => {
  let called = false;
  const result = await processSendEmail(
    { authorization: "Bearer token", body: { ...body, to: ["not-an-email"] } },
    deps({
      deliver: async () => {
        called = true;
        return { id: "should-not-send" };
      },
    }),
  );
  assert.equal(called, false);
  assert.equal(result.status, 400);
  assert.equal(result.body.ok, false);
});

test("a provider error is returned as a failure", async () => {
  const result = await processSendEmail(
    { authorization: "Bearer token", body },
    deps({
      deliver: async () => ({ error: "Domain is not verified" }),
    }),
  );
  assert.equal(result.status, 502);
  assert.equal(result.body.ok, false);
  if (!result.body.ok) assert.match(result.body.error, /Email was not sent/);
  if (!result.body.ok) assert.match(result.body.error, /Domain is not verified/);
});

test("a provider response without an id is not success", async () => {
  const result = await processSendEmail(
    { authorization: "Bearer token", body },
    deps({ deliver: async () => ({}) }),
  );
  assert.equal(result.body.ok, false);
});

test("a confirmed provider id is the only success path", async () => {
  const result = await processSendEmail(
    { authorization: "Bearer token", body },
    deps(),
  );
  assert.deepEqual(result, { status: 200, body: { ok: true, id: "email_123" } });
});

test("several recipients are handed to one delivery call", async () => {
  const gateway = deps();
  const result = await processSendEmail(
    {
      authorization: "Bearer token",
      body: { ...body, kind: "schedule", to: ["delivered@resend.dev", "a@club.test"] },
    },
    gateway,
  );
  assert.equal(result.body.ok, true);
  assert.equal(gateway.calls.length, 1);
  assert.deepEqual(gateway.calls[0]?.map(message => message.to[0]), ["delivered@resend.dev", "a@club.test"]);
});

test("message html escapes markup", () => {
  assert.match(textToHtml("<script>alert(1)</script>"), /&lt;script&gt;/);
});

function client(result: { data: { id: string } | { data: { id: string }[] } | null; error: { message: string } | null }): MailClient {
  return {
    emails: { send: async () => result },
    batch: { send: async () => result },
  };
}

test("the Resend client error object is a failure and does not throw", async () => {
  const result = await deliverWithClient(
    client({ data: null, error: { message: "restricted" } }),
    "Green Guardian <onboarding@resend.dev>",
    [{ to: ["delivered@resend.dev"], subject: "Hi", text: "Hi", html: "<p>Hi</p>" }],
    "report/user/req-12345678",
  );
  assert.deepEqual(result, { error: "restricted" });
});

test("a batch response confirms the first message id", async () => {
  const result = await deliverWithClient(
    client({ data: { data: [{ id: "batch_1" }] }, error: null }),
    "Green Guardian <onboarding@resend.dev>",
    [
      { to: ["delivered@resend.dev"], subject: "Hi", text: "Hi", html: "<p>Hi</p>" },
      { to: ["a@club.test"], subject: "Hi", text: "Hi", html: "<p>Hi</p>" },
    ],
    "schedule/user/req-12345678",
  );
  assert.deepEqual(result, { id: "batch_1" });
});
