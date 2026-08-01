# Phase 3 location and comparison

## Implemented journey

1. Restore or establish a RideMitra session.
2. Display the current privacy notice and obtain explicit core/location consent.
3. Request native foreground location, or continue with manual pickup.
4. Select a saved place or search the sandbox place adapter.
5. Search a destination using a client-generated autocomplete session token.
6. persist an encrypted search request and route snapshot;
7. request provider quotations concurrently;
8. display partial, empty, loading, error, offline, expired, and sandbox states.

The mobile UI remains intentionally minimal. Phase 3 prioritises correct permissions,
state handling, secure session storage, and complete data flow.

## Location rules

- Only foreground native location permission is requested.
- Background location is not configured.
- GPS coordinates are never inferred from radio/signal frequency.
- Manual and saved-place selection remain available when permission is denied.
- Search coordinates and addresses are encrypted before PostgreSQL storage.
- Logs redact coordinate field names.

## Sandbox maps adapters

`MockPlacesProvider` contains a small labelled Indian development dataset.
`MockRouteProvider` estimates distance and duration deterministically and labels the
result `SANDBOX`. Neither result is presented as Google/provider data.

Setting `MAPS_PROVIDER=google` currently fails closed with
`BLOCKED_BY_MAPS_CREDENTIALS_AND_POLICY_REVIEW`.

Before enabling Google Places/Routes:

- configure authorised Android/iOS/server keys with API restrictions;
- enable billing and approved APIs;
- review attribution, caching, session-token, retention, and display requirements;
- implement field masks and cost controls;
- add contract and quota/failure tests;
- replace sandbox attribution and prohibit mock fallback in production.

## Mobile session storage

Access and refresh tokens are stored through `expo-secure-store`. The installation
identifier is generated with `expo-crypto`. A `401` triggers one refresh-token
rotation and one retry; an invalid refresh token clears the secure session.

## Docker verification

The complete authenticated flow is now verified against local Docker PostgreSQL
and Redis as part of Phase 4. The original infrastructure limitation is closed.
