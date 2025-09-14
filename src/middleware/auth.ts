import { Request, Response, NextFunction } from "express";
import { getSession } from "../lib/auth";

export function withSession(req: Request, _res: Response, next: NextFunction) {
  req.session = getSession(req);
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session) return res.status(401).json({ error: "Unauthorized" });
  next();
}


// assumes you already attach req.session in withSession
export function requireRole(role: "ADMIN" | "OWNER" | "USER") {
  return (req: Request, res: Response, next: NextFunction) => {
    const sess: any = (req as any).session;
    if (!sess || sess.role !== role) return res.status(403).json({ error: "Forbidden" });
    next();
  };
}

