import express from "express";
import crypto from "crypto";
import multer from "multer";
import path from "path";
import { z } from "zod";
import { Prisma } from "@prisma/client"; import { prisma } from "../lib/prisma";
import { requireAuth, AuthedRequest, signOwnerToken } from "../middleware/auth";
import { decryptJson, encryptJson } from "../lib/crypto";
import { parseResumeBuffer } from "../profile/resumeParser";
import { saveFile } from "../lib/storage";
import { runDailyPipelineForUser } from "../scheduler/dailyPipeline";
import { runApplicationWorkflow } from "../automation/atsEngine";
import { generateTailoredApplicationDocs } from "../resume/resumeGenerator";
import { logAudit } from "../lib/audit";
import { env } from "../config/env";

export const apiRouter = express.Router();
const upload = multer({ limits: { fileSize: 8 * 1024 * 1024 }, fileFilter: (_req, file, cb) => cb(null, ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(file.mimetype)) });

apiRouter.post("/auth/login", async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  const expectedEmail = env.SEED_USER_EMAIL || "candidate@example.com", expectedPass = env.APP_OWNER_PASSWORD || "";
  if (!expectedPass || !email || !password) return res.status(401).json({ error: "Invalid credentials" });
  const passOk = password.length === expectedPass.length && crypto.timingSafeEqual(Buffer.from(password), Buffer.from(expectedPass));
  if (email.toLowerCase() !== expectedEmail.toLowerCase() || !passOk) return res.status(401).json({ error: "Invalid email or password" });
  return res.json({ token: signOwnerToken(env.SEED_USER_AUTH_UID || "local-owner-uid", expectedEmail) });
});

apiRouter.get("/dashboard/overview", requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId!; const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
  const [newToday, strongMatches, apps, sources, recentRuns, settings] = await Promise.all([
    prisma.jobPosting.count({ where: { userId, discoveredAt: { gte: startOfDay } } }),
    prisma.jobPosting.count({ where: { userId, classification: { in: ["STRONG", "EXCEPTIONAL"] } } }),
    prisma.application.findMany({ where: { userId } }),
    prisma.jobSource.findMany({ where: { userId } }),
    prisma.dailyRunLog.findMany({ where: { userId }, orderBy: { startedAt: "desc" }, take: 5 }),
    prisma.automationSettings.findUnique({ where: { userId } }),
  ]);
  const submitted = apps.filter((a) => ["SUBMITTED_SUCCESSFULLY", "CONFIRMATION_RECEIVED"].includes(a.status)).length;
  const confirmations = apps.filter((a) => a.status === "CONFIRMATION_RECEIVED" || Boolean(a.confirmationEvidence)).length;
  const awaitingInput = apps.filter((a) => ["AWAITING_APPROVAL", "BLOCKED_BY_MISSING_INFO", "BLOCKED_BY_AUTH"].includes(a.status)).length;
  const interviews = apps.filter((a) => a.status === "INTERVIEW_SCHEDULED").length;
  const rejections = apps.filter((a) => a.status === "REJECTED").length;
  const responses = apps.filter((a) => ["RECRUITER_RESPONSE", "INTERVIEW_SCHEDULED", "OFFER_RECEIVED", "REJECTED"].includes(a.status)).length;
  res.json({ kpis: { newToday, strongMatches, submitted, confirmations, awaitingInput, interviews, rejections, responseRate: submitted ? Math.round((responses / submitted) * 100) : 0, successRate: apps.length ? Math.round((submitted / apps.length) * 100) : 0 }, sources, recentRuns, settings });
});

apiRouter.get("/profile", requireAuth, async (req: AuthedRequest, res) => {
  const p = await prisma.candidateProfile.findUnique({ where: { userId: req.userId! } });
  if (!p) return res.status(404).json({ error: "Profile not found" });
  res.json({ ...p, pii: decryptJson(p.encryptedPii) ?? {}, workDetails: decryptJson(p.encryptedWorkDetails) ?? {}, compAndAuth: decryptJson(p.encryptedCompAndAuth) ?? {}, encryptedPii: undefined, encryptedWorkDetails: undefined, encryptedCompAndAuth: undefined });
});

apiRouter.put("/profile", requireAuth, async (req: AuthedRequest, res) => {
  const b = req.body;
  const updated = await prisma.candidateProfile.update({
    where: { userId: req.userId! },
    data: { yearsExperience: b.yearsExperience, domains: b.domains, platforms: b.platforms, verifiedAchievements: b.verifiedAchievements, preferredTitles: b.preferredTitles, approvedLocations: b.approvedLocations, linkedinUrl: b.linkedinUrl, portfolioUrl: b.portfolioUrl, encryptedPii: b.pii ? encryptJson(b.pii) : undefined, encryptedWorkDetails: b.workDetails ? encryptJson(b.workDetails) : undefined, encryptedCompAndAuth: b.compAndAuth ? encryptJson(b.compAndAuth) : undefined, pendingExtraction: b.clearPendingExtraction ? Prisma.DbNull : undefined },
  });
  await logAudit(req.userId!, "PROFILE_UPDATED", "CandidateProfile", updated.id);
  res.json({ ok: true });
});

apiRouter.post("/resumes/upload", requireAuth, upload.single("resume"), async (req: AuthedRequest, res) => {
  if (!req.file) return res.status(400).json({ error: "Valid PDF or DOCX required" });
  const { text, extracted } = await parseResumeBuffer(req.file.buffer, req.file.mimetype);
  const storageKey = await saveFile(`uploads/${req.userId}/${Date.now()}-${req.file.originalname}`, req.file.buffer, req.file.mimetype);
  const doc = await prisma.resumeDocument.create({ data: { userId: req.userId!, fileName: req.file.originalname, mimeType: req.file.mimetype, storageKey, isMaster: req.body.isMaster === "true", isVerified: false, extractedText: text, parsedJson: extracted as any } });
  await prisma.candidateProfile.update({ where: { userId: req.userId! }, data: { pendingExtraction: { resumeId: doc.id, ...extracted } as any } });
  res.json({ resume: doc, extracted, requiresConfirmation: true });
});

apiRouter.get("/jobs", requireAuth, async (req: AuthedRequest, res) => {
  const { classification, search, page = "1", pageSize = "30" } = req.query as Record<string, string>;
  const where: any = { userId: req.userId! };
  if (classification) where.classification = classification;
  if (search) where.OR = [{ title: { contains: search, mode: "insensitive" } }, { company: { contains: search, mode: "insensitive" } }];
  const [items, total] = await Promise.all([prisma.jobPosting.findMany({ where, orderBy: [{ matchScore: "desc" }, { discoveredAt: "desc" }], skip: (Math.max(1, Number(page)) - 1) * Number(pageSize), take: Number(pageSize) }), prisma.jobPosting.count({ where })]);
  res.json({ items, total });
});

apiRouter.get("/applications", requireAuth, async (req: AuthedRequest, res) => res.json(await prisma.application.findMany({ where: { userId: req.userId! }, include: { job: true }, orderBy: { updatedAt: "desc" } })));

apiRouter.post("/applications/:id/approve", requireAuth, async (req: AuthedRequest, res) => {
  const app = await prisma.application.findFirst({ where: { id: req.params.id, userId: req.userId! }, include: { job: true } });
  if (!app) return res.status(404).json({ error: "Application not found" });
  const profile = await prisma.candidateProfile.findUnique({ where: { userId: req.userId! } });
  const docs = await generateTailoredApplicationDocs(req.userId!, profile!, app.job);
  res.json(await runApplicationWorkflow({ userId: req.userId!, job: app.job, profile: profile!, mode: "AUTHORIZED_AUTO_APPLY", userApprovedSubmit: true, pdfAbsolutePath: path.resolve(env.STORAGE_DIR, docs.pdfKey), pdfStorageKey: docs.pdfKey, docxStorageKey: docs.docxKey, coverLetter: docs.coverLetter }));
});

apiRouter.post("/automation/run-now", requireAuth, async (req: AuthedRequest, res) => {
  if (env.GITHUB_DISPATCH_TOKEN && env.GITHUB_REPO) {
    const r = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/daily-autopilot.yml/dispatches`, { method: "POST", headers: { Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main" }) });
    if (r.ok) return res.json({ dispatchedToCloud: true });
  }
  res.json(await runDailyPipelineForUser(req.userId!, "MANUAL"));
});

apiRouter.put("/automation/settings", requireAuth, async (req: AuthedRequest, res) => {
  const data = z.object({ mode: z.enum(["MANUAL", "APPROVAL_REQUIRED", "AUTHORIZED_AUTO_APPLY"]), paused: z.boolean(), maxJobAgeDays: z.number().min(1).max(30), minAutoApplyScore: z.number().min(70).max(95), dailyMaxApps: z.number().min(1).max(50), geminiModel: z.string(), emailDigestEnabled: z.boolean() }).parse(req.body);
  const updated = await prisma.automationSettings.update({ where: { userId: req.userId! }, data });
  await logAudit(req.userId!, "AUTOMATION_SETTINGS_UPDATED", "AutomationSettings", updated.id, data);
  res.json(updated);
});

apiRouter.get("/notifications", requireAuth, async (req: AuthedRequest, res) => res.json(await prisma.notification.findMany({ where: { userId: req.userId! }, orderBy: { createdAt: "desc" }, take: 50 })));
apiRouter.get("/audit-logs", requireAuth, async (req: AuthedRequest, res) => res.json(await prisma.auditLog.findMany({ where: { userId: req.userId! }, orderBy: { createdAt: "desc" }, take: 100 })));
apiRouter.get("/privacy/export", requireAuth, async (req: AuthedRequest, res) => res.json(await prisma.user.findUnique({ where: { id: req.userId! }, include: { profile: true, applications: true, jobs: true, auditLogs: true } })));

