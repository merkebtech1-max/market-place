UPDATE "CommissionTier"
SET "minFeeCents" = 100
WHERE "isActive" = true
  AND ("minFeeCents" IS NULL OR "minFeeCents" < 100);
