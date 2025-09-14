import jwt from "jsonwebtoken";
import { Response, Request } from "express";

const COOKIE = "session";
const SECRET = process.env.JWT_SECRET || "dev-secret";

export type Session = { sub:string; role:"ADMIN"|"USER"|"OWNER"; email:string; name:string };

export function signSession(p: Session) {
  return jwt.sign(p, SECRET, { algorithm: "HS256", expiresIn: "7d" });
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

export function getSession(req: Request): Session | null {
  const t = req.cookies?.[COOKIE];
  if (!t) return null;
  try { return jwt.verify(t, SECRET) as Session; }
  catch { return null; }
}

declare global { namespace Express { interface Request { session?: Session | null } } }
