import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth";

export const storesRouter = Router();

type Dir = "asc" | "desc";
const dir = (v: string): Dir => (v === "desc" ? "desc" : "asc");
const order = (sort: string, d: Dir) =>
  sort === "address" ? ({ address: d } as const) :
  sort === "createdAt" ? ({ createdAt: d } as const) :
  ({ name: d } as const);

/** GET /api/stores?q=&sort=&dir=  (AUTH: any logged-in user) */
storesRouter.get("/", requireAuth, async (req, res) => {
  const q    = (req.query.q as string)    ?? "";
  const sort = (req.query.sort as string) ?? "name";
  const d    = dir((req.query.dir as string) ?? "asc");

  const rows = await prisma.store.findMany({
    where: q ? { OR: [ { name: { contains: q } }, { address: { contains: q } } ] } : undefined,
    orderBy: order(sort, d),
    select: {
      id: true,
      name: true,
      address: true,
      ratings: { select: { value: true, userId: true } },
    },
  });

  const me = req.session!.sub;
  const data = rows.map(r => {
    const all = r.ratings.map(x => x.value);
    const overall = all.length ? Math.round((all.reduce((a,b)=>a+b,0)/all.length)*10)/10 : null;
    const mine = r.ratings.find(x => x.userId === me)?.value ?? null;
    return { id: r.id, name: r.name, address: r.address, overallRating: overall, myRating: mine };
  });

  res.json(data);
});
