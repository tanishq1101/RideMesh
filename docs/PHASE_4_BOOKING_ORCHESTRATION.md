# Phase 4 booking orchestration

## Implemented flow

1. A quote comparison must reference a user-owned, unexpired route snapshot.
2. Coordinates are checked against the encrypted persisted search before any
   provider adapter is called.
3. Every comparison and provider quote is persisted. External quote identifiers,
   raw evidence, and deep links are encrypted at rest.
4. The selected quote is revalidated with its originating adapter.
5. The user reviews the final fare and provides explicit confirmation.
6. A UUID v4 `Idempotency-Key` crosses the booking boundary exactly once.
7. API-capable sandbox providers return a confirmed/requested booking record.
8. Deep-link providers return `HANDED_OFF`, never `CONFIRMED`.
9. Booking state changes create an audit event without recording tokens, raw
   provider payloads, external references, or deep links.

## Trust and failure rules

- Client-supplied fares are comparison assertions only; persisted provider evidence
  is revalidated and remains authoritative.
- Fare differences return `409 QUOTE_CHANGED` before a booking is created.
- An idempotent retry resolves the original booking before quote validation, so a
  retry remains safe even after the quote expires.
- Reusing a key for another quote or fare returns
  `409 IDEMPOTENCY_KEY_REUSED`.
- A second idempotency key cannot create another booking from the same quote.
- Provider-app handoffs explicitly warn that price and availability can still
  change and cannot be cancelled as RideMitra API bookings.
- Provider failure creates a terminal `FAILED` record, preventing an ambiguous
  automatic resubmission.
- If a provider accepts an API booking but the local completion write fails, the
  record remains `SUBMITTING`; retries return it without another provider call.
  Provider-status reconciliation is a Phase 5 responsibility.

## Webhook foundation

`POST /v1/webhooks/providers/:providerId` requires:

- `x-ridemitra-timestamp`: Unix seconds within five minutes;
- `x-ridemitra-event-id`: provider event identifier;
- `x-ridemitra-signature`: `v1=` plus a base64url HMAC-SHA256 over
  `<timestamp>.<raw request body>`.

Event identifiers are claimed in Redis with `SET NX` and a ten-minute TTL before
adapter processing. Invalid signatures are rejected before replay state is written.
Sandbox adapters intentionally return `NOT_SUPPORTED` after successful envelope
verification until Phase 5 introduces provider event state machines.

## Mobile implementation

The React Native app now:

- passes persisted search and route identifiers into quote comparison;
- selects a quote and refreshes it on the confirmation screen;
- requires a final-fare checkbox;
- generates one UUID and reuses it for request retries;
- opens a returned provider URI only after a handoff record exists;
- clearly distinguishes `HANDED_OFF` from provider-confirmed bookings;
- lists persisted bookings.

The UI remains intentionally functional rather than polished.

## Verification completed

- PostgreSQL 17 and Redis 7 Docker health checks passed.
- Both Prisma migrations applied and provider seed data loaded.
- Type checking passed for contracts, API, and mobile.
- 49 unit tests across 14 suites passed.
- A built API completed the real Docker-backed OTP, consent, route, comparison,
  quote refresh, API booking, idempotent retry, deep-link handoff, cancellation,
  and booking-list flow.
- The Android Expo bundle is verified separately at phase exit.

## Production gate

All adapters remain labelled sandbox integrations. Production booking, provider
deep links, webhook keys, callback payloads, and cancellation semantics remain
blocked until each provider supplies written approval and official documentation.
