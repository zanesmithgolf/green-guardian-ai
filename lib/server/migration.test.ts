import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { USER_DATA_KEYS } from "../../src/app/lib/user-documents.ts";

const sql = readFileSync(new URL("../../supabase/migrations/20261216180000_user_accounts_and_documents.sql", import.meta.url), "utf8");

test("the migration enables and forces row level security on both tables", () => {
  assert.match(sql, /alter table public\.profiles enable row level security/);
  assert.match(sql, /alter table public\.profiles force row level security/);
  assert.match(sql, /alter table public\.user_documents enable row level security/);
  assert.match(sql, /alter table public\.user_documents force row level security/);
  assert.match(sql, /using \(\(select auth\.uid\(\)\) = id\)/);
  assert.match(sql, /using \(\(select auth\.uid\(\)\) = user_id\)/);
  assert.match(sql, /with check \(\(select auth\.uid\(\)\) = user_id\)/);
});

test("anonymous clients cannot read tables and every saved key is allowed", () => {
  assert.match(sql, /revoke all on table public\.profiles from public, anon/);
  assert.match(sql, /revoke all on table public\.user_documents from public, anon/);
  assert.doesNotMatch(sql, /grant select, insert, update, delete on table public\.profiles to anon/);
  for (const key of USER_DATA_KEYS) {
    assert.match(sql, new RegExp(`'${key}'`));
  }
});

test("the username lookup does not authorize from user metadata", () => {
  assert.match(sql, /function public\.email_for_username/);
  assert.doesNotMatch(sql, /user_metadata|raw_user_meta_data/);
  assert.match(sql, /grant execute on function public\.email_for_username\(text\) to anon, authenticated, service_role/);
});
