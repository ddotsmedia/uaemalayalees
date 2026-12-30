-- Networking phase 1 (additive): Endorsement, Recommendation, ProfileView, Festival, HelpOffer tables; PersonalProfile columns. Nothing dropped or altered.
-- CreateEnum
CREATE TYPE "RecommendationStatus" AS ENUM ('PENDING', 'SHOWN', 'HIDDEN');

-- AlterTable
ALTER TABLE "PersonalProfile" ADD COLUMN     "industry" TEXT,
ADD COLUMN     "portfolioLinks" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "profileViewsOptOut" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Endorsement" (
    "id" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Endorsement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Recommendation" (
    "id" TEXT NOT NULL,
    "toUserId" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "RecommendationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Recommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfileView" (
    "id" TEXT NOT NULL,
    "profileUserId" TEXT NOT NULL,
    "viewerId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProfileView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HelpOffer" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "emirate" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HelpOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Festival" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" TIMESTAMP(3),
    "note" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Festival_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Endorsement_skillId_fromUserId_key" ON "Endorsement"("skillId", "fromUserId");

-- CreateIndex
CREATE INDEX "Recommendation_toUserId_status_idx" ON "Recommendation"("toUserId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Recommendation_toUserId_fromUserId_key" ON "Recommendation"("toUserId", "fromUserId");

-- CreateIndex
CREATE INDEX "ProfileView_profileUserId_day_idx" ON "ProfileView"("profileUserId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "ProfileView_profileUserId_viewerId_day_key" ON "ProfileView"("profileUserId", "viewerId", "day");

-- CreateIndex
CREATE INDEX "HelpOffer_active_kind_idx" ON "HelpOffer"("active", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "Festival_slug_key" ON "Festival"("slug");

-- AddForeignKey
ALTER TABLE "Endorsement" ADD CONSTRAINT "Endorsement_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Endorsement" ADD CONSTRAINT "Endorsement_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileView" ADD CONSTRAINT "ProfileView_profileUserId_fkey" FOREIGN KEY ("profileUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileView" ADD CONSTRAINT "ProfileView_viewerId_fkey" FOREIGN KEY ("viewerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HelpOffer" ADD CONSTRAINT "HelpOffer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Festival names only. Dates stay empty until an admin sets them at /admin/festivals.
INSERT INTO "Festival" (id, slug, name, date, "updatedAt")
SELECT 'fest-onam', 'onam', 'Onam', NULL, now() WHERE NOT EXISTS (SELECT 1 FROM "Festival" WHERE slug = 'onam');
INSERT INTO "Festival" (id, slug, name, date, "updatedAt")
SELECT 'fest-vishu', 'vishu', 'Vishu', NULL, now() WHERE NOT EXISTS (SELECT 1 FROM "Festival" WHERE slug = 'vishu');
INSERT INTO "Festival" (id, slug, name, date, "updatedAt")
SELECT 'fest-eid-al-fitr', 'eid-al-fitr', 'Eid al-Fitr', NULL, now() WHERE NOT EXISTS (SELECT 1 FROM "Festival" WHERE slug = 'eid-al-fitr');
INSERT INTO "Festival" (id, slug, name, date, "updatedAt")
SELECT 'fest-eid-al-adha', 'eid-al-adha', 'Eid al-Adha', NULL, now() WHERE NOT EXISTS (SELECT 1 FROM "Festival" WHERE slug = 'eid-al-adha');
INSERT INTO "Festival" (id, slug, name, date, "updatedAt")
SELECT 'fest-diwali', 'diwali', 'Diwali', NULL, now() WHERE NOT EXISTS (SELECT 1 FROM "Festival" WHERE slug = 'diwali');
INSERT INTO "Festival" (id, slug, name, date, "updatedAt")
SELECT 'fest-christmas', 'christmas', 'Christmas', NULL, now() WHERE NOT EXISTS (SELECT 1 FROM "Festival" WHERE slug = 'christmas');
