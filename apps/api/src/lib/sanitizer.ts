import sanitizeHtml from "sanitize-html";
const INJECTION_PATTERNS = [/ignore (all )?(previous|above|prior) instructions/gi,/system prompt/gi,/you are now/gi,/override (security|permissions|mode)/gi,/auto[- ]?submit/gi,/score\s*[:=]\s*100/gi];
export function sanitizeJobDescription(rawHtmlOrText: string) {
  const cleanText = sanitizeHtml(rawHtmlOrText, { allowedTags: [], allowedAttributes: {} }).replace(/\u200B|\u200C|\u200D|\uFEFF/g, "").replace(/\s+/g, " ").trim().slice(0, 24000);
  return { cleanText, injectionSignals: INJECTION_PATTERNS.filter((p) => p.test(cleanText)).map((p) => p.source) };
}
export function normalizeJobUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.trim());
    ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","gh_src","lever-source","ref","source","fbclid","gclid"].forEach((p) => u.searchParams.delete(p));
    u.hash = ""; return u.toString().replace(/\/$/, "");
  } catch { return rawUrl.trim(); }
}
export function computeJobFingerprint(company: string, title: string): string {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return `${norm(company)}::${norm(title)}`;
}
