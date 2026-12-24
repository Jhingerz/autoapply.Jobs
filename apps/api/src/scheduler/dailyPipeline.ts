import path from "path";
import { prisma } from "../lib/prisma";
import { getSourceAdapter } from "../sources/registry";
import { computeJobFingerprint, normalizeJobUrl, sanitizeJobDescription } from "../lib/sanitizer";
import { sha256 } from "../lib/crypto";
import { evaluateJobMatch } from "../matching/matchingEngine";
import { generateTailoredApplicationDocs } from "../resume/resumeGenerator";
import { runApplicationWorkflow } from "../automation/atsEngine";
import { sendDigestEmail } from "../notifications/gmailService";
import { env } from "../config/env";

export async function runDailyPipelineForUser(userId: string, triggerType: "CLOUD_CRON" | "MANUAL" | "API_CRON") {
  const settings = await prisma.automationSettings.findUnique({ where: { userId } });
  const profile = await prisma.candidateProfile.findUnique({ where: { userId } });
  if (!settings || !profile) throw new Error("User settings or profile missing");
  if (settings.paused && triggerType !== "MANUAL") return prisma.dailyRunLog.create({ data: { userId, triggerType, status: "PAUSED", finishedAt: new Date() } });
  const runLog = await prisma.dailyRunLog.create({ data: { userId, triggerType, status: "RUNNING" } });
  let discoveredCount = 0, verifiedCount = 0, duplicatesCount = 0, strongMatchCount = 0, preparedCount = 0, submittedCount = 0, blockedCount = 0, geminiCalls = 0;

  try {
    for (const src of await prisma.jobSource.findMany({ where: { userId, enabled: true } })) {
      const adapter = getSourceAdapter(src.adapterKey); if (!adapter) continue;
      const res = await adapter.fetchJobs((src.configJson as Record<string, unknown>) || {}, settings.maxJobAgeDays);
      let collected = 0, rejected = 0;
      for (const rawJob of res.jobs) {
        discoveredCount++; collected++;
        const normalizedUrl = normalizeJobUrl(rawJob.applyUrl), urlHash = sha256(normalizedUrl), fingerprintHash = sha256(computeJobFingerprint(rawJob.company, rawJob.title));
        if (await prisma.jobPosting.findFirst({ where: { userId, OR: [{ urlHash }, { fingerprintHash }] } })) { duplicatesCount++; continue; }
        const { cleanText } = sanitizeJobDescription(rawJob.descriptionHtmlOrText);
        if (rawJob.descriptionVerified) verifiedCount++;
        const match = await evaluateJobMatch(profile, { ...rawJob, descriptionText: cleanText }, settings.maxJobAgeDays, settings.geminiModel);
        if (match.usedGemini) geminiCalls++;
        if (match.classification === "REJECTED") rejected++;
        if (match.classification === "STRONG" || match.classification === "EXCEPTIONAL") strongMatchCount++;
        const savedJob = await prisma.jobPosting.create({ data: { userId, sourceKey: src.adapterKey, externalId: rawJob.externalId, normalizedUrl, urlHash, fingerprintHash, title: rawJob.title, company: rawJob.company, locationRaw: rawJob.locationRaw, isRemote: rawJob.isRemote, employmentType: rawJob.employmentType, postedAt: rawJob.postedAt, descriptionVerified: rawJob.descriptionVerified, descriptionText: cleanText, salaryDisclosed: rawJob.salaryDisclosed, atsPlatform: rawJob.atsPlatform, applyUrl: rawJob.applyUrl, sourceAttributionUrl: rawJob.sourceAttributionUrl, matchScore: match.totalScore, classification: match.classification, eligibilityPassed: match.eligibilityPassed, eligibilityReasons: match.eligibilityReasons, scoreBreakdown: match.breakdown as any, matchExplanation: match.explanation, status: match.classification === "REJECTED" ? "REJECTED" : "STRONG_MATCH" } });

        if ((match.classification === "STRONG" || match.classification === "EXCEPTIONAL") && match.totalScore >= settings.minAutoApplyScore && preparedCount < settings.dailyMaxApps) {
          const docs = await generateTailoredApplicationDocs(userId, profile, savedJob);
          const app = await runApplicationWorkflow({ userId, job: savedJob, profile, mode: settings.mode, pdfAbsolutePath: path.resolve(env.STORAGE_DIR, docs.pdfKey), pdfStorageKey: docs.pdfKey, docxStorageKey: docs.docxKey, coverLetter: docs.coverLetter });
          preparedCount++;
          if (app.status === "SUBMITTED_SUCCESSFULLY") submittedCount++;
          if (app.status === "BLOCKED_BY_AUTH" || app.status === "BLOCKED_BY_MISSING_INFO") blockedCount++;
        }
      }
      await prisma.jobSource.update({ where: { id: src.id }, data: { status: res.status, lastSuccessAt: res.status === "CONNECTED" ? new Date() : src.lastSuccessAt, lastError: res.error || null, postingsCollected: { increment: collected }, jobsRejected: { increment: rejected } } });
    }
    const msg = `Discovered: ${discoveredCount}, Verified: ${verifiedCount}, Duplicates: ${duplicatesCount}, Strong: ${strongMatchCount}, Prepared: ${preparedCount}, Submitted: ${submittedCount}, Blocked: ${blockedCount}.`;
    await prisma.notification.create({ data: { userId, type: "DIGEST", title: "Daily Autopilot Report", message: msg } });
    if (settings.emailDigestEnabled) await sendDigestEmail(userId, `Autopilot Report — ${strongMatchCount} Matches, ${submittedCount} Submitted`, `<p>${msg}</p>`).catch(() => null);
    return prisma.dailyRunLog.update({ where: { id: runLog.id }, data: { status: "COMPLETED", finishedAt: new Date(), discoveredCount, verifiedCount, duplicatesCount, strongMatchCount, preparedCount, submittedCount, blockedCount, geminiCalls } });
  } catch (err: any) { return prisma.dailyRunLog.update({ where: { id: runLog.id }, data: { status: "FAILED", finishedAt: new Date(), errorMessage: err.message } }); }
}
