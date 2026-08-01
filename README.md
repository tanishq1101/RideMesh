# RideMitra

RideMitra is a production-oriented mobility comparison MVP for India. It compares
authorised provider quotations and hands a user off through an approved deep link
or creates a booking through an approved provider API.

This repository intentionally contains sandbox providers only. It does not scrape
provider applications, automate private screens, intercept OTPs, or imply that a
RideMitra login connects a user to a transport provider.

## Current status

Phases 0–5 are complete: architecture, platform foundation, identity and consent,
provider connections, places/routes/comparison, persisted quote evidence, quote
revalidation, idempotent booking, provider-app handoff, signed callback foundations,
active ride state machines, independent event streams, notifications, safe masked-call
mocking, and the React Native tracking journey. See [docs/PHASES.md](docs/PHASES.md).

## Repository layout

- `apps/api` — NestJS backend
- `apps/mobile` — Expo/React Native TypeScript application
- `packages/contracts` — shared, platform-neutral API types
- `docs` — product, architecture, privacy, security, and provider documentation

## Local setup

1. Install Node.js 22.13+ (Node 24 LTS is recommended) and Docker Desktop.
2. Copy `.env.example` to `.env`; replace every placeholder secret.
   Generate `FIELD_ENCRYPTION_KEY` with:
   `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`.
3. Run `npm install`.
4. Start infrastructure with `docker compose up -d`.
5. Run `npm run db:generate`, then `npm run db:migrate`.
6. Start the API and Expo mobile app together with `npm run dev`.

To run them separately, use `npm run dev:api` and `npm run dev:mobile` in
different terminals.

API documentation is served at `http://localhost:3000/docs` and health at
`http://localhost:3000/v1/health`.

The development OTP is returned only when `NODE_ENV=development`; it is never
persisted after verification. Production must use an approved Indian messaging
provider.

For local-only work without Redis, set `OTP_STORE=memory`. The API rejects this
setting in production. Authentication and consent persistence still require
PostgreSQL.

## Implemented endpoints

- `POST /v1/auth/otp/request`
- `POST /v1/auth/otp/verify`
- `POST /v1/auth/refresh`
- `POST /v1/auth/logout`
- `GET /v1/auth/sessions`
- `DELETE /v1/auth/sessions/:sessionId`
- `GET /v1/consents`
- `POST /v1/consents`
- `DELETE /v1/consents/:consentId`
- `GET /v1/providers/connections`
- `POST /v1/providers/:providerId/connect`
- `DELETE /v1/providers/:providerId/connection`
- `GET /v1/places/autocomplete`
- `GET /v1/places/saved`
- `POST /v1/places/saved`
- `DELETE /v1/places/saved/:savedPlaceId`
- `POST /v1/routes/preview`
- `POST /v1/quotes/compare` (now authenticated and consent-gated)
- `POST /v1/quotes/:quoteId/refresh`
- `POST /v1/bookings` (`Idempotency-Key` UUID v4 required)
- `GET /v1/bookings`
- `GET /v1/bookings/:bookingId`
- `POST /v1/bookings/:bookingId/cancel`
- `POST /v1/webhooks/providers/:providerId` (signed and replay-protected)
- `GET /v1/rides/active`
- `GET /v1/rides/:rideId`
- `POST /v1/rides/:rideId/reconcile`
- `POST /v1/rides/:rideId/sandbox/advance` (non-production only)
- `GET /v1/notifications`
- `POST /v1/notifications/:notificationId/read`
- `POST /v1/notifications/devices/current/push-token`
- `POST /v1/rides/:rideId/masked-calls`
- `GET /v1/rides/:rideId/masked-calls/current`

Swagger/OpenAPI remains available at `http://localhost:3000/docs`.
It is disabled by default in production unless `ENABLE_API_DOCS=true`.

For Android Emulator, set `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/v1`.
For iOS Simulator, `http://localhost:3000/v1` normally reaches the host.
