-- Seed/QA accounts stay in the database but are excluded from public community surfaces.
ALTER TABLE "User" ADD COLUMN "isTestAccount" BOOLEAN NOT NULL DEFAULT false;

-- Accounts created by prisma/traffic-seed.ts (personas, not real community members).
UPDATE "User" SET "isTestAccount" = true
WHERE lower("email") IN (
  'gridiron.guru.2026@gmail.com', 'fourth.down.frank@gmail.com', 'blitz.crazy.2026@gmail.com',
  'redzone.rebel@gmail.com', 'cover.two.tom@gmail.com', 'monday.morning.qb.26@gmail.com',
  'pigskin.prophet@gmail.com', 'third.and.long.2026@gmail.com', 'sack.master.99@gmail.com',
  'hail.mary.hero@gmail.com', 'zone.read.zach@gmail.com', 'route.runner.nia@gmail.com',
  'two.minute.drill.26@gmail.com', 'goal.line.grace@gmail.com', 'special.teams.stan@gmail.com',
  'overtime.oliver@gmail.com'
);

CREATE INDEX "User_isTestAccount_idx" ON "User"("isTestAccount");
