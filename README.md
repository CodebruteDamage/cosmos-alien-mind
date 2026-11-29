# Cosmos Alien Mind

Responsive Next.js MVP foundation for the Cosmos AI personal assistant dashboard.

## Current functionality

- Cosmic dark dashboard, responsive for desktop and mobile.
- Server-side Neon Postgres client using `DATABASE_URL`.
- Database health endpoint: `GET /api/health`.
- Conversation persistence endpoints: `GET /api/conversations` and `POST /api/conversations`.
- Input validation and generic public-facing database errors.
- No API keys or database credentials are committed.

**Not implemented yet:** live AI/model inference, authentication, per-user data isolation, and production abuse controls. This is not a production-ready multi-user service.

## Storage safety gate

The conversation endpoints are disabled by default. They return HTTP 503 until an operator explicitly sets `COSMOS_ENABLE_UNAUTHENTICATED_MVP_STORAGE=true` in the server environment.

That setting is an **insecure shared-demo opt-in, not authentication**. When enabled, anyone who can reach the endpoints may read the shared conversation list and submit messages. Use it only for disposable test data in a controlled environment. Never enable it for production, private conversations, or sensitive data.

Before enabling conversation storage for real users, implement and test authentication, per-user authorization/data isolation, rate limiting, abuse controls, and appropriate retention/deletion behavior. The flag must remain unset or false until those controls exist.

## Local setup

1. Install Node.js 20 or newer.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set `DATABASE_URL` to the Neon connection string in `.env.local`. Keep it server-only; never use a `NEXT_PUBLIC_` prefix.
5. In the intended Neon database, run the SQL in `db/schema.sql`.
6. Start the app: `npm run dev`.
7. Check `http://localhost:3000/api/health`. A successful result should report `"database":"connected"`.
8. Conversation GET/POST routes remain disabled unless the insecure demo flag is explicitly enabled as described above.

## Neon schema

The schema creates `conversations` and `messages` tables with UUID keys, constraints, foreign-key cascade deletion, and lookup indexes. Apply it only to the intended project/database.

## Deploy

Import this repository into Vercel (or connect it to the existing Cosmos deployment only after verifying the intended project). Configure `DATABASE_URL` in the hosting provider's server-side environment settings for each environment, then redeploy. Do not paste secrets into GitHub, source code, screenshots, or chat. Keep the unauthenticated demo flag disabled in every deployed environment.

## Security notes

- The MVP does not authenticate users. Conversation persistence is therefore disabled by default.
- Do not store sensitive/private conversations or expose the write endpoint as a production service until authentication, authorization, rate limiting, and abuse protection are implemented.
- The health route returns only generic failure status; it does not expose credentials.
- Real AI inference should be added as a server-side provider adapter with secret keys held only in server environment variables.
