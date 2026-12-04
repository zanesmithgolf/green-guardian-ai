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

The Vercel project `green-guardian-ai` (team `zane-smiths-projects`) is linked to this repo, with framework Vite and output directory `dist`. `vercel.json` rewrites every path to `/index.html` so client-side routes resolve.

A merge to `main` starts a production deploy and replaces the live site. Open a pull request and review the preview before merging.
