-- Release 2 phase D (additive): Endorsement, Recommendation, HelpOffer, Festival. Nothing dropped or altered.
-- CreateTable
CREATE TABLE "Endorsement" (
    "id" TEXT NOT NULL,
    "endorserId" TEXT NOT NULL,
    "profileUserId" TEXT NOT NULL,
    "skill" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Endorsement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Recommendation" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "Recommendation_pkey" PRIMARY KEY ("id")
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
CREATE INDEX "Endorsement_profileUserId_skill_idx" ON "Endorsement"("profileUserId", "skill");

-- CreateIndex
CREATE UNIQUE INDEX "Endorsement_endorserId_profileUserId_skill_key" ON "Endorsement"("endorserId", "profileUserId", "skill");

-- CreateIndex
CREATE INDEX "Recommendation_recipientId_status_idx" ON "Recommendation"("recipientId", "status");

-- CreateIndex
CREATE INDEX "HelpOffer_active_kind_idx" ON "HelpOffer"("active", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "Festival_slug_key" ON "Festival"("slug");

-- AddForeignKey
ALTER TABLE "Endorsement" ADD CONSTRAINT "Endorsement_endorserId_fkey" FOREIGN KEY ("endorserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Endorsement" ADD CONSTRAINT "Endorsement_profileUserId_fkey" FOREIGN KEY ("profileUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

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
