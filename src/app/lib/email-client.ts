export type EmailSendResult = { sent: false; error: string } | { sent: true; id: string };

export async function requestAppEmail(
  input: {
    kind: "report" | "schedule";
    to: string[];
    subject: string;
    text: string;
    accessToken: string | null;
    clientRequestId: string;
  },
  fetchImpl: typeof fetch = fetch,
): Promise<EmailSendResult> {
  if (!input.accessToken) {
    return { sent: false, error: "Sign in with a cloud account before sending email. Nothing was sent." };
  }

  let response: Response;
  try {
    response = await fetchImpl("/api/send-email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${input.accessToken}`,
      },
      body: JSON.stringify({
        kind: input.kind,
        to: input.to,
        subject: input.subject,
        text: input.text,
        clientRequestId: input.clientRequestId,
      }),
    });
  } catch {
    return { sent: false, error: "Could not reach the email service. Nothing was sent." };
  }

  let body: { ok?: boolean; id?: string; error?: string } = {};
  try {
    body = await response.json() as { ok?: boolean; id?: string; error?: string };
  } catch {
    return { sent: false, error: "The email service returned an unreadable response. Nothing was sent." };
  }

  if (!response.ok || body.ok !== true || typeof body.id !== "string" || !body.id) {
    return { sent: false, error: body.error || "Email was not sent." };
  }
  return { sent: true, id: body.id };
}
