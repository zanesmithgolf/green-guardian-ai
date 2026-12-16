import { deliverWithResend } from "./email-transport.js";
import { verifySupabaseUser } from "./verify-user.js";

export function emailRouteDeps(env = process.env) {
  return {
    env,
    verifyUser: verifySupabaseUser,
    deliver: deliverWithResend,
  };
}
