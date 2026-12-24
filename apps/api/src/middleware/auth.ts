import { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import admin from "firebase-admin";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";

if (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY && !admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert({ projectId: env.FIREBASE_PROJECT_ID, clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n") }) });
}
export interface AuthedRequest extends Request { userId?: string; userEmail?: string; }

export function signOwnerToken(authUid: string, email: string): string {
  const payload = Buffer.from(JSON.stringify({ authUid, email, exp: Date.now() + 7 * 86400000 })).toString("base64url");
  const sig = crypto.createHmac("sha256", env.CRON_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifyOwnerToken(token: string): { authUid: string; email: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", env.CRON_SECRET).update(payload).digest("base64url");
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  return decoded.exp && decoded.exp > Date.now() ? { authUid: decoded.authUid, email: decoded.email } : null;
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return res.status(401).json({ error: "Missing Bearer token" });
    const token = header.slice(7);
    let authUid: string, email: string;
    const owner = verifyOwnerToken(token);
    if (owner) { authUid = owner.authUid; email = owner.email; }
    else if (env.NODE_ENV !== "production" && env.DEV_BYPASS_AUTH_TOKEN && token === env.DEV_BYPASS_AUTH_TOKEN) {
      authUid = env.SEED_USER_AUTH_UID || "local-owner-uid"; email = env.SEED_USER_EMAIL || "candidate@example.com";
    } else if (admin.apps.length) {
      const d = await admin.auth().verifyIdToken(token); authUid = d.uid; email = d.email || `${d.uid}@firebase.local`;
    } else return res.status(401).json({ error: "Invalid session token" });

    let user = await prisma.user.findUnique({ where: { authUid } });
    if (!user) user = await prisma.user.create({ data: { authUid, email } });
    req.userId = user.id; req.userEmail = user.email; return next();
  } catch { return res.status(401).json({ error: "Invalid or expired token" }); }
}
