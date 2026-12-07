-- Allow Google-authenticated accounts to exist without a phone number.
ALTER TABLE "User" ALTER COLUMN "phone" DROP NOT NULL;

-- Link each marketplace account to one verified Supabase/Google identity.
ALTER TABLE "User"
  ADD COLUMN "email" TEXT,
  ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "supabaseUserId" TEXT;

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_supabaseUserId_key" ON "User"("supabaseUserId");
