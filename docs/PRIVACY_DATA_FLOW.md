# Privacy data-flow inventory

| Data | Purpose | Store | Initial retention | Notes |
|---|---|---|---|---|
| phone number | RideMitra login and notices | encrypted user field | account lifetime + legal window | never sent to a provider without explicit purpose |
| OTP | verify current login attempt | Redis HMAC challenge only | max 5 minutes | attempt-limited; deleted immediately after success |
| precise pickup/destination | route preview and quote comparison | AES-GCM encrypted route/search fields | configurable, default 30 days | foreground use; redact from logs and analytics |
| saved place | user-requested pickup convenience | encrypted SavedPlace fields | until user deletion | soft delete, user-owned access only |
| provider OAuth token | authorised provider access | encrypted provider account | until disconnect/expiry | rotate and revoke |
| quotes | comparison and booking evidence | PostgreSQL | configurable, default 30 days | includes source and freshness |
| ride/driver details | active ride experience | PostgreSQL | provider/legal policy | only authorised API fields |
| device push token | notifications | encrypted device field | until revoke/invalid | purpose-specific consent |
| audit event | fraud/security/accountability | append-only store | configurable legal window | contains IDs, not raw sensitive values |
| masked-call metadata | connect assigned parties | PostgreSQL | short operational window | recording disabled by default |

Deletion is a workflow: immediately revoke sessions/connections, soft-delete the
account, then purge or irreversibly anonymise data unless a documented legal hold
applies. Consent withdrawal is prospective and does not silently erase mandatory
booking records.
