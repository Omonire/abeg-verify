# Abeg Verify

**Snap a photo of a medicine pack. Know if it is registered.**

Abeg Verify is an AI-powered drug verification app for Nigeria. It reads a
medicine label with Claude vision, checks it against NAFDAC's Greenbook
registry, and gives a clear verdict: **Registered**, **Not found**, or
**Suspicious** — with reasons.

It never claims a drug is "fake" for certain, because counterfeiters can copy
real registration numbers. It reports what it found and lets the person decide.

## One repo, one deploy

- **Frontend:** React + Vite (`client/`)
- **Backend:** Express (`server/`), served as one Vercel function (`api/index.js`)
- **AI:** Claude vision (`server/vision.js`)
- **Data:** NAFDAC Greenbook lookup (`server/registry.js`)

```
client/            React app
server/
  app.js           Express routes
  registry.js      NAFDAC Greenbook client
  verdict.js       verdict rules
  vision.js        Claude vision label reader
  dev.js           local server
api/index.js       Vercel function entry
vercel.json        static build + /api rewrite
```

## Run it locally

```bash
npm install
npm --prefix client install
cp .env.example .env        # add ANTHROPIC_API_KEY
npm run dev
```

`npm run dev` starts **both** servers:

- API on http://localhost:5000
- UI on http://localhost:5173 (proxies `/api` to the API)

## Environment

| Name | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Claude vision. Server only. Never in the browser. |
| `ANTHROPIC_MODEL` | Default `claude-haiku-5-5`. |
| `NAFDAC_BASE_URL` | Default `https://greenbook.nafdac.gov.ng/`. |
| `NAFDAC_TIMEOUT` | Seconds. Default `15`. |
| `NAFDAC_MAX_RESULTS` | Default `10`. |

## API

- `GET /api/health` — liveness check.
- `GET /api/registry/search?q=<name-or-number>` — raw Greenbook matches.
- `POST /api/verify` — send `{ "image": "data:image/jpeg;base64,..." }`, or
  `{ "nafdac_number": "B4-4561" }`, or `{ "product_name": "..." }`.
  Returns a `registered`, `not_found` or `suspicious` verdict with reasons.

## Deploy to Vercel

1. Import the repo in Vercel. Framework preset: **Vite**.
2. Root directory: repo root. Build command and output directory come from
   `vercel.json`.
3. Add `ANTHROPIC_API_KEY` (and the other values above) in **Settings →
   Environment Variables** for Production and Preview.
4. Deploy. The UI and the API share one domain, so there is no CORS setup.

## Notes and limits

- Vercel functions are stateless. There is no long-running server and no
  shared in-memory cache between requests.
- A request body is capped near 4.5 MB on Vercel. The UI shrinks photos to
  1280 px JPEG before upload.
- The Greenbook is a public web endpoint without an official API contract.
  Cache snapshots, rate-limit requests, and confirm intended use with NAFDAC.
- Not medical advice. Report, do not accuse.
