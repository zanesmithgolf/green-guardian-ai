export interface RuntimeConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  emailConfigured: boolean;
}

let cached: RuntimeConfig | null = null;

export function isCloudConfigured(config: RuntimeConfig): boolean {
  return Boolean(config.supabaseUrl && config.supabaseAnonKey);
}

export async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  if (cached) return cached;
  try {
    const response = await fetch("/api/public-config");
    if (!response.ok) throw new Error(String(response.status));
    const body = await response.json() as Partial<RuntimeConfig>;
    cached = {
      supabaseUrl: typeof body.supabaseUrl === "string" ? body.supabaseUrl : "",
      supabaseAnonKey: typeof body.supabaseAnonKey === "string" ? body.supabaseAnonKey : "",
      emailConfigured: body.emailConfigured === true,
    };
  } catch {
    cached = { supabaseUrl: "", supabaseAnonKey: "", emailConfigured: false };
  }
  return cached;
}
