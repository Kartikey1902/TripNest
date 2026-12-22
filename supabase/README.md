# TripNest Supabase Backend Setup

This folder contains the shared PostgreSQL database schema, Row Level Security (RLS) policies, and Eastern India seed dataset for **both** the Next.js website (`apps/web`) and the Expo Android application (`apps/mobile`).

## 1. Create a Supabase Project
1. Go to [supabase.com](https://supabase.com) and create a new free-tier project (select region **ap-south-1 / Mumbai** for lowest latency in India).
2. Copy your **Project URL** and **anon public key** from **Settings → API**.

## 2. Apply Schema & Seed Data
Open **SQL Editor** in Supabase and run:
1. [`schema.sql`](./schema.sql) — creates all 13 tables, triggers, indexes, RLS policies, and Storage buckets.
2. [`seed.sql`](./seed.sql) — inserts India, the 5 Eastern India launch states (West Bengal, Sikkim, Odisha, Meghalaya, Assam), categories, 22 curated destinations, and their attractions with attribution notes.

## 3. Configure Environment Variables
- For **Web**: copy `../.env.example` to `../apps/web/.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- For **Android/Mobile**: copy `../.env.example` to `../apps/mobile/.env` and set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

> **Security Reminder:** Never put `SUPABASE_SERVICE_ROLE_KEY` or any private AI API key in `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*` variables.

## 4. Grant Admin Access
After signing up once through the website or app, grant yourself admin access in the SQL Editor:

```sql
insert into public.admin_roles (user_id, role)
select id, 'admin' from auth.users where email = 'you@example.com';
```

## 5. Free-Tier Note
As noted in the TripNest synopsis, Supabase free projects may pause after a period of inactivity. Monitor quotas and upgrade before commercial launch.
