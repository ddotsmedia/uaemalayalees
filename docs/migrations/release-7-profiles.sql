-- Release 7 (additive): PersonalProfile listing and approval fields; ProfileApproval enum; LoginEvent. Nothing dropped or altered.
-- CreateEnum
CREATE TYPE "ProfileApproval" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "PersonalProfile" ADD COLUMN     "approvalNote" TEXT,
ADD COLUMN     "approvalStatus" "ProfileApproval" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "approvalUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "helpTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "hiring" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "listed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "yearsExperience" INTEGER;

-- CreateTable
CREATE TABLE "LoginEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LoginEvent_userId_createdAt_idx" ON "LoginEvent"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "LoginEvent" ADD CONSTRAINT "LoginEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

