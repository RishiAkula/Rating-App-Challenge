import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding…");

  const adminPassword = "Admin@123";
  const ownerPassword = "Owner@123";
  const userPassword  = "User@1234!";

  // ADMIN
  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      name: "Administrator Account For Challenge",
      email: "admin@example.com",
      address: "Admin Address",
      role: "ADMIN",
      passwordHash: await bcrypt.hash(adminPassword, 10),
    },
  });

  // OWNER
  const owner = await prisma.user.upsert({
    where: { email: "owner@example.com" },
    update: {},
    create: {
      name: "Store Owner Account For Challenge",
      email: "owner@example.com",
      address: "Owner Address",
      role: "OWNER",
      passwordHash: await bcrypt.hash(ownerPassword, 10),
    },
  });

  // NORMAL USER
  const user = await prisma.user.upsert({
    where: { email: "user1@example.com" },
    update: {},
    create: {
      name: "Normal Applicant Name Long Enough",
      email: "user1@example.com",
      address: "User Address",
      role: "USER",
      passwordHash: await bcrypt.hash(userPassword, 10),
    },
  });

  // STORE for the owner (name ≥ 20 chars)
  const store = await prisma.store.upsert({
    where: { email: "mystore@example.com" },
    update: {},
    create: {
      name: "My Sample Store Name Long Enough",
      email: "mystore@example.com",
      address: "123 Market St, Cityville",
      ownerId: owner.id,
    },
  });

  // Give the user a rating for that store
  await prisma.rating.upsert({
    where: { userId_storeId: { userId: user.id, storeId: store.id } },
    update: { value: 5 },
    create: { userId: user.id, storeId: store.id, value: 5 },
  });

  console.log("Seed complete:");
  console.log({
    admin: admin.email,
    owner: owner.email,
    user: user.email,
    store: store.name,
  });
  console.log("Passwords:", {
    admin: adminPassword,
    owner: ownerPassword,
    user: userPassword,
  });
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
