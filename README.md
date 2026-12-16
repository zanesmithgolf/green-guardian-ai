# Green Guardian AI

Vite + React app for golf-course superintendents: live weather, frost and spray windows, chemical prescriptions, and crew scheduling. This is the Figma Make export that is live at [green-guardian-ai.vercel.app](https://green-guardian-ai.vercel.app).

The previous Next.js app is unchanged on the `legacy-nextjs` branch.

## Requirements

Node.js 22 and pnpm 10. Versions are pinned in `.mise.toml`. `package.json` allows the `esbuild` and `@tailwindcss/oxide` install scripts so pnpm 10 can run them.

## Run

```bash
pnpm install
pnpm dev
```

The dev server listens on port 8443 (`PORT` overrides it).

## Build

```bash
pnpm run build
```

The production bundle is written to `dist/`.

## Deploy

The Vercel project `green-guardian-ai` (team `zane-smiths-projects`) is linked to this repo, with framework Vite and output directory `dist`. `vercel.json` rewrites page paths to `/index.html` so client-side routes resolve. Files in `api/` are Vercel functions and are matched before that rewrite.

A merge to `main` starts a production deploy and replaces the live site. Open a pull request and review the preview before merging.

## Email and cloud accounts

Reports and staff schedules send through `POST /api/send-email` (Resend). The API key stays on the server. Accounts, course settings, logs, staff, and the other saved documents sync through Supabase Auth. Row-level security limits each person to their own rows. Until those services are configured, sign-in keeps working in this browser only, and the email buttons show an error instead of pretending the message was sent.

Create a free [Supabase](https://supabase.com/dashboard) project and a free [Resend](https://resend.com) API key. In the Supabase SQL editor, run `supabase/migrations/20261216180000_user_accounts_and_documents.sql`. In Authentication → Providers → Email, turn off “Confirm email” for the pilot so sign-up opens the app immediately and does not send a confirmation message. Add the site URL (production and the Vercel preview) under Authentication → URL configuration.

In the Vercel project, set these for Production and Preview, then redeploy:

| Name | Where | Value |
| --- | --- | --- |
| `SUPABASE_URL` | server | Project URL from Supabase → Settings → API |
| `SUPABASE_ANON_KEY` | server | The anon (public) key. This is safe in the browser; row-level security protects rows. Do not set the service-role key. |
| `RESEND_API_KEY` | server | Sending key from Resend → API keys |
| `RESEND_FROM` | server, optional | `Green Guardian <onboarding@resend.dev>` until a domain is verified. The sandbox sender can deliver only to the email address on the Resend account. |

`/api/public-config` gives the browser the Supabase URL and anon key. It never includes `RESEND_API_KEY`.

The first cloud sign-in copies that username’s existing `localStorage` documents when the cloud copy is empty. Passwords are not stored in the database. The built-in demo login (`hgraylegends`) will create a Supabase user for `hal@chateauelan.com` the first time it is used with cloud sync on, which is why confirmation email should stay off.

For local API routes, put the same variables in a `.env` file (it is gitignored) and run `pnpm dev`. Tests do not send email; they use Resend’s test recipient `delivered@resend.dev` only inside mocks.
