-- A provider quotation can cross the booking boundary only once. Safe retries
-- reuse the original booking through the separate user/idempotency-key index.
CREATE UNIQUE INDEX "Booking_userId_quoteId_key" ON "Booking"("userId", "quoteId");
