# Initial security threat model

## Highest-priority threats and controls

| Threat | Primary controls |
|---|---|
| OTP brute force or enumeration | generic responses, phone HMAC lookup, per-phone/device/IP limits, short TTL, attempt cap |
| provider token theft | envelope encryption, managed KMS, scope minimisation, rotation, no token logs |
| duplicate chargeable booking | mandatory idempotency key, database uniqueness, transaction, fresh validation |
| webhook forgery or replay | raw-body HMAC/signature validation, timestamp window, nonce/event uniqueness |
| quote manipulation | TLS, server-side adapter mapping, immutable source snapshot, expiry validation |
| privacy leakage in logs | structured allowlist logging and redaction of phone, OTP, tokens, coordinates |
| cross-user ride access | authenticated subject checks on every entity query, non-sequential UUIDs |
| malicious deep link | adapter allowlist, URI validation, no arbitrary client-supplied URL |
| internal overreach | least-privilege roles, purpose-limited access, audit trail |

## Open reviews before release

- STRIDE review for every external provider callback;
- mobile secret and certificate strategy;
- DPDP Act consent/notice/legal-basis review by Indian counsel;
- incident response and breach notification procedure;
- penetration test of auth, booking, and provider callbacks;
- dependency and container supply-chain review.

