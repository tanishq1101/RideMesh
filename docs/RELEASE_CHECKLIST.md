# Android and iOS release checklist

## Shared

- production provider approvals and attribution reviewed;
- no sandbox/predicted data can appear without labels;
- privacy notice, purpose-specific consents, deletion, and export work end to end;
- accessibility screen-reader, contrast, text scaling, and Reduce Motion review;
- auth, booking idempotency, webhook, offline, slow-network, and recovery tests pass;
- secrets, logging redaction, retention, crash reporting, alerts, and support runbook reviewed.

## Android

- current target/compile SDK and Play policy checked at release time;
- foreground location purpose and runtime permission copy approved;
- data safety form matches actual SDK/network behaviour;
- notification permission and deep-link intent filters tested;
- signed AAB, Play Integrity decision, mapping files, and staged rollout ready.

## iOS

- current Xcode/iOS deployment requirements checked at release time;
- location and notification usage descriptions match actual purposes;
- privacy manifest and App Privacy answers match SDK/network behaviour;
- universal links/custom schemes are allowlisted and tested;
- archive signing, dSYM upload, TestFlight review, and phased release ready.

