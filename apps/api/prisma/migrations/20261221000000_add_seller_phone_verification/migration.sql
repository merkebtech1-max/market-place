ALTER TABLE "User"
  ADD COLUMN "pickupPhone" TEXT,
  ADD COLUMN "sharePickupPhone" BOOLEAN NOT NULL DEFAULT false;
