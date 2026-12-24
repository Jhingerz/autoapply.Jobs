import { chromium } from "playwright";
import { ApplicationStatus, AutomationMode, CandidateProfile, JobPosting } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { loadVerifiedCandidateBundle } from "../resume/resumeGenerator";
import { saveFile } from "../lib/storage";
import { logAudit } from "../lib/audit";

export function detectAtsPlatform(url: string): string {
  const u = url.toLowerCase();
  if (u.includes("greenhouse.io")) return "Greenhouse";
  if (u.includes("lever.co")) return "Lever";
  if (u.includes("ashbyhq.com")) return "Ashby";
  if (u.includes("workday.com") || u.includes("myworkdayjobs.com")) return "Workday";
  if (u.includes("workable.com")) return "Workable";
  if (u.includes("smartrecruiters.com")) return "SmartRecruiters";
  return "Company ATS";
}

export async function runApplicationWorkflow(params: {
  userId: string; job: JobPosting; profile: CandidateProfile; mode: AutomationMode;
  pdfAbsolutePath: string; pdfStorageKey: string; docxStorageKey: string; coverLetter: string; userApprovedSubmit?: boolean;
}) {
  const { userId, job, profile, mode, pdfAbsolutePath, pdfStorageKey, docxStorageKey, coverLetter } = params;
  const employerNormalized = job.company.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const existing = await prisma.application.findFirst({ where: { userId, OR: [{ jobId: job.id }, { employerNormalized, jobFingerprint: job.fingerprintHash }], status: { in: ["SUBMITTED_SUCCESSFULLY", "CONFIRMATION_RECEIVED", "INTERVIEW_SCHEDULED", "OFFER_RECEIVED"] } } });
  if (existing) return existing;

  const bundle = loadVerifiedCandidateBundle(profile);
  const atsPlatform = job.atsPlatform || detectAtsPlatform(job.applyUrl);
  const missingFields: string[] = [];
  if (!bundle.pii.fullLegalName) missingFields.push("Full legal name");
  if (!bundle.pii.email) missingFields.push("Email");
  if (!bundle.pii.phone) missingFields.push("Phone number");

  let gateReason: string | null = null, inspectedQuestions: any[] = [], confirmationEvidence: string | undefined, externalAppId: string | undefined, screenshotKey: string | undefined;
  let finalStatus: ApplicationStatus = mode === "MANUAL" ? "APPLICATION_PREPARED" : "AWAITING_APPROVAL";

  let browser: any = null;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto(job.applyUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    const html = (await page.content()).toLowerCase(), bodyText = (await page.locator("body").innerText()).toLowerCase();

    if (/application fee|pay to apply|credit card required/.test(bodyText)) { gateReason = "Non-free route detected"; finalStatus = "BLOCKED_BY_AUTH"; }
    else if (/recaptcha|hcaptcha|cf-turnstile|g-recaptcha/.test(html)) { gateReason = "CAPTCHA verification detected"; finalStatus = "BLOCKED_BY_AUTH"; }
    else if (/one-time password|enter otp|verify your email|phone verification/.test(html)) { gateReason = "OTP / identity verification gate detected"; finalStatus = "BLOCKED_BY_AUTH"; }
    else if ((await page.locator('input[type="password"]').count()) > 0) { gateReason = "Employer login / password gate required"; finalStatus = "BLOCKED_BY_AUTH"; }

    if (!gateReason) {
      inspectedQuestions = await page.evaluate(() => Array.from(document.querySelectorAll("input, select, textarea")).filter((el) => !["hidden", "submit"].includes((el as HTMLInputElement).type)).map((el) => {
        const id = el.getAttribute("id"), labelEl = id ? document.querySelector(`label[for="${id}"]`) : el.closest("label");
        return { label: labelEl?.textContent?.trim() || el.getAttribute("aria-label") || el.getAttribute("name") || "Unlabeled field", required: el.hasAttribute("required") || el.getAttribute("aria-required") === "true", answered: false };
      }));
      const [firstName, ...rest] = (bundle.pii.fullLegalName || "").split(" "), lastName = rest.join(" ");
      for (const q of inspectedQuestions) {
        const l = q.label.toLowerCase();
        if (l.includes("first name") && firstName) q.answered = true;
        else if (l.includes("last name") && lastName) q.answered = true;
        else if ((l.includes("full name") || l === "name") && bundle.pii.fullLegalName) q.answered = true;
        else if (l.includes("email") && bundle.pii.email) q.answered = true;
        else if (l.includes("phone") && bundle.pii.phone) q.answered = true;
        else if (l.includes("linkedin") && profile.linkedinUrl) q.answered = true;
        else if (l.includes("resume") || l.includes("cv") || l.includes("cover")) q.answered = true;
        else if (l.includes("salary") || l.includes("compensation")) { if (bundle.compAndAuth.salaryExpectations) q.answered = true; else if (q.required) missingFields.push(q.label); }
        else if (l.includes("notice")) { if (bundle.compAndAuth.noticePeriod) q.answered = true; else if (q.required) missingFields.push(q.label); }
        else if (l.includes("authorization") || l.includes("visa") || l.includes("sponsorship")) { if (bundle.compAndAuth.workAuthorization) q.answered = true; else if (q.required) missingFields.push(q.label); }
        else if (q.required) missingFields.push(q.label);
      }

      if (missingFields.length > 0) finalStatus = "BLOCKED_BY_MISSING_INFO";
      else {
        const tryFill = async (sel: string, val?: string | null) => { if (!val) return; const loc = page.locator(sel).first(); if ((await loc.count()) > 0 && (await loc.isVisible())) await loc.fill(val); };
        await tryFill('input[name*="first_name" i], input[id*="first_name" i]', firstName);
        await tryFill('input[name*="last_name" i], input[id*="last_name" i]', lastName);
        await tryFill('input[name="name" i]', bundle.pii.fullLegalName);
        await tryFill('input[type="email"], input[name*="email" i]', bundle.pii.email);
        await tryFill('input[type="tel"], input[name*="phone" i]', bundle.pii.phone);
        await tryFill('input[name*="linkedin" i]', profile.linkedinUrl);
        const fileIn = page.locator('input[type="file"]').first();
        if ((await fileIn.count()) > 0 && pdfAbsolutePath) await fileIn.setInputFiles(pdfAbsolutePath);

        if ((mode === "AUTHORIZED_AUTO_APPLY" || params.userApprovedSubmit) && !missingFields.length) {
          const btn = page.locator('button[type="submit"], input[type="submit"]').filter({ hasText: /submit|apply/i }).first();
          if ((await btn.count()) > 0) {
            await Promise.all([page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => null), btn.click()]);
            const after = await page.locator("body").innerText();
            screenshotKey = await saveFile(`receipts/${userId}/app-${job.id}.png`, await page.screenshot({ fullPage: true }), "image/png");
            if (/thank you for applying|application received|application submitted|we have received your application/i.test(after)) {
              finalStatus = "SUBMITTED_SUCCESSFULLY"; confirmationEvidence = after.slice(0, 1000);
              externalAppId = after.match(/application\s*(?:id|number|#)[:\s]*([A-Z0-9-]{5,30})/i)?.[1];
            } else { finalStatus = "BLOCKED_BY_AUTH"; gateReason = "Submit clicked but confirmation text not detected."; }
          }
        }
      }
    }
  } catch (err: any) {
    if (missingFields.length > 0) finalStatus = "BLOCKED_BY_MISSING_INFO";
    else { finalStatus = "AWAITING_APPROVAL"; gateReason = `ATS browser deferred to cloud runner/manual check: ${err.message.slice(0, 140)}`; }
  } finally {
    if (browser) await browser.close();
  }

  const app = await prisma.application.create({
    data: { userId, jobId: job.id, employerNormalized, jobFingerprint: job.fingerprintHash, atsPlatform, status: finalStatus, tailoredResumeKey: pdfStorageKey, tailoredResumeDocx: docxStorageKey, coverLetterText: coverLetter, preparedAnswers: { inspectedQuestions } as any, missingFields: Array.from(new Set(missingFields)), gateReason, externalAppId, confirmationEvidence, screenshotKey, submittedAt: finalStatus === "SUBMITTED_SUCCESSFULLY" ? new Date() : null },
  });
  await logAudit(userId, `APPLICATION_${finalStatus}`, "Application", app.id, { jobId: job.id, atsPlatform, missingFields, gateReason });
  return app;
}
