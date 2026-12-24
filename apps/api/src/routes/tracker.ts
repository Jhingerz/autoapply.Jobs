import express from "express";
import path from "path";
import { prisma } from "../lib/prisma";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { generateTailoredApplicationDocs } from "../resume/resumeGenerator";
import { runApplicationWorkflow } from "../automation/atsEngine";
import { env } from "../config/env";

export const trackerRouter = express.Router();
const APPLIED = new Set(["SUBMITTED_SUCCESSFULLY","CONFIRMATION_RECEIVED","RECRUITER_RESPONSE","INTERVIEW_SCHEDULED","OFFER_RECEIVED","REJECTED"]);

trackerRouter.get("/tracker/summary", requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const [settings, jobs, apps] = await Promise.all([
    prisma.automationSettings.findUnique({ where: { userId } }),
    prisma.jobPosting.findMany({ where: { userId, classification: { in: ["EXCEPTIONAL", "STRONG", "POTENTIAL"] } }, orderBy: [{ matchScore: "desc" }, { discoveredAt: "desc" }] }),
    prisma.application.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } }),
  ]);
  const appByJob = new Map(apps.map((a) => [a.jobId, a]));
  const appliedList: any[] = [], remainingList: any[] = [];

  for (const job of jobs) {
    const app = appByJob.get(job.id);
    if (app && APPLIED.has(app.status)) {
      appliedList.push({ applicationId: app.id, jobId: job.id, title: job.title, company: job.company, atsPlatform: app.atsPlatform, matchScore: job.matchScore, status: app.status, submittedAt: app.submittedAt, externalAppId: app.externalAppId, confirmationEvidence: app.confirmationEvidence, applyUrl: job.applyUrl });
      continue;
    }
    if (app?.status === "WITHDRAWN") continue;
    let leftReasonCategory = "NOT_PREPARED_YET", leftReasonDetail = "Strong match queued for preparation.", recommendedAction = "PREPARE_NOW";
    if (!app) {
      if (job.classification === "POTENTIAL") { leftReasonCategory = "POTENTIAL_MATCH_REVIEW"; leftReasonDetail = `Score ${job.matchScore}/100 (Potential). Held for review.`; }
    } else if (app.status === "BLOCKED_BY_MISSING_INFO") { leftReasonCategory = "BLOCKED_MISSING_INFO"; leftReasonDetail = `Missing verified profile fields: ${app.missingFields.join(", ")}`; recommendedAction = "FILL_MISSING_INFO"; }
    else if (app.status === "BLOCKED_BY_AUTH") { leftReasonCategory = "BLOCKED_SECURITY_GATE"; leftReasonDetail = app.gateReason || "CAPTCHA, OTP, or login wall detected."; recommendedAction = "COMPLETE_MANUALLY"; }
    else if (app.status === "AWAITING_APPROVAL") { leftReasonCategory = "AWAITING_YOUR_APPROVAL"; leftReasonDetail = "Prepared & ready; waiting for your click (Approval Required mode)."; recommendedAction = "APPROVE_AND_SUBMIT"; }
    else { leftReasonCategory = "MANUAL_MODE_PREPARED"; leftReasonDetail = app.gateReason || "Prepared in Manual mode."; recommendedAction = "COMPLETE_MANUALLY"; }
    remainingList.push({ jobId: job.id, applicationId: app?.id ?? null, title: job.title, company: job.company, locationRaw: job.locationRaw, sourceKey: job.sourceKey, atsPlatform: app?.atsPlatform || job.atsPlatform || "External ATS", matchScore: job.matchScore, classification: job.classification, applyUrl: job.applyUrl, leftReasonCategory, leftReasonDetail, missingFields: app?.missingFields ?? [], gateReason: app?.gateReason ?? null, recommendedAction });
  }

  res.json({
    automationMode: settings?.mode ?? "APPROVAL_REQUIRED",
    counts: {
      totalEligibleMatches: appliedList.length + remainingList.length, totalApplied: appliedList.length, totalLeft: remainingList.length,
      breakdownByReason: {
        awaitingApproval: remainingList.filter((r) => r.leftReasonCategory === "AWAITING_YOUR_APPROVAL").length,
        blockedMissingInfo: remainingList.filter((r) => r.leftReasonCategory === "BLOCKED_MISSING_INFO").length,
        blockedSecurityGate: remainingList.filter((r) => r.leftReasonCategory === "BLOCKED_SECURITY_GATE").length,
        manualPrepared: remainingList.filter((r) => r.leftReasonCategory === "MANUAL_MODE_PREPARED").length,
        queuedNotPrepared: remainingList.filter((r) => r.leftReasonCategory === "NOT_PREPARED_YET").length,
        potentialReview: remainingList.filter((r) => r.leftReasonCategory === "POTENTIAL_MATCH_REVIEW").length,
      },
    },
    appliedList, remainingList,
  });
});

trackerRouter.post("/tracker/jobs/:jobId/prepare-now", requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const [job, profile, settings] = await Promise.all([prisma.jobPosting.findFirst({ where: { id: req.params.jobId, userId } }), prisma.candidateProfile.findUnique({ where: { userId } }), prisma.automationSettings.findUnique({ where: { userId } })]);
  if (!job || !profile || !settings) return res.status(404).json({ error: "Not found" });
  const docs = await generateTailoredApplicationDocs(userId, profile, job);
  res.json(await runApplicationWorkflow({ userId, job, profile, mode: settings.mode, pdfAbsolutePath: path.resolve(env.STORAGE_DIR, docs.pdfKey), pdfStorageKey: docs.pdfKey, docxStorageKey: docs.docxKey, coverLetter: docs.coverLetter }));
});
