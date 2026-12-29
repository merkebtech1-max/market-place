-- Replace percentage-based reservation pricing with fixed ETB fees.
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
  ('10000000-0000-4000-8000-000000000601', 1000, 5000, 100, 500, 500, true),
  ('10000000-0000-4000-8000-000000000602', 5001, 10000, 100, 1000, 1000, true),
  ('10000000-0000-4000-8000-000000000603', 10001, 50000, 100, 1500, 1500, true),
  ('10000000-0000-4000-8000-000000000604', 50001, 100000, 100, 2500, 2500, true),
  ('10000000-0000-4000-8000-000000000605', 100001, 500000, 100, 3000, 3000, true),
  ('10000000-0000-4000-8000-000000000606', 500001, NULL, 100, 5000, 5000, true);
