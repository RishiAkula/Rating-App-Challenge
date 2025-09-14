// src/routes/auth.ts
import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../lib/prisma";

export const authRouter = Router();

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/* -------------------- Schemas -------------------- */
const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const publicSignupSchema = z.object({
  name: z.string().trim().min(3, "Name must be ≥ 3 chars").max(60),
  email: z.string().trim().email("Invalid email"),
  address: z.string().trim().max(400).optional().default(""),
  // ≥8 chars, 1 uppercase, 1 number, 1 symbol
  password: z
    .string()
    .min(8, "Password must be ≥ 8 chars")
    .regex(/^(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/, "Include 1 uppercase, 1 number, 1 symbol"),
});

/* -------------------- Helpers -------------------- */
function setSessionCookie(res: Response, token: string) {
  res.cookie("session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,          // set true when serving over HTTPS
    maxAge: ONE_WEEK_MS,
    path: "/",
  });
}

/* -------------------- Routes -------------------- */

authRouter.get("/ping", (_req: Request, res: Response) => {
  res.json({ auth: "ok" });
});

/** Self-signup: creates USER account and returns id */
authRouter.post("/register", async (req: Request, res: Response) => {
  const parsed = publicSignupSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { name, email, address, password } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return res.status(409).json({ error: "Email already exists" });

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { name, email, address, role: "USER", passwordHash },
    select: { id: true, name: true, email: true, role: true },
  });

  return res.status(201).json({
    message: "Account created. Please log in.",
    id: user.id,
    email: user.email,
    role: user.role,
  });
});

/** Login: sets httpOnly JWT cookie named 'session' */
authRouter.post("/login", async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid JSON body" });

  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign(
    { sub: user.id, role: user.role, email: user.email, name: user.name },
    JWT_SECRET,
    { expiresIn: "7d" }
  );

  setSessionCookie(res, token);
  res.json({ ok: true, id: user.id, role: user.role, email: user.email, name: user.name });
});

/** Who am I: relies on withSession middleware attaching req.session */
authRouter.get("/me", (req: Request, res: Response) => {
  // withSession should set req.session (any)
  const sess = (req as any).session;
  if (!sess) return res.status(401).json({ error: "Not authenticated" });
  res.json(sess);
});

/** Logout: clears cookie */
authRouter.post("/logout", (_req: Request, res: Response) => {
  res.clearCookie("session", { path: "/" });
  res.json({ ok: true });
});
