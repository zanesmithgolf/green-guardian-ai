import { emailRouteDeps } from "../lib/server/email-route.ts";
import { processSendEmail } from "../lib/server/email-request.ts";

interface NodeRequest {
  method?: string;
  headers: { authorization?: string | string[] };
  body?: unknown;
}

interface NodeResponse {
  status: (code: number) => { json: (body: unknown) => void };
}

export default async function handler(req: NodeRequest, res: NodeResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed. Nothing was sent." });
    return;
  }
  const header = req.headers.authorization;
  const authorization = Array.isArray(header) ? header[0] ?? null : header ?? null;
  try {
    const result = await processSendEmail(
      { authorization, body: req.body },
      emailRouteDeps(),
    );
    res.status(result.status).json(result.body);
  } catch {
    res.status(500).json({ ok: false, error: "Email was not sent because the server hit an unexpected error." });
  }
}
