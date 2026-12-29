#!/usr/bin/env node
// Seeds CLEARLY FAKE sample data for local development and testing.
// Every account uses @example.test, every name starts with "Demo", and every title says "sample".
// Refuses any DATABASE_URL that is not on this machine. Never run it against a shared or production database.
import { PrismaClient } from '@prisma/client';
import { isLocalDatabaseUrl } from './make-admin.mjs';

const url = process.env.DATABASE_URL;
if (!isLocalDatabaseUrl(url)) {
  console.error('Refusing to seed: DATABASE_URL is not a local database.');
  process.exit(1);
}

const prisma = new PrismaClient();
const PEOPLE = [
  { email: 'demo-01@example.test', name: 'Demo Member One', username: '@demo_member_one', emirate: 'dubai', headline: 'Sample nurse (fake data)' },
  { email: 'demo-02@example.test', name: 'Demo Member Two', username: '@demo_member_two', emirate: 'sharjah', headline: 'Sample engineer (fake data)' },
  { email: 'demo-03@example.test', name: 'Demo Member Three', username: '@demo_member_three', emirate: 'abu-dhabi', headline: 'Sample teacher (fake data)' },
];

async function main() {
  const users = [];
  for (const p of PEOPLE) {
    const user = await prisma.user.upsert({
      where: { email: p.email },
      update: {},
      create: { email: p.email, phone: `+9710000000${PEOPLE.indexOf(p) + 1}`, emailVerified: true, phoneVerified: true },
    });
    await prisma.personalProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, username: p.username, name: p.name, headline: p.headline, emirate: p.emirate, area: 'Sample area', languages: ['English', 'Malayalam'], nativePlace: 'Thrissur' },
    });
    users.push(user);
  }

  const group = await prisma.group.upsert({
    where: { slug: 'demo-sample-group' },
    update: {},
    create: { slug: 'demo-sample-group', name: 'Sample Group (fake data)', description: 'Fake group for testing.', emirate: 'dubai', createdById: users[0].id, memberships: { create: { userId: users[0].id, role: 'ADMIN' } } },
  });

  const existingEvent = await prisma.event.findFirst({ where: { title: 'Sample Festival (fake data)' } });
  if (!existingEvent) {
    await prisma.event.create({
      data: { title: 'Sample Festival (fake data)', description: 'Fake festival for testing.', kind: 'FESTIVAL', emirate: 'dubai', location: 'Sample hall', startsAt: new Date(Date.now() + 60 * 86400000), organizerId: users[0].id, groupId: group.id },
    });
  }

  const existingJob = await prisma.job.findFirst({ where: { title: 'Sample Job (fake data)' } });
  if (!existingJob) {
    await prisma.job.create({
      data: { title: 'Sample Job (fake data)', company: 'Sample Company', description: 'Fake job posting for testing. Nothing here is a real vacancy.', emirate: 'sharjah', status: 'OPEN', posterId: users[1].id },
    });
    await prisma.job.create({
      data: { title: 'Sample Draft Job (fake data)', company: 'Sample Company', description: 'Fake draft posting; only its poster can see it.', emirate: 'dubai', status: 'DRAFT', posterId: users[1].id },
    });
  }

  console.log(`Seeded fake sample data into local database (${new URL(url).hostname}:${new URL(url).port || 5432}). Accounts end in @example.test.`);
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
