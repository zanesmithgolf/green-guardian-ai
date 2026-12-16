import { deliverWithResend } from "./email-transport.ts";
import type { SendEmailDeps, SendEmailEnv } from "./email-request.ts";
import { verifySupabaseUser } from "./verify-user.ts";

export function emailRouteDeps(env: SendEmailEnv = process.env): SendEmailDeps {
  return {
    env,
    verifyUser: verifySupabaseUser,
    deliver: deliverWithResend,
  };
}
