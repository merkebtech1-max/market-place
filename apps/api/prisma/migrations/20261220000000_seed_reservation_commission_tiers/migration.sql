-- Replace any previous pricing configuration with the approved reservation-fee strategy.
UPDATE "CommissionTier"
SET "isActive" = false
WHERE "isActive" = true;

INSERT INTO "CommissionTier" (
  "id",
  "minPriceCents",
  "maxPriceCents",
  "percentageBps",
  "minFeeCents",
  "maxFeeCents",
  "isActive"
)
VALUES
  ('10000000-0000-4000-8000-000000000501', 100, 50000, 500, NULL, NULL, true),
  ('10000000-0000-4000-8000-000000000401', 50001, 100000, 400, NULL, NULL, true),
  ('10000000-0000-4000-8000-000000000301', 100001, 200000, 300, NULL, NULL, true),
  ('10000000-0000-4000-8000-000000000201', 200001, NULL, 200, NULL, NULL, true);
