import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env } from "./config/env";
import { apiRouter } from "./routes/api";
import { trackerRouter } from "./routes/tracker";

export const app = express();
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));
app.get("/health", (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
app.use("/api", apiRouter);
app.use("/api", trackerRouter);
if (process.env.NODE_ENV !== "test") app.listen(env.PORT, () => console.log(`Autopilot API on ${env.PORT}`));
