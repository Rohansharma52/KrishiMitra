# कृषि मित्र (Krishi Mitra)

A web app that tells an Indian farmer what the field needs today: whether to irrigate and how much, what the mandi is paying, what the weather will do, and what may be wrong with a plant. It works in Hindi, English, Marathi, Punjabi, Bengali, Telugu, Tamil and Kannada.

Live: https://sahayak-ai-sandy.vercel.app

## What it does

| Page | Where the answer comes from |
| --- | --- |
| Today, My farm | FAO-56 daily soil water balance using reference evapotranspiration and rain from Open-Meteo |
| Mandi | Daily reports from data.gov.in, compared with the government support price (MSP) |
| Weather | Open-Meteo forecast. Warnings and the spraying window are computed from it |
| Ask, Check crop | Gemini, with the farm, crop stage and forecast as context |
| Schemes | A checked list of central schemes, plus a state search that must cite its sources |
| Sign in | One-time code by email or SMS |

When a source is down, the page says so. It never fills the gap with sample data.

## Architecture

```mermaid
flowchart LR
  B[React app] -->|forecast, geocoding| O[Open-Meteo]
  B -->|/api, same origin| V[Vercel functions]
  V --> P[(Postgres)]
  V --> G[Gemini]
  V --> D[data.gov.in]
  V --> M[SMTP / Fast2SMS]
```

- `src/lib` holds the domain logic as plain functions: irrigation, mandi grouping, weather warnings.
- `api` holds the serverless functions. `api/_lib` is shared code and is not exposed.
- `server/devApi.ts` serves the same functions during `npm run dev`.

### Decisions

- **Works without an account.** The farm lives on the device. Signing in uploads it and brings it to other devices.
- **Sign-in codes** are stored hashed, expire in 5 minutes, allow 5 attempts, work once, and are limited per address and per IP. Sessions are signed, HTTP-only cookies.
- **Keys stay on the server.** The browser never receives one.
- **AI output is checked** against a schema before it is shown. Scheme results without a source are rejected, and only government links are kept.
- **Model names are configurable**, because Google retires them. Several are tried in order.

## Run it

Needs Node 20 or later.

```bash
npm install
npm run dev
```

No setup is needed for weather, mandi prices, the farm plan or sign-in: development uses an embedded Postgres and shows the code on screen. Add `GEMINI_API_KEY` to `.env.local` for the AI pages. All variables are described in [.env.example](.env.example).

```bash
npm test        # unit and API tests, with a real embedded Postgres
npm run lint
npm run build   # type-check and bundle
```

## Deploy on Vercel

1. Import the repository.
2. Add a Postgres database (for example Neon) so that `DATABASE_URL` is set. Tables are created on first use.
3. Set `GEMINI_API_KEY`, and `SMTP_USER` with `SMTP_PASS` for email codes.
4. Redeploy and open `/api/health` to see which services are configured.

## Limits

- The irrigation plan is an estimate from district weather, not a field sensor. It assumes the soil was full after the last irrigation.
- A photo cannot confirm a plant disease. The app says so and points to the Krishi Vigyan Kendra.
- Mandi coverage depends on which markets reported that day.
- Support prices and scheme rules are kept in `src/data` and need an update when the government changes them.
- Languages other than Hindi and English are translated by AI on first use, so they need `GEMINI_API_KEY`.
- The per-minute request limit is kept in each function's memory. The limits on sign-in codes are in the database.
