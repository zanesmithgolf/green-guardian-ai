import assert from "node:assert/strict";
import test from "node:test";
import { requestAppEmail } from "./email-client.ts";

const input = {
  kind: "report" as const,
  to: ["delivered@resend.dev"],
  subject: "Report",
  text: "Hello",
  accessToken: "token",
  clientRequestId: "req-12345678",
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

test("a failed response is not treated as sent", async () => {
  const result = await requestAppEmail(input, async () => jsonResponse(503, {
    ok: false,
    error: "Email is not configured. Nothing was sent.",
  }));
  assert.deepEqual(result, { sent: false, error: "Email is not configured. Nothing was sent." });
});

test("a network failure is not treated as sent", async () => {
  const result = await requestAppEmail(input, async () => {
    throw new Error("offline");
  });
  assert.equal(result.sent, false);
  if (!result.sent) assert.match(result.error, /Nothing was sent/);
});

test("success requires an id from the server", async () => {
  const missing = await requestAppEmail(input, async () => jsonResponse(200, { ok: true }));
  assert.equal(missing.sent, false);

  const sent = await requestAppEmail(input, async () => jsonResponse(200, { ok: true, id: "email_123" }));
  assert.deepEqual(sent, { sent: true, id: "email_123" });
});

test("sending without a cloud session does not call the server", async () => {
  let called = false;
  const result = await requestAppEmail({ ...input, accessToken: null }, async () => {
    called = true;
    return jsonResponse(200, { ok: true, id: "email_123" });
  });
  assert.equal(called, false);
  assert.equal(result.sent, false);
});
