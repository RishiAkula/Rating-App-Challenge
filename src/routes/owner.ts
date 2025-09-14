import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireRole } from "../middleware/auth";

export const ownerRouter = Router();

/**
 * List the current owner's stores (even if they have 0 ratings)
 */
ownerRouter.get("/stores", requireRole("OWNER"), async (req, res) => {
  const ownerId = req.session!.sub;

  const stores = await prisma.store.findMany({
    where: { ownerId },
    select: {
      id: true,
      name: true,
      email: true,
      address: true,
      createdAt: true,
      ratings: {
        select: {
          id: true,
          value: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  res.json(stores);
});

/**
 * Ratings summary for each store the owner owns
 * Always returns an entry per store (avg can be null if no ratings yet)
 */
ownerRouter.get("/ratings", requireRole("OWNER"), async (req, res) => {
  const ownerId = req.session!.sub;

  const stores = await prisma.store.findMany({
    where: { ownerId },
    select: {
      id: true,
      name: true,
      ratings: {
        select: {
          value: true,
          user: { select: { id: true, name: true, email: true } },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  const result = stores.map((s) => {
    const values = s.ratings.map((r) => r.value);
    const avg =
      values.length > 0
        ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100
        : null;

    return {
      store: { id: s.id, name: s.name },
      average: avg,
      raters: s.ratings.map((r) => ({
        id: r.user?.id ?? null,
        name: r.user?.name ?? "Unknown",
        email: r.user?.email ?? "",
        value: r.value,
      })),
      count: values.length,
    };
  });

  res.json({ ratings: result });
});
