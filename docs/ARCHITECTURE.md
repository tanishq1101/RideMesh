# System architecture

```mermaid
flowchart LR
  Mobile["React Native mobile app"] -->|"TLS + JSON"| API["NestJS API"]
  API --> Auth["Auth / Consent"]
  API --> Quotes["Quote aggregation"]
  API --> Booking["Booking orchestration"]
  API --> Rides["Active rides / SSE"]
  Quotes --> Registry["Provider adapter registry"]
  Booking --> Registry
  Rides --> Registry
  Registry --> Mocks["Clearly labelled sandbox adapters"]
  Registry -. "approval required" .-> Real["Official provider APIs"]
  API --> PG[("PostgreSQL")]
  API --> Redis[("Redis")]
  API --> Jobs["Background workers"]
  Jobs --> PG
  Jobs --> Notify["Push / messaging providers"]
```

## Module boundaries

Controllers validate transport input and call application services. Provider-specific
mapping, authentication, errors, and capability decisions live only in adapters.
Application services operate on normalised contracts. Persistence modules own
transactions. Audit events are append-only.

## Quote flow

Authenticated callers must hold `quotes:compare` and precise-location route consent.
The aggregator calls eligible adapters concurrently under a strict per-provider
timeout. It records a result for every provider, normalises successful quotations,
and returns partial success. Ranking is deterministic and never changes source data.

Place search and route calculation use separate adapter boundaries. Production maps
configuration cannot silently fall back to sandbox data.

## Identity and consent flow

```mermaid
sequenceDiagram
  participant M as "React Native app"
  participant A as "NestJS auth"
  participant R as "Redis"
  participant S as "Approved SMS gateway"
  participant P as "PostgreSQL"
  M->>A: "Request RideMitra OTP"
  A->>R: "Store OTP HMAC + TTL + attempt count"
  A->>S: "Deliver OTP"
  M->>A: "Verify challenge + device"
  A->>R: "Constant-time verify, then delete"
  A->>P: "Upsert user/device and create session"
  A-->>M: "Short access token + opaque refresh token"
  M->>A: "Grant versioned provider consent"
  A->>P: "Append consent and audit event"
  M->>A: "Connect one provider with scopes"
  A->>P: "Encrypted provider account record"
```

## Booking trust boundary

API booking validates a quote, displays the provider-supplied final price, records
explicit confirmation, and submits exactly once under an idempotency key. Deep-link
booking only records `HANDED_OFF`; a later authorised callback/status request is
required for confirmation.
