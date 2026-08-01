# RideMitra MVP product requirements

## Problem

Indian riders often compare multiple transport services manually. RideMitra offers
one trustworthy comparison surface without scraping, impersonating, or automating
provider applications.

## MVP outcome

A user can choose pickup, destination, and mode; compare authorised real-time or
clearly marked sandbox quotations; understand why results are ordered; and continue
through an approved API booking or provider deep link.

## Primary user journey

1. Sign in to RideMitra with a RideMitra-specific phone OTP.
2. review privacy purposes and grant versioned consent;
3. independently connect supported transport providers;
4. choose pickup, destination, and Bike, Auto/Taxi, or Car;
5. compare attributed quotations with freshness and availability;
6. inspect a quotation and continue to booking;
7. explicitly confirm any chargeable API booking, or acknowledge a deep-link
   handoff;
8. follow verified active ride state where supported.

## Non-goals

- scraping or automating provider apps;
- sharing RideMitra credentials or OTPs with providers;
- inventing live prices, ratings, surge values, or availability;
- payments aggregation in the first MVP;
- a production surge prediction model;
- bypassing provider limits on concurrent bookings.

## Success measures

- quote comparison success and partial-success rates;
- p50/p95 comparison latency by provider;
- quote-to-handoff and quote-to-confirmed-booking conversion, kept distinct;
- stale quote and revalidation change rates;
- provider adapter error rate;
- account deletion and consent withdrawal completion rate.

## Acceptance criteria

- mock data is labelled `SANDBOX` in API payloads and UI;
- unavailable provider calls do not fail the entire comparison;
- default order is available, lowest minimum fare, then lowest ETA;
- best-value weights are deterministic and disclosed;
- deep-link handoff never produces `CONFIRMED` without authorised proof;
- booking writes require an idempotency key and explicit confirmation;
- logs redact phone numbers, coordinates, OTPs, and tokens.

