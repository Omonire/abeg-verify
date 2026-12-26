# Abeg Verify

**Snap a photo of a medicine pack. Know if it is registered.**

Abeg Verify is an AI-powered drug verification app for Nigeria. It reads a
medicine label with AI vision (Grok or Claude), checks it against NAFDAC's
Greenbook registry, and gives a clear verdict: **Registered**, **Not found**, or
**Suspicious** — with reasons.

It never claims a drug is "fake" for certain, because counterfeiters can copy
real registration numbers. It reports what it found and lets the person decide.

## One repo, one deploy

- **Frontend:** React + Vite (`client/`)
- **Backend:** Express (`server/`), served as one Vercel function (`api/index.js`)
- **AI:** AI vision, Grok (xAI) or Claude (`server/vision.js`)
- **Data:** NAFDAC Greenbook lookup (`server/registry.js`)
- **Database (optional):** Neon Postgres with Prisma (`prisma/`)

```
client/            React app
server/
  app.js           Express routes
  registry.js      NAFDAC Greenbook client
  verdict.js       verdict rules
  vision.js        AI vision label reader (Grok or Claude)
  dev.js           local server
prisma/
  schema.prisma    data model
  schema.sql       same schema as plain SQL
api/index.js       Vercel function entry
vercel.json        static build + /api rewrite
```

## Run it locally

```bash
npm install
npm --prefix client install
cp .env.example .env        # add XAI_API_KEY (or ANTHROPIC_API_KEY)
npm run dev
```

`npm run dev` starts **both** servers:

- API on http://localhost:5000
- UI on http://localhost:5173 (proxies `/api` to the API)

## Environment

| Name | Purpose |
| --- | --- |
| `XAI_API_KEY` | Grok vision. Server only. Never in the browser. |
| `XAI_MODEL` | Default `grok-4.7`. |
| `ANTHROPIC_API_KEY` | Claude vision (optional alternative). |
| `ANTHROPIC_MODEL` | Default `claude-haiku-5-5`. |
| `VISION_PROVIDER` | `grok` or `claude`. Empty means whichever key is set. |
| `NAFDAC_BASE_URL` | Default `https://greenbook.nafdac.gov.ng/`. |
| `NAFDAC_TIMEOUT` | Seconds. Default `15`. |
| `NAFDAC_MAX_RESULTS` | Default `10`. |
| `DATABASE_URL` | Neon Postgres link. Optional. |

## Which AI provider?

Set **one** key and the app uses it. If the photo cannot be read, the user can
switch to **Type it** and enter a NAFDAC number or product name by hand.

- **Grok (xAI):** get a key at https://console.x.ai, set `XAI_API_KEY`. Models:
  `grok-4.7`, `grok-4.6`, `grok-4.5`. The API accepts images in
  `POST https://api.x.ai/v1/chat/completions`.
- **Claude (Anthropic):** set `ANTHROPIC_API_KEY`.

Both are paid, per token. A single label photo is a small request. Set
`VISION_PROVIDER` if you keep both keys and want to choose one.

## API

- `GET /api/health` — liveness check.
- `GET /api/registry/search?q=<name-or-number>` — raw Greenbook matches.
- `POST /api/verify` — send `{ "image": "data:image/jpeg;base64,..." }` for a
  photo, or `{ "query": "B4-4561" }` for manual entry. `nafdac_number` and
  `product_name` also work. Returns a `registered`, `not_found` or `suspicious`
  verdict with reasons.

## Deploy to Vercel

1. Import the repo in Vercel. Framework preset: **Vite**.
2. Root directory: repo root. Build command and output directory come from
   `vercel.json`.
3. Add `XAI_API_KEY` (or `ANTHROPIC_API_KEY`) and the other values above in
   **Settings → Environment Variables** for Production and Preview.
4. Deploy. The UI and the API share one domain, so there is no CORS setup.

## Database (optional)

You do **not** need a database to check a medicine. The check reads the photo,
asks the Greenbook, and answers. Nothing is saved.

Add Neon when you want to keep history or take NAFDAC reports:

1. Create a project at https://neon.tech and copy the pooled connection string.
2. Set `DATABASE_URL` locally and on Vercel.
3. Apply the schema. Either run `prisma/schema.sql` in the Neon SQL editor, or
   run `npm run db:push`.

What the schema holds:

- `Check` — one row per check: verdict, reasons, label, provider.
- `Report` — a report the user drafts for NAFDAC, with a public `reference`
  code and a status (`DRAFT`, `SUBMITTED`, `REVIEWED`, `CLOSED`).

Photos go to file storage, not the database. Keep only storage keys.

## Notes and limits

- Vercel functions are stateless. There is no long-running server and no
  shared in-memory cache between requests.
- A request body is capped near 4.5 MB on Vercel. The UI shrinks photos to
  1280 px JPEG before upload.
- The Greenbook is a public web endpoint without an official API contract.
  Cache snapshots, rate-limit requests, and confirm intended use with NAFDAC.
- Not medical advice. Report, do not accuse.
