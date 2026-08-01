# RideMitra phased delivery plan

## Delivery principles

- Provider data is authoritative only when obtained from an approved integration.
- All sandbox, predicted, stale, cached, and unavailable states are explicit.
- Chargeable actions always require a fresh quote and explicit confirmation.
- Backend capabilities precede polished UI.
- Each phase exits with tests and a runnable demonstration.

## Phase 0 — Product and architecture baseline

Status: complete.

Deliverables:

- MVP boundaries, architecture decision, system diagram, initial threat model
- privacy data inventory and provider approval checklist
- monorepo and environment conventions

Exit criterion: constraints and trust boundaries are documented.

## Phase 1 — Platform and backend foundation

Status: complete.

Deliverables:

- NestJS service, PostgreSQL schema, Redis-ready local environment
- request validation, configuration validation, structured logging, health endpoint
- shared API contracts
- provider adapter contract and deterministic sandbox providers
- concurrent quote aggregation, timeout isolation, normalisation, and ranking
- unit tests for ranking and provider contracts
- minimal React Native shell proving workspace integration

Exit criterion: a local caller can request sandbox quotes from multiple providers,
receive a partial-success response, and see clear sandbox attribution.

## Phase 2 — Identity, consent, and provider connections

Status: complete.

Deliverables:

- OTP request/verify, refresh, logout, attempt limits, session/device revocation
- purpose/version-specific consent capture and withdrawal
- provider connection centre and token-envelope encryption
- account deletion and export-request workflow skeleton

Exit criterion: a user can authenticate, grant required consent, and manage
independent sandbox provider connections.

## Phase 3 — Places, routes, and comparison mobile flow

Status: complete.

Deliverables:

- authorised Places/Maps integration behind server-issued configuration
- current/manual/saved pickup flows
- route snapshot persistence
- home, search, loading, results, details, stale/offline/partial states

Exit criterion: authenticated users can compare quotes for a selected route.

## Phase 4 — Booking orchestration

Status: complete.

Deliverables:

- quote revalidation and explicit final-price confirmation
- idempotent API bookings and approved deep-link handoff records
- booking audit trail, signed callbacks, replay protection
- booking failure and retry tests

Exit criterion: sandbox API booking and deep-link handoff cannot be confused, and
retries cannot create duplicate bookings.

## Phase 5 — Active rides, notifications, and masked calling

Status: complete.

Deliverables:

- multiple active rides, independent event streams, provider concurrency warnings
- ride status state machine and notifications
- masked-calling interface and mock implementation

Exit criterion: supported sandbox rides transition deterministically and remain
isolated per booking.

## Phase 6 — Privacy, operations, and release hardening

Deliverables:

- retention jobs, export/deletion completion, audit search, support operations
- tracing, metrics, crash redaction, alerting, load and resilience tests
- accessibility review, store privacy forms, Android/iOS release checklists

Exit criterion: security, privacy, accessibility, and operational readiness reviews
have no unresolved launch-blocking findings.

## Provider launch gate

Every real provider stays disabled until official documentation and written
approval establish API access, scopes, products, quote fields, booking support,
deep-link format, webhooks, rate limits, retention, branding, and sandbox access.
