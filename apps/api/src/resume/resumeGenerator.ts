import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
import PDFDocument from "pdfkit";
import { CandidateProfile, JobPosting } from "@prisma/client";
import { decryptJson } from "../lib/crypto";
import { saveFile } from "../lib/storage";

export function loadVerifiedCandidateBundle(profile: CandidateProfile) {
  return { pii: decryptJson<Record<string, string>>(profile.encryptedPii) ?? {}, work: decryptJson<any>(profile.encryptedWorkDetails) ?? {}, compAndAuth: decryptJson<Record<string, string>>(profile.encryptedCompAndAuth) ?? {} };
}

export async function generateTailoredApplicationDocs(userId: string, profile: CandidateProfile, job: JobPosting) {
  const bundle = loadVerifiedCandidateBundle(profile);
  const jdLower = job.descriptionText.toLowerCase();
  const orderedPlatforms = [...profile.platforms.filter((p) => jdLower.includes(p.toLowerCase())), ...profile.platforms.filter((p) => !jdLower.includes(p.toLowerCase()))];
  const orderedDomains = [...profile.domains.filter((d) => jdLower.includes(d.toLowerCase())), ...profile.domains.filter((d) => !jdLower.includes(d.toLowerCase()))];
  const achievements = ((profile.verifiedAchievements as any[]) || []).filter((a) => a.verified).map((a) => a.metricSummary as string);
  const headerName = bundle.pii.fullLegalName || "Verified Candidate Profile";
  const contacts = [bundle.pii.email, bundle.pii.phone, bundle.pii.address, profile.linkedinUrl, profile.portfolioUrl].filter(Boolean);
  const summary = `Marketing Automation & CRM Leader with ${profile.yearsExperience} years of verified experience across ${orderedDomains.slice(0, 6).join(", ")}. Platform expertise in ${orderedPlatforms.slice(0, 6).join(", ")}.`;

  const docxBuffer = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph({ text: headerName, heading: HeadingLevel.TITLE }), new Paragraph({ children: [new TextRun({ text: contacts.join(" | "), size: 20 })] }), new Paragraph({ text: "PROFESSIONAL SUMMARY", heading: HeadingLevel.HEADING_2 }), new Paragraph({ text: summary }), new Paragraph({ text: "KEY ACHIEVEMENTS", heading: HeadingLevel.HEADING_2 }), ...achievements.map((a) => new Paragraph({ text: a, bullet: { level: 0 } })), new Paragraph({ text: "PLATFORMS & SKILLS", heading: HeadingLevel.HEADING_2 }), new Paragraph({ text: `Platforms: ${orderedPlatforms.join(", ")}` }), new Paragraph({ text: `Domains: ${orderedDomains.join(", ")}` })] }] }));

  const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: "A4" }); const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c)); doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject);
    doc.fontSize(18).font("Helvetica-Bold").text(headerName);
    if (contacts.length) doc.fontSize(9.5).font("Helvetica").text(contacts.join(" | "));
    doc.moveDown().fontSize(11).font("Helvetica-Bold").text("PROFESSIONAL SUMMARY"); doc.fontSize(10).font("Helvetica").text(summary).moveDown(0.5);
    doc.fontSize(11).font("Helvetica-Bold").text("VERIFIED ACHIEVEMENTS"); achievements.forEach((a) => doc.fontSize(10).font("Helvetica").text(`• ${a}`));
    doc.moveDown(0.5).fontSize(11).font("Helvetica-Bold").text("PLATFORMS & DOMAINS"); doc.fontSize(10).font("Helvetica").text(`Platforms: ${orderedPlatforms.join(", ")}`).text(`Domains: ${orderedDomains.join(", ")}`);
    doc.end();
  });

  const baseKey = `resumes/${userId}/tailored-${job.id}`;
  const pdfKey = await saveFile(`${baseKey}.pdf`, pdfBuffer, "application/pdf");
  const docxKey = await saveFile(`${baseKey}.docx`, docxBuffer, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  const coverLetter = `Dear ${job.company} Hiring Team,\n\nI am applying for ${job.title}. With ${profile.yearsExperience} years across ${orderedDomains.slice(0, 5).join(", ")} and platforms including ${orderedPlatforms.slice(0, 4).join(", ")}, I improved marketing automation revenue performance from approximately 225K baseline during May/June to 500K by October through segmentation, triggers and journey optimization, and received the Way.com India Wayfarer Award and CEO Recognition Award 2025.\n\nSincerely,\n${headerName}`;
  return { pdfKey, docxKey, coverLetter };
}
