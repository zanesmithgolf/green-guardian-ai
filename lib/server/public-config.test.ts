import assert from "node:assert/strict";
import test from "node:test";
import { buildPublicConfig } from "./public-config.js";

test("public config exposes the Supabase URL and anon key only", () => {
  const config = buildPublicConfig({
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_ANON_KEY: "anon-public",
    RESEND_API_KEY: "re_secret_key",
    RESEND_FROM: "Green Guardian <onboarding@resend.dev>",
  });

  assert.deepEqual(config, {
    supabaseUrl: "https://example.supabase.co",
    supabaseAnonKey: "anon-public",
    emailConfigured: true,
  });
  assert.equal(JSON.stringify(config).includes("re_secret_key"), false);
  assert.equal(JSON.stringify(config).includes("RESEND"), false);
});

test("public config accepts Vite-prefixed names and treats a blank key as missing", () => {
  const config = buildPublicConfig({
    VITE_SUPABASE_URL: "https://vite.supabase.co",
    VITE_SUPABASE_ANON_KEY: "anon",
    RESEND_API_KEY: "   ",
  });
  assert.equal(config.supabaseUrl, "https://vite.supabase.co");
  assert.equal(config.supabaseAnonKey, "anon");
  assert.equal(config.emailConfigured, false);
});
