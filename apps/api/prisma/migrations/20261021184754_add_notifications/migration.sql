-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('LISTING_APPROVED', 'LISTING_REMOVED', 'LISTING_EXPIRING_SOON', 'LISTING_EXPIRED', 'RESERVATION_CREATED', 'RESERVATION_COMPLETED', 'RESERVATION_AUTO_COMPLETED', 'RESERVATION_CANCELLED', 'DISPUTE_OPENED', 'DISPUTE_RESOLVED', 'REFUND_PROCESSED', 'RATING_PROMPT', 'RATING_RECEIVED', 'REPORT_ACTIONED', 'SYSTEM');

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "titleEn" TEXT NOT NULL,
    "titleAm" TEXT NOT NULL,
    "bodyEn" TEXT NOT NULL,
    "bodyAm" TEXT NOT NULL,
    "metadata" JSONB,
    "isPersistent" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

-- CreateIndex
CREATE INDEX "Notification_isPersistent_readAt_createdAt_idx" ON "Notification"("isPersistent", "readAt", "createdAt");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
