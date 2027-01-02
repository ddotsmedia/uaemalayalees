CREATE TABLE IF NOT EXISTS "HelpRequest" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "emirate" TEXT,
  "text" TEXT NOT NULL,
  "open" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HelpRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HelpRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "HelpRequest_open_createdAt_idx" ON "HelpRequest"("open", "createdAt");
CREATE TABLE IF NOT EXISTS "PrivateNote" (
  "userId" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PrivateNote_pkey" PRIMARY KEY ("userId", "targetId"),
  CONSTRAINT "PrivateNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PrivateNote_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "MemberAlert" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "industry" TEXT NOT NULL DEFAULT '',
  "emirate" TEXT NOT NULL DEFAULT '',
  "keyword" TEXT NOT NULL DEFAULT '',
  "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MemberAlert_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MemberAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "MemberAlert_userId_idx" ON "MemberAlert"("userId");
ALTER TABLE "Rsvp" ADD COLUMN IF NOT EXISTS "checkedInAt" TIMESTAMP(3);
ALTER TABLE "PersonalProfile" ADD COLUMN IF NOT EXISTS "workDomain" TEXT;
