# Krishi Mitra 🌾 — multilingual farming assistant for Indian farmers

**Live:** https://sahayak-ai-sandy.vercel.app

A web app (PWA) where a farmer can ask farming questions in their own language, check live mandi prices, see the weather, get crop advisory and a crop calendar, and find government schemes they may be eligible for.

## Features

| Feature | How it works |
|---|---|
| **AI farming assistant (8 languages)** | Chat in Hindi, English, Tamil, Marathi, Telugu, Kannada, Bengali or Punjabi. Answers come from Google Gemini through a serverless proxy (`api/gemini.ts`) that keeps the API key on the server, rotates between several keys when one hits its quota, and rate-limits each IP to 20 requests/min. |
| **Scheme finder** | After the conversation, the model is asked to return strict JSON (scheme name, benefit, reason, steps, documents); the app parses it and only shows a result when a real scheme is identified (`src/services/geminiService.ts`). |
| **Live mandi prices** | Pulls real market prices from the data.gov.in API, caches them for 5 minutes in localStorage, falls back to the last real data when the API is down, and only then to official MSP reference data — clearly labelled, never invented prices (`src/services/marketService.ts`). |
| **Phone OTP login** | Serverless function (`api/send-otp.ts`) sends a 6-digit OTP by SMS through Fast2SMS; OTPs expire after 5 minutes, allow 5 attempts, and a random session token is issued on success. |
| **Voice + translation** | Text-to-speech with Amazon Polly and translation with Amazon Translate. |
| **More pages** | Weather, crop disease check, crop advisory, crop calendar, smart farm, state/district picker, PDF export (jsPDF). |

## Tech stack

React 18 · TypeScript · Vite · Tailwind + shadcn/ui · TanStack Query · Vercel serverless functions · Google Gemini · AWS Polly, Translate, Cognito SDK · Fast2SMS · data.gov.in API · Vitest + Playwright

## Architecture

```
Browser (React PWA)
   ├── /api/gemini     → Vercel function → Gemini (key rotation + rate limit)
   ├── /api/send-otp   → Vercel function → Fast2SMS (OTP)
   ├── data.gov.in     → live mandi prices (cached, MSP fallback)
   └── AWS SDK         → Polly (speech), Translate
```

## Run locally

```bash
npm install
cp .env.example .env   # add your Gemini, AWS and Fast2SMS keys
npm run dev
```

## How it was built

Team project. The first version of the UI was scaffolded with **Lovable** (an AI app builder) — those commits are visible in the history. Later work added the Gemini proxy with key rotation and rate limiting, the AWS integrations, OTP login, live mandi data with caching and fallbacks, the 2.0 feature pages and the Vercel deployment.

## Known limitations

- OTPs and rate-limit counters are kept in memory, so they reset when the serverless function cold-starts; production would need Redis or a database.
- Advice comes from a general-purpose LLM and is not verified by agronomists.
