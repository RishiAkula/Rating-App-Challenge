import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireRole } from "../middleware/auth";
import { z } from "zod";

export const ratingsRouter = Router();

const ratingSchema = z.object({
  storeId: z.string().min(1),
  value: z.number().int().min(1).max(5),
});

/** POST /api/ratings  (AUTH: USER) — upsert rating */
ratingsRouter.post("/", requireRole("USER"), async (req, res) => {
  const parsed = ratingSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { storeId, value } = parsed.data;
  const userId = req.session!.sub;

  const record = await prisma.rating.upsert({
    where: { userId_storeId: { userId, storeId } },
    update: { value },
    create: { userId, storeId, value },
  });

  res.status(201).json(record);
});
