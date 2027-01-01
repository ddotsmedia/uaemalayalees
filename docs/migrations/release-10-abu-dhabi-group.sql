-- The Abu Dhabi Malayalees group, owned by the first admin. Does nothing if there is no admin or it exists.
WITH g AS (
  INSERT INTO "Group" (id, slug, name, description, emirate, "createdById", "updatedAt")
  SELECT gen_random_uuid()::text, 'abu-dhabi-malayalees', 'Abu Dhabi Malayalees',
         'Malayalees living and working in Abu Dhabi.', 'abu-dhabi', id, now()
  FROM "User" WHERE role = 'ADMIN' ORDER BY "createdAt" LIMIT 1
  ON CONFLICT (slug) DO NOTHING
  RETURNING id, "createdById"
)
INSERT INTO "Membership" (id, "groupId", "userId", role)
SELECT gen_random_uuid()::text, id, "createdById", 'ADMIN' FROM g;
