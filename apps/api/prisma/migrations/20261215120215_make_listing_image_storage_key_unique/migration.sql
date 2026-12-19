/*
  Warnings:

  - A unique constraint covering the columns `[storageKey]` on the table `ListingImage` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "ListingImage_storageKey_key" ON "ListingImage"("storageKey");
