import { JobSourceAdapter, DiscoveredJob } from "./types";
export const AshbyAdapter: JobSourceAdapter = {
  adapterKey: "ashby",
  async fetchJobs(config) {
    const tokens = Array.isArray(config.boardTokens) ? (config.boardTokens as string[]) : [];
    const jobs: DiscoveredJob[] = [], errors: string[] = [];
    for (const token of tokens) {
      try {
        const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}?includeCompensation=true`);
        if (!res.ok) { errors.push(`${token}: HTTP ${res.status}`); continue; }
        const data = (await res.json()) as any;
        for (const item of data.jobs || []) {
          const desc = item.descriptionPlain || item.descriptionHtml || "";
          jobs.push({ sourceKey: "ashby", externalId: item.id || item.jobUrl, title: item.title, company: token, locationRaw: item.location || "", isRemote: Boolean(item.isRemote || /remote/i.test(item.location || "")), employmentType: item.employmentType || "FullTime", postedAt: item.publishedAt ? new Date(item.publishedAt) : null, descriptionHtmlOrText: desc, descriptionVerified: desc.length > 80, salaryDisclosed: item.compensation?.compensationTierSummary, applyUrl: item.applyUrl || item.jobUrl, sourceAttributionUrl: item.jobUrl, atsPlatform: "Ashby" });
        }
      } catch (e: any) { errors.push(`${token}: ${e.message}`); }
    }
    return { adapterKey: "ashby", status: errors.length && !jobs.length ? "DEGRADED" : "CONNECTED", jobs, error: errors.join("; ") || undefined };
  },
};
