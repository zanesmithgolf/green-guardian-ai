import { Resend } from "resend";
import type { MailMessage } from "./email-request.ts";

interface SendResult {
  data: { id: string } | { data?: { id: string }[] } | null;
  error: { message: string } | null;
}

export interface MailClient {
  emails: {
    send: (payload: Record<string, unknown>, options: { idempotencyKey: string }) => Promise<SendResult>;
  };
  batch: {
    send: (payload: Record<string, unknown>[], options: { idempotencyKey: string }) => Promise<SendResult>;
  };
}

function confirmedId(data: SendResult["data"]): string | undefined {
  if (!data) return undefined;
  if ("id" in data && typeof data.id === "string") return data.id;
  const rows = "data" in data ? data.data : undefined;
  return rows?.find(row => row?.id)?.id;
}

/** Uses the Resend SDK's { data, error } result. A missing id is a failure. */
export async function deliverWithClient(
  client: MailClient,
  from: string,
  messages: MailMessage[],
  idempotencyKey: string,
): Promise<{ id?: string; error?: string }> {
  if (messages.length === 1) {
    const message = messages[0]!;
    const { data, error } = await client.emails.send(
      { from, to: message.to, subject: message.subject, text: message.text, html: message.html },
      { idempotencyKey },
    );
    if (error) return { error: error.message };
    const id = confirmedId(data);
    if (!id) return { error: "The email service did not confirm the message." };
    return { id };
  }

  const batchKey = idempotencyKey.startsWith("batch-") ? idempotencyKey : `batch-${idempotencyKey}`;
  const { data, error } = await client.batch.send(
    messages.map(message => ({
      from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    })),
    { idempotencyKey: batchKey },
  );
  if (error) return { error: error.message };
  const id = confirmedId(data);
  if (!id) return { error: "The email service did not confirm the messages." };
  return { id };
}

export async function deliverWithResend(
  apiKey: string,
  from: string,
  messages: MailMessage[],
  idempotencyKey: string,
): Promise<{ id?: string; error?: string }> {
  const resend = new Resend(apiKey);
  return deliverWithClient(resend as unknown as MailClient, from, messages, idempotencyKey);
}
