# कृषि मित्र (Krishi Mitra)

A web app that tells an Indian farmer what the field needs today: whether to irrigate and how much, what the mandi is paying, what the weather will do, and what may be wrong with a plant. It works in Hindi, English, Marathi, Punjabi, Bengali, Telugu, Tamil and Kannada.

Live: https://sahayak-ai-sandy.vercel.app

![Home, mandi prices, registration and schemes on a phone](docs/screens.jpg)

<sub>Screens from a test run with sample prices and weather. The live site shows real ones.</sub>

## What it does

| Page | Where the answer comes from |
| --- | --- |
| Live location | The phone's position, rounded to about 1 km, matched to a district by BigDataCloud, or to the nearest district centre when that does not answer |
| Today, My farm | FAO-56 daily soil water balance using reference evapotranspiration and rain from Open-Meteo |
| Mandi | Daily reports from data.gov.in, compared with the government support price (MSP) |
| Weather | Open-Meteo forecast, asked by the phone, or by our server when that fails. Warnings and the spraying window are computed from it |
| Check crop | [Our own model](ml/README.md), running on the phone, for nine crops. Gemini when it is not sure and for other crops |
| Ask | Gemini, with the farm, forecast, today's mandi prices, support prices and scheme details given to it. It is told to quote only those figures |
| Feedback | One tap after each answer, and a page for wrong words. Only the owner can read it |
| Schemes | A checked list of central schemes, plus the government's own list for each state |
| Sign in | Google, or a one-time code by email or SMS, then a five-step farmer registration |
| Your privacy | What is stored, who else receives something, and how to delete it |
| My details | Matched with the main published rules of eight central schemes, on the device, with the reason shown |

When a source is down, the page says so. It never fills the gap with sample data.

## The moving backgrounds

Each page has its own scene, drawn on a canvas in `src/scenes` without images or a graphics library. They show real state: the sky follows the hour and the live weather, wind bends the crop, the blue in the soil is the water left in the plan, and the calendar wheel is drawn from the crop data. A scene draws only while it is on screen, lowers its own resolution on slow phones, and becomes a still picture when motion is off in the system or in Settings.

## Motion

Interface motion is CSS first: scroll-driven animation, view transitions and height animation where the browser has them, and plain behaviour where it does not. It answers a scroll, a tap or a change, and all of it stops when motion is off in the system or in Settings.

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
- **Only details that change an answer are asked.** No Aadhaar, bank or land record numbers. Social category is used only for scheme search and may be left out. Name, age, gender and category are never sent to the chat AI. Deleting the account deletes everything.
- **Keys stay on the server.** The browser never receives one.
- **AI output is checked** against a schema before it is shown. Scheme results without a source are rejected, and only government links are kept.
- **Many users, one free AI limit.** Leaf photos are answered on the phone first. Identical photos, translations and scheme searches are answered from Postgres. Each person has a daily share, counted in Postgres, so one cannot use up everyone's. When the limit is reached the phone's own answer is shown and marked as such.
- **Accuracy is measured and shown.** On field photos the leaf model had never seen, it is right 82.6% of the time for six vegetable, fruit and maize crops, 91.9% for wheat and 94.7% for cotton. [How it was measured](ml/README.md), including mistakes in public data that would have flattered it.
- **Works offline.** After the first visit the app opens and checks leaves without a signal. Prices and weather are never served from the store.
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
npm run test:e2e   # sign-in, registration, leaf check, accessibility, in a real browser
npm run lint
npm run build   # type-check and bundle
```

## Deploy on Vercel

1. Import the repository.
2. Add a Postgres database (for example Neon) so that `DATABASE_URL` is set. Tables are created on first use.
3. Set `GEMINI_API_KEY`, and `SMTP_USER` with `SMTP_PASS` for email codes.
4. Optional: `GOOGLE_CLIENT_ID` for one-tap sign-in, and `ADMIN_EMAILS` for reading feedback at `/feedback`.
5. Redeploy and open `/api/health` to see which services are configured.

## Limits

- The irrigation plan is an estimate from district weather, not a field sensor. It assumes the soil was full after the last irrigation.
- A photo cannot confirm a plant disease. The app says so and points to the Krishi Vigyan Kendra.
- Mandi coverage depends on which markets reported that day.
- Support prices and scheme rules are kept in `src/data` and need an update when the government changes them. The pages say so when they may be old, and a monthly workflow (`data-review.yml`) fails when they are due for a check.
- Hindi and English are complete. Marathi, Punjabi, Bengali, Telugu, Tamil and Kannada ship with the main words, and longer text is translated by AI on first use, which needs `GEMINI_API_KEY`. These six have not been reviewed by native speakers.
- The per-minute request limit is kept in each function's memory. Daily AI shares and the limits on sign-in codes are in the database.
- Gemini's own accuracy on crop photos has not been measured.
- The AI search for state schemes needs Google Search in the Gemini API, which the free plan does not include. It is off unless `GEMINI_SEARCH=on`; until then the page opens the government's own list for the state.

## Data and credits

- District names: [india-regions](https://www.npmjs.com/package/india-regions) by TheMapsDaily, CC BY 4.0. 791 districts with a Local Government Directory code, November 2026.
- District positions: worked out from post office coordinates in [india-pincode](https://www.npmjs.com/package/india-pincode), MIT, with corrections.
- Weather: [Open-Meteo](https://open-meteo.com), CC BY 4.0. Prices: [data.gov.in](https://data.gov.in).

## Developer

Rohan Sharma. [GitHub](https://github.com/Rohansharma52), [LinkedIn](https://www.linkedin.com/in/rohan-sharma-profile/)
