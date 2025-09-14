import "dotenv/config";
import "module-alias/register";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";

import { withSession } from "./middleware/auth";
import { authRouter } from "./routes/auth";
import { adminRouter } from "./routes/admin";
import { storesRouter } from "./routes/stores";
import { ratingsRouter } from "./routes/ratings";
import { ownerRouter } from "./routes/owner";

const app = express();

/* ---- core middleware (order matters) ---- */
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(withSession);

/* serve static files in /public for the simple UI */
app.use(express.static(path.resolve(process.cwd(), "public")));

/* quick health check */
app.get("/health", (_req, res) => res.json({ ok: true }));

/* ---- mount API routers ---- */
app.use("/api/auth", authRouter);
app.use("/api/admin", adminRouter);
app.use("/api/stores", storesRouter);
app.use("/api/ratings", ratingsRouter);
app.use("/api/owner", ownerRouter);

/* 404 for unknown API routes */
app.use((req, res) => {
  if (req.path.startsWith("/api/")) return res.status(404).json({ error: "Not found" });
  // fall through to index.html for non-API if you prefer SPA behavior
  res.status(404).sendFile(path.resolve(process.cwd(), "public", "index.html"));
});

const PORT = Number(process.env.PORT || 4000);
app.listen(PORT, "127.0.0.1", () => {
  console.log(`API running on http://127.0.0.1:${PORT}`);
});



