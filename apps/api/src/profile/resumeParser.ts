import pdfParse from "pdf-parse";
import mammoth from "mammoth";
export async function parseResumeBuffer(buffer: Buffer, mimeType: string) {
  let text = "";
  if (mimeType === "application/pdf") text = (await pdfParse(buffer)).text || "";
  else if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") text = (await mammoth.extractRawText({ buffer })).value || "";
  else throw new Error(`Unsupported file type: ${mimeType}`);
  const email = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0];
  const phone = text.match(/(\+?\d[\d\s\-()]{8,16}\d)/)?.[0]?.trim();
  const linkedinUrl = text.match(/https?:\/\/(www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i)?.[0];
  const known = ["Klaviyo","Netcore","Salesforce Marketing Cloud","HubSpot","MoEngage","Mailchimp","Omnisend","ActiveCampaign","SQL","REST API","Webhooks","WhatsApp","SMS","Push","RCS","Deliverability","Attribution","CRM"];
  const extractedSkills = known.filter((kw) => new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text));
  return { text, extracted: { email, phone, linkedinUrl, extractedSkills, rawTextPreview: text.slice(0, 2000), requiresUserConfirmation: true as const } };
}
