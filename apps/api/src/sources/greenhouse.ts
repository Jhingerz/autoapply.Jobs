import { JobSourceAdapter, DiscoveredJob } from "./types";
export const GreenhouseAdapter: JobSourceAdapter = {
  adapterKey: "greenhouse",
  async fetchJobs(config) {
    const tokens = Array.isArray(config.boardTokens) ? (config.boardTokens as string[]) : [];
    const jobs: DiscoveredJob[] = [], errors: string[] = [];
    for (const token of tokens) {
      try {
        const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`);
        if (!res.ok) { errors.push(`${token}: HTTP ${res.status}`); continue; }
        const data = (await res.json()) as any;
        for (const item of data.jobs || []) {
          const loc = item.location?.name || "";
          jobs.push({ sourceKey: "greenhouse", externalId: `${token}:${item.id}`, title: item.title, company: token, locationRaw: loc, isRemote: /remote/i.test(loc), employmentType: "FULL_TIME", postedAt: item.updated_at ? new Date(item.updated_at) : null, descriptionHtmlOrText: item.content || "", descriptionVerified: Boolean(item.content && item.content.length > 80), applyUrl: item.absolute_url, sourceAttributionUrl: item.absolute_url, atsPlatform: "Greenhouse" });
        }
      } catch (e: any) { errors.push(`${token}: ${e.message}`); }
    }
    return { adapterKey: "greenhouse", status: errors.length && !jobs.length ? "DEGRADED" : "CONNECTED", jobs, error: errors.join("; ") || undefined };
  },
};
