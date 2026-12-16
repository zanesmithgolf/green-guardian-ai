import { Resend } from "resend";

function confirmedId(data) {
  if (!data) return undefined;
  if ("id" in data && typeof data.id === "string") return data.id;
  const rows = "data" in data ? data.data : undefined;
  return rows?.find(row => row?.id)?.id;
}

/** Uses the Resend SDK's { data, error } result. A missing id is a failure. */
export async function deliverWithClient(client, from, messages, idempotencyKey) {
  if (messages.length === 1) {
    const message = messages[0];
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

export async function deliverWithResend(apiKey, from, messages, idempotencyKey) {
  const resend = new Resend(apiKey);
  return deliverWithClient(resend, from, messages, idempotencyKey);
}
