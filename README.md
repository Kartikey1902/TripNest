# TripNest — Discover. Plan. Explore.

TripNest is an Eastern India travel discovery and trip-planning platform built according to the **TripNest Project Master Synopsis**. It combines a **Next.js website**, a **React Native (Expo) Android app**, a **shared TypeScript core (`@tripnest/shared`)**, and a **shared Supabase (PostgreSQL + Auth + Storage + RLS) backend**.

> **Positioning:** Discovery and planning first (not a live booking marketplace in Phase 1). Budget estimates, entry fees, and itineraries are clearly labelled as **indicative estimates** rather than live quotes.

---

## Monorepo Structure

```text
tripnest/
├── apps/
│   ├── web/                 # Next.js 15 + React + TypeScript + Tailwind CSS website
│   └── mobile/              # React Native + Expo + TypeScript Android application
├── packages/
│   └── shared/              # Shared types, brand theme, 22-destination seed data,
│                            # filters, and deterministic rule-based trip planner engine
├── supabase/
│   ├── schema.sql           # Complete PostgreSQL schema, triggers, indexes, RLS & Storage
│   ├── seed.sql             # Auto-generated SQL seed (5 states, 22 destinations, 88 attractions)
│   └── README.md            # Supabase project setup & admin grant guide
├── .env.example             # Environment variable template (Web + Mobile)
└── package.json             # npm workspaces root
```

## Eastern India Launch Scope (22 Curated Destinations)
- **West Bengal (6):** Kolkata, Darjeeling, Kalimpong, Digha, Mandarmani, Sundarbans
- **Sikkim (4):** Gangtok, Pelling, Lachung, Namchi
- **Odisha (4):** Puri, Konark, Bhubaneswar, Chilika Lake
- **Meghalaya (4):** Shillong, Cherrapunji, Dawki, Mawlynnong
- **Assam (4):** Guwahati, Kaziranga, Majuli, Haflong

---

## Quick Start (macOS / Linux / Windows)

### Prerequisites
- **Node.js 20+** (`node -v`)
- **Git**
- For Android testing: **Expo Go** app on an Android phone (or **Android Studio** emulator)

### 1. Install Dependencies
```bash
# Root + shared package + Next.js website
npm install

# Android app (isolated React 18 environment so it never conflicts with Next.js React 19)
npm run mobile:install
```

### 2. Run the Website (Local Demo Mode — no keys required!)
```bash
npm run web:dev
```
Open `http://localhost:3000`. All pages work out of the box with curated Eastern India data and local browser persistence:
- `/` — Homepage with search, 5 state cards, featured destinations, hidden gems
- `/destinations` — Full catalog with search, state/category/style/budget/duration filters & hidden gems toggle
- `/destinations/[slug]` — Guide page with attractions, OpenStreetMap embed, directions links, permit advisories, tips
- `/planner` — Rule-based day-wise itinerary generator, editable activities & 6-category budget calculator, save & share
- `/trips` — Saved itineraries & favourite destinations
- `/trips/share` — Shareable read-only trip summary view
- `/auth` — Account & travel preferences (live Supabase Auth when configured, local preview otherwise)
- `/admin` — Admin CMS to add destinations, toggle Published/Draft, and audit content freshness
- `/privacy` — Privacy notice, indicative-estimate disclaimer & ad/affiliate disclosure

### 3. Run the Android App (Expo)
```bash
npm run mobile:start
```
Scan the QR code with **Expo Go** on Android, or press `a` to launch in an Android Studio emulator.

### 4. Connect Shared Supabase Backend (Production Sync)
Follow [`supabase/README.md`](./supabase/README.md):
1. Create a free Supabase project and run `supabase/schema.sql` then `supabase/seed.sql`.
2. Copy `.env.example` to `apps/web/.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Copy `.env.example` to `apps/mobile/.env` and set `EXPO_PUBLIC_SUPABASE_URL` & `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
4. Grant admin access to your user in `public.admin_roles` (SQL snippet in `supabase/README.md`).

> **Security:** Never place `SUPABASE_SERVICE_ROLE_KEY` or paid AI API keys inside `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*` env variables.

---

## Testing & Verification Commands
```bash
# Shared planner engine & seed data tests
npm run test:shared

# Regenerate supabase/seed.sql after editing packages/shared/src/data/seed.ts
node --experimental-strip-types packages/shared/scripts/generate-seed-sql.mjs

# Production Next.js web build
npm run web:build

# TypeScript type checks across workspaces
npm run typecheck
```

## Notes for Deployment
- **Web:** Deploy `apps/web` to **Vercel** (set Root Directory to `apps/web` or configure workspace build) with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Android:** Use **EAS Build** (`eas build -p android`) or Expo Go for pilot testing.
- **Future Phases:** Optional generative AI API hook inside `apps/web/src/app/api/plan/route.ts` (server-side only), pan-India & international catalogues, AdSense/AdMob after audience review, and affiliate partnerships with clear disclosure.
