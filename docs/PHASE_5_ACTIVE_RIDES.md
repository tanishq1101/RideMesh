# Phase 5 active rides, notifications, and masked calling

## Ride lifecycle

Every accepted API booking creates exactly one ride. Deep-link handoffs do not
create rides because `HANDED_OFF` is not provider confirmation.

The supported forward lifecycle is:

`REQUESTED → CONFIRMED → DRIVER_ASSIGNED → DRIVER_ARRIVING → DRIVER_ARRIVED → IN_PROGRESS → COMPLETED`

`CANCELLED` and `FAILED` are terminal exits from any non-terminal state. Completed,
cancelled, and failed rides reject later transitions. Provider reconciliation may
skip forward when an authoritative provider status is ahead, but it cannot regress.

Each accepted transition:

- increments an optimistic `version`;
- appends a `RideStatusEvent` with a hashed external-event identity;
- encrypts the source payload;
- adds a redacted audit event;
- creates a separate in-app notification;
- updates lifecycle timestamps;
- revokes active masked-call sessions when terminal.

The compare-and-update condition includes ride id, user id, current status, and
version. Simultaneous stale updates therefore cannot both succeed.

## Multiple rides and isolation

`GET /v1/rides/active` returns all non-terminal rides rather than assuming a
single current trip. When more than one exists, the response contains a concurrency
warning with the active count and provider identifiers.

Every ride is permanently keyed to one booking and provider. Ownership checks are
applied to ride details, reconciliation, sandbox progression, notifications, and
masked calls. Advancing one ride never updates another ride's version or event
stream.

## Reconciliation and sandbox progression

`POST /v1/rides/:rideId/reconcile` reads the encrypted external booking reference
and asks the originating adapter for status. Unknown provider states fail closed.

`POST /v1/rides/:rideId/sandbox/advance` advances exactly one state and is rejected
when `NODE_ENV=production`. It exists only to demonstrate event ordering and mobile
states until approved provider callbacks are implemented.

Booking cancellation is propagated into the associated ride. An already-cancelled
booking retries that propagation idempotently. Completed, cancelled, or failed
rides are rejected before the provider cancellation endpoint is called.

## Notifications

Ride status changes create `IN_APP` notifications with non-sensitive copy and a
ride identifier. Users can list and mark notifications read. The feed is bounded
to the latest 100 entries.

An optional push-token endpoint requires separate `NOTIFICATIONS` consent. Tokens
are encrypted at rest. No external push delivery is claimed in Phase 5; production
delivery remains blocked by provider credentials and mobile-permission review.

## Masked calling

The masked-calling interface is deliberately non-dialable:

- available only between driver assignment and ride completion;
- returns a `ridemitra-sandbox-call://` URI that the app does not open;
- displays “Sandbox privacy relay (not dialable)”;
- records that call recording is disabled;
- expires after ten minutes;
- reuses one active session per ride through a database uniqueness key;
- revokes the session at completion, cancellation, or failure.

No real phone number, telecom bridge, call recording, or driver contact data is
used. Production masked calling remains blocked until an approved telecom/provider
integration defines consent, retention, emergency, abuse, and recording policy.

## React Native flow

The functional mobile implementation adds:

- active-rides list with concurrency warnings;
- ride details and ordered event history;
- manual provider reconciliation;
- clearly labelled sandbox state advancement;
- assigned sandbox driver/vehicle display;
- notification feed with read state;
- masked-call session display without invoking the phone dialler.

UI polish and native push permission prompts remain deferred.

## Verification

- Four Prisma migrations are applied to Docker PostgreSQL.
- PostgreSQL and Redis health checks pass.
- Shared contracts, NestJS API, and React Native type checks pass.
- 54 tests across 15 suites pass.
- The built API completed two simultaneous rides for one user.
- Advancing one ride left the other ride and event stream unchanged.
- The concurrency warning included both providers.
- Masked-call creation was idempotent and its database uniqueness is enforced.
- Completing a ride produced five ordered events and revoked its call session.
- Notifications were persisted and marked `READ`.
- Cancelling the remaining booking moved its ride to `CANCELLED`, removed it from
  the active list, revoked the relay, and created a cancellation notification.
- Android Expo export passed with 846 modules and a 2.31 MB Hermes bundle.

## Production gate

All rides, driver details, vehicles, statuses, notifications, and call sessions are
labelled sandbox data. Real provider ride tracking remains disabled until official
status definitions, webhook contracts, authentication, ordering, retry semantics,
retention, customer-support procedures, and written provider approval are complete.
