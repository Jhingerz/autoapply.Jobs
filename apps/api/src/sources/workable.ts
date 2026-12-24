import { JobSourceAdapter, DiscoveredJob } from "./types";
export const WorkableAdapter: JobSourceAdapter = {
  adapterKey: "workable",
  async fetchJobs(config) {
    const tokens = Array.isArray(config.boardTokens) ? (config.boardTokens as string[]) : [];
    const jobs: DiscoveredJob[] = [], errors: string[] = [];
    for (const token of tokens) {
      try {
        const res = await fetch(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(token)}?details=true`);
        if (!res.ok) { errors.push(`${token}: HTTP ${res.status}`); continue; }
        const data = (await res.json()) as any;
        for (const item of data.jobs || []) {
          const desc = `${item.description || ""}\n${item.requirements || ""}`.trim(), loc = item.location?.location_str || item.location?.country || "";
          jobs.push({ sourceKey: "workable", externalId: `${token}:${item.shortcode}`, title: item.title, company: data.name || token, locationRaw: loc, isRemote: Boolean(item.telecommuting || /remote/i.test(loc)), employmentType: item.employment_type || "FULL_TIME", postedAt: item.published_on ? new Date(item.published_on) : null, descriptionHtmlOrText: desc, descriptionVerified: desc.length > 80, applyUrl: item.application_url || item.url, sourceAttributionUrl: item.url, atsPlatform: "Workable" });
        }
      } catch (e: any) { errors.push(`${token}: ${e.message}`); }
    }
    return { adapterKey: "workable", status: errors.length && !jobs.length ? "DEGRADED" : "CONNECTED", jobs, error: errors.join("; ") || undefined };
  },
};
