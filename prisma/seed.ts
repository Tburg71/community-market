import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.systemConfig.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });

  const email =
    process.env.FOUNDER_EMAIL ?? "founder@community-market.test";
  const password =
    process.env.FOUNDER_PASSWORD ?? "founder-change-me-12";
  const displayName = process.env.FOUNDER_DISPLAY_NAME ?? "Community Founder";
  const phoneE164 = process.env.FOUNDER_PHONE ?? "+15555550100";

  const existing = await prisma.person.findUnique({ where: { email } });
  if (existing) {
    const hasAdmin = await prisma.role.findFirst({
      where: { personId: existing.id, role: { in: ["admin", "founder"] } },
    });
    if (hasAdmin) {
      console.log(`Founder account already exists: ${email}`);
      return;
    }
    await prisma.role.createMany({
      data: [
        { personId: existing.id, role: "admin" },
        { personId: existing.id, role: "founder" },
        { personId: existing.id, role: "member" },
      ],
      skipDuplicates: true,
    });
    console.log(`Granted admin/founder roles to existing account: ${email}`);
    return;
  }

  const passwordHash = await hash(password, 12);
  await prisma.person.create({
    data: {
      email,
      passwordHash,
      displayName,
      phoneE164,
      emailVerified: new Date(),
      roles: {
        create: [
          { role: "member" },
          { role: "admin" },
          { role: "founder" },
        ],
      },
    },
  });

  console.log(`Seeded founder admin: ${email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());