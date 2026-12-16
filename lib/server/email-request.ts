export const EMAIL_NOT_CONFIGURED =
  "Email is not configured. Add RESEND_API_KEY on the server. Nothing was sent.";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REQUEST_ID_RE = /^[A-Za-z0-9_-]{8,80}$/;

export interface MailMessage {
  to: string[];
  subject: string;
  text: string;
  html: string;
}

export interface SendEmailEnv {
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}

export interface SendEmailDeps {
  env: SendEmailEnv;
  verifyUser: (token: string, env: SendEmailEnv) => Promise<{ id: string } | { error: string }>;
  deliver: (
    apiKey: string,
    from: string,
    messages: MailMessage[],
    idempotencyKey: string,
  ) => Promise<{ id?: string; error?: string }>;
}

export type SendEmailResult = {
  status: number;
  body: { ok: false; error: string } | { ok: true; id: string };
};

export function defaultFromAddress(env: SendEmailEnv): string {
  const from = env.RESEND_FROM?.trim();
  return from || "Green Guardian <onboarding@resend.dev>";
}

export function textToHtml(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<pre style="font-family:Georgia,serif;white-space:pre-wrap">${escaped}</pre>`;
}

function failure(status: number, error: string): SendEmailResult {
  const message = error.includes("Nothing was sent") || error.includes("Email was not sent")
    ? error
    : `${error} Nothing was sent.`;
  return { status, body: { ok: false, error: message } };
}

function readBody(body: unknown): unknown {
  if (typeof body !== "string") return body;
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

interface ParsedMail {
  kind: "report" | "schedule";
  recipients: string[];
  subject: string;
  text: string;
  clientRequestId: string;
}

function parseBody(body: unknown): ParsedMail | { error: string } {
  const value = readBody(body);
  if (!value || typeof value !== "object") return { error: "The email request could not be read." };
  const record = value as Record<string, unknown>;
  if (record.kind !== "report" && record.kind !== "schedule") {
    return { error: "Choose a report or a schedule email." };
  }
  if (!Array.isArray(record.to) || record.to.length === 0 || record.to.length > 30) {
    return { error: "Add between 1 and 30 recipient email addresses." };
  }
  const recipients: string[] = [];
  for (const entry of record.to) {
    if (typeof entry !== "string" || !EMAIL_RE.test(entry.trim())) {
      return { error: "Every recipient must be a single valid email address." };
    }
    recipients.push(entry.trim());
  }
  if (typeof record.subject !== "string" || !record.subject.trim()) {
    return { error: "The email needs a subject." };
  }
  if (typeof record.text !== "string" || !record.text.trim()) {
    return { error: "The email needs a message." };
  }
  if (record.text.length > 80_000) return { error: "The message is too long to send." };
  if (typeof record.clientRequestId !== "string" || !REQUEST_ID_RE.test(record.clientRequestId)) {
    return { error: "The email request id is missing." };
  }
  return {
    kind: record.kind,
    recipients,
    subject: record.subject.replace(/[\r\n]+/g, " ").trim().slice(0, 200),
    text: record.text,
    clientRequestId: record.clientRequestId,
  };
}

export async function processSendEmail(
  request: { authorization: string | null; body: unknown },
  deps: SendEmailDeps,
): Promise<SendEmailResult> {
  const apiKey = deps.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { status: 503, body: { ok: false, error: EMAIL_NOT_CONFIGURED } };

  const supabaseUrl = deps.env.SUPABASE_URL?.trim() || deps.env.VITE_SUPABASE_URL?.trim();
  const anonKey = deps.env.SUPABASE_ANON_KEY?.trim() || deps.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!supabaseUrl || !anonKey) {
    return failure(503, "Email sending requires a signed-in cloud account, and Supabase is not configured.");
  }

  const header = request.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token) return failure(401, "Sign in before sending email.");

  const user = await deps.verifyUser(token, deps.env);
  if ("error" in user) return failure(401, user.error);

  const parsed = parseBody(request.body);
  if ("error" in parsed) return failure(400, parsed.error);

  const idempotencyKey = `${parsed.kind}/${user.id}/${parsed.clientRequestId}`.slice(0, 256);
  const from = defaultFromAddress(deps.env);
  const messages = parsed.recipients.map(recipient => ({
    to: [recipient],
    subject: parsed.subject,
    text: parsed.text,
    html: textToHtml(parsed.text),
  }));

  let result: { id?: string; error?: string };
  try {
    result = await deps.deliver(apiKey, from, messages, idempotencyKey);
  } catch (err) {
    const message = err instanceof Error ? err.message : "The email service could not be reached.";
    return failure(502, `Email was not sent. ${message}`);
  }

  if (result.error || !result.id) {
    return failure(502, `Email was not sent. ${result.error || "The email service did not confirm the message."}`);
  }
  return { status: 200, body: { ok: true, id: result.id } };
}
