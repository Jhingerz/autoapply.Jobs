const INCLUDED = ["marketing automation","crm","lifecycle","retention","email marketing","martech","marketing technology","marketing operations","customer engagement","klaviyo","salesforce marketing cloud","sfmc","netcore","moengage","hubspot"];
const EXCLUDED = [
  /\b(intern|internship|trainee|apprentice|fresher|junior|jr\.?|entry[- ]level)\b/i,
  /\b(seo\s+(?:specialist|manager|lead|analyst)|search engine optimization)\b/i,
  /\b(paid media|media buyer|performance marketing|ppc|google ads|meta ads)\b/i,
  /\b(account executive|sdr|bdr|sales representative|business development)\b/i,
];
const CITIES = ["delhi","new delhi","ncr","gurgaon","gurugram","noida","faridabad","ghaziabad","chandigarh","mohali","panchkula","tricity"];

export function evaluateInitialEligibility(job: { title: string; locationRaw: string; isRemote: boolean; descriptionText: string; postedAt: Date | null }, maxAgeDays: number) {
  const reasons: string[] = [];
  const t = job.title.toLowerCase(), l = job.locationRaw.toLowerCase(), combined = `${job.locationRaw}\n${job.descriptionText}`.toLowerCase();
  if (job.postedAt && (Date.now() - job.postedAt.getTime()) / 86400000 > maxAgeDays) reasons.push(`Posting older than ${maxAgeDays} days`);
  if (!INCLUDED.some((k) => t.includes(k))) reasons.push("Title outside Marketing Automation / CRM / Lifecycle domain");
  for (const pat of EXCLUDED) if (pat.test(job.title)) reasons.push(`Excluded role type: ${pat.source}`);
  const inCity = CITIES.some((c) => l.includes(c));
  const indiaRemote = l.includes("india") && (job.isRemote || l.includes("remote"));
  const worldRemote = (job.isRemote || l.includes("remote")) && /\b(worldwide|global|anywhere|international|apac|emea|remote)\b/i.test(l) && !/(us only|usa only|uk only|eu only|canada only|north america only)/i.test(l);
  const restrictedRegion = !inCity && /\b(us only|usa only|u\.s\. only|uk only|eu only|europe only|canada only)\b/i.test(combined);
  if (!inCity && !job.isRemote && !l.includes("remote")) reasons.push(`Requires onsite outside approved regions (${job.locationRaw})`);
  else if (restrictedRegion) reasons.push(`Restricted region outside India/Worldwide remote (${job.locationRaw})`);
  else if (!inCity && !indiaRemote && !worldRemote) reasons.push(`Location "${job.locationRaw}" does not confirm India/Worldwide remote`);
  return { passed: reasons.length === 0, reasons };
}
