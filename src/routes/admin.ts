// src/routes/admin.ts
import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Prisma } from "@prisma/client";

import { prisma } from "../lib/prisma";
import { requireRole } from "../middleware/auth";

export const adminRouter = Router();

/* ---------- validation ---------- */

const ownerSchema = z.object({
  name: z.string().trim().min(3).max(60),
  email: z.string().trim().email(),
  address: z.string().trim().max(400).optional().default(""),
  // ≥8 chars, 1 uppercase, 1 number, 1 symbol
  password: z.string().min(8).regex(/^(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/),
});

const storeSchema = z.object({
  name: z.string().trim().min(20).max(60),  // 20–60 chars
  email: z.string().trim().email(),
  address: z.string().trim().min(1).max(400),
  ownerId: z.string().trim().min(1),
});

/* ---------- routes ---------- */

// counts
adminRouter.get("/dashboard", requireRole("ADMIN"), async (_req: Request, res: Response) => {
  const [users, stores, ratings] = await Promise.all([
    prisma.user.count(),
    prisma.store.count(),
    prisma.rating.count(),
  ]);
  res.json({ users, stores, ratings });
});

// users (search/sort)
adminRouter.get("/users", requireRole("ADMIN"), async (req: Request, res: Response) => {
  const q = (req.query.q as string) ?? "";
  const sort = (req.query.sort as string) ?? "name";
  const dir = ((req.query.dir as string) ?? "asc") as "asc" | "desc";
  const safeSort = ["name", "email", "address", "role", "createdAt"].includes(sort) ? sort : "name";

  const users = await prisma.user.findMany({
    where: q
      ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, { address: { contains: q } }] }
      : undefined,
    orderBy: { [safeSort]: dir },
    select: { id: true, name: true, email: true, address: true, role: true },
  });

  res.json(users);
});

// list owners
adminRouter.get("/owners", requireRole("ADMIN"), async (req: Request, res: Response) => {
  const q = (req.query.q as string) ?? "";
  const owners = await prisma.user.findMany({
    where: {
      role: "OWNER",
      ...(q
        ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, { address: { contains: q } }] }
        : {}),
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, address: true, role: true },
  });
  res.json(owners);
});

// create owner (with credentials)
adminRouter.post("/owners", requireRole("ADMIN"), async (req: Request, res: Response) => {
  const parsed = ownerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { name, email, address, password } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return res.status(409).json({ error: "Email already exists" });

  const passwordHash = await bcrypt.hash(password, 10);
  const owner = await prisma.user.create({
    data: { name, email, address, role: "OWNER", passwordHash },
    select: { id: true, name: true, email: true, address: true, role: true },
  });

  res.status(201).json(owner);
});

// list stores
adminRouter.get("/stores", requireRole("ADMIN"), async (req: Request, res: Response) => {
  const q = (req.query.q as string) ?? "";
  const sort = (req.query.sort as string) ?? "name";
  const dir = ((req.query.dir as string) ?? "asc") as "asc" | "desc";
  const safeSort = ["name", "email", "address", "createdAt"].includes(sort) ? sort : "name";

  const stores = await prisma.store.findMany({
    where: q
      ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, { address: { contains: q } }] }
      : undefined,
    orderBy: { [safeSort]: dir },
    select: {
      id: true,
      name: true,
      email: true,
      address: true,
      createdAt: true,
      owner: { select: { id: true, name: true, email: true } },
      _count: { select: { ratings: true } },
    },
  });

  res.json(stores);
});

// create store
adminRouter.post("/stores", requireRole("ADMIN"), async (req: Request, res: Response) => {
  const parsed = storeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { name, email, address, ownerId } = parsed.data;

  const owner = await prisma.user.findUnique({ where: { id: ownerId }, select: { id: true, role: true } });
  if (!owner) return res.status(404).json({ error: "Owner not found" });
  if (owner.role !== "OWNER") return res.status(400).json({ error: "Selected user is not an OWNER" });

  try {
    const store = await prisma.store.create({
      data: { name, email, address, ownerId: owner.id },
      select: { id: true, name: true, email: true, address: true, ownerId: true, createdAt: true },
    });
    return res.status(201).json(store);
  } catch (err: any) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === "P2002") return res.status(409).json({ error: "Store email already exists" });
      if (err.code === "P2003") return res.status(400).json({ error: "Invalid ownerId (foreign key)" });
    }
    console.error("Create store error:", err);
    return res.status(500).json({ error: "Internal error creating store" });
  }
});
