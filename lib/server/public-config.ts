export interface PublicConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  emailConfigured: boolean;
}

type Env = Record<string, string | undefined>;

/** Values the browser is allowed to see. The Resend key stays on the server. */
export function buildPublicConfig(env: Env): PublicConfig {
  return {
    supabaseUrl: (env.SUPABASE_URL || env.VITE_SUPABASE_URL || "").trim(),
    supabaseAnonKey: (env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || "").trim(),
    emailConfigured: Boolean((env.RESEND_API_KEY || "").trim()),
  };
}
