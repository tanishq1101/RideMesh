# Phase 2 identity, consent, and connection security

## RideMitra authentication

The RideMitra OTP authenticates only the RideMitra account. It never authenticates
the user to Uber, Ola, Rapido, or another transport provider.

OTP request flow:

1. normalise and validate an Indian mobile number;
2. derive a deterministic HMAC lookup value;
3. enforce a per-phone request window;
4. generate a cryptographically random six-digit OTP;
5. store only an OTP HMAC inside a short-lived Redis challenge;
6. send through the configured messaging gateway;
7. delete the challenge immediately after successful verification.

Production startup is deliberately blocked until an approved messaging provider is
implemented. The development gateway never sends a real message and returns the
fixed development code only when `NODE_ENV=development`.

## Sessions

- Access tokens are signed JWTs containing only user, session, and device UUIDs.
- Refresh tokens are opaque random values; only an HMAC is persisted.
- Every refresh rotates the stored token atomically.
- The access guard checks the backing session and device on every protected call,
  so logout and device revocation take effect immediately.
- Users can list and revoke their own sessions.

## Sensitive fields

Phone numbers and future provider tokens use AES-256-GCM envelopes with a random
96-bit IV. Lookup values use keyed HMACs rather than plain hashes. Production should
replace the environment-provided data key with envelope encryption backed by a
managed KMS and support key-version rotation.

## Consent

Consent records are purpose-specific, notice-versioned, scoped, and audited.
Granting a newer record withdraws the prior active record for that purpose without
deleting history. Withdrawing `PROVIDER_CONNECTION` consent also revokes connected
provider accounts and removes locally stored provider token ciphertext.

Current notice version: `2026-07-01`.

## Provider connections

Every transport provider is connected independently. Connection requests require:

- an authenticated RideMitra session;
- active `PROVIDER_CONNECTION` consent containing `provider:connect`;
- explicitly requested, allowlisted provider scopes;
- an enabled adapter.

Sandbox adapters return no real tokens. Production adapters remain
`BLOCKED_BY_PROVIDER_APPROVAL`; no scraping, UI automation, or credential reuse
fallback exists.

