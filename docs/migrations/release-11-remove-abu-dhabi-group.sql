-- Removes the unused group created by release-10. Kept if anyone else joined, posted or added an event.
DELETE FROM "Group" g
WHERE g.slug = 'abu-dhabi-malayalees'
  AND (SELECT count(*) FROM "Membership" m WHERE m."groupId" = g.id) <= 1
  AND NOT EXISTS (SELECT 1 FROM "Post" p WHERE p."groupId" = g.id)
  AND NOT EXISTS (SELECT 1 FROM "Event" e WHERE e."groupId" = g.id);
SELECT 'abu-dhabi groups left: ' || count(*) FROM "Group" WHERE slug = 'abu-dhabi-malayalees';
