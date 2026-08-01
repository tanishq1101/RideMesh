-- At most one live privacy-relay session may exist for a ride. Terminal and
-- expired sessions clear this key while retaining their audit history.
ALTER TABLE "MaskedCallSession" ADD COLUMN "activeKey" TEXT;
CREATE UNIQUE INDEX "MaskedCallSession_activeKey_key" ON "MaskedCallSession"("activeKey");
