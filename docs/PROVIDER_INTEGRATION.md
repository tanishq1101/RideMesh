# Provider integration gate

Production adapters for Uber, Ola, and Rapido are
`BLOCKED_BY_PROVIDER_APPROVAL`. Sandbox adapters exist solely for development and
testing and must never be presented as live provider data.

Before enabling any provider, record and review:

- official API and documentation owner;
- written partnership/production approval;
- OAuth/SSO/SDK flow and exact scopes;
- products and service areas;
- quote fields, TTL, attribution, and allowed caching;
- API booking capability and explicit price semantics;
- official deep-link format and supported prefill fields;
- webhook events, signature algorithm, rotation, and replay window;
- rate limits and retry guidance;
- retention/deletion restrictions;
- branding, ranking, and display requirements;
- sandbox/test accounts and launch certification process.

No missing field may be synthesized in production. Unsupported adapter operations
return the typed `NOT_SUPPORTED` result.

Google Places and Routes are also integration-gated. `MAPS_PROVIDER=google` remains
blocked until restricted credentials, billing, field masks, attribution, caching,
session-token policy, retention, quotas, and failure behaviour are reviewed.
