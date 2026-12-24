import { JobSourceAdapter, DiscoveredJob } from "./types";
export const LeverAdapter: JobSourceAdapter = {
  adapterKey: "lever",
  async fetchJobs(config) {
    const tokens = Array.isArray(config.boardTokens) ? (config.boardTokens as string[]) : [];
    const jobs: DiscoveredJob[] = [], errors: string[] = [];
    for (const token of tokens) {
      try {
        const res = await fetch(`https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`);
        if (!res.ok) { errors.push(`${token}: HTTP ${res.status}`); continue; }
        for (const item of (await res.json()) as any[]) {
          const fullText = [item.descriptionPlain || item.description || "", ...(item.lists || []).map((l: any) => `${l.text}\n${l.content}`)].join("\n\n");
          const loc = item.categories?.location || "";
          jobs.push({ sourceKey: "lever", externalId: `${token}:${item.id}`, title: item.text, company: token, locationRaw: loc, isRemote: item.workplaceType === "remote" || /remote/i.test(loc), employmentType: item.categories?.commitment || "FULL_TIME", postedAt: item.createdAt ? new Date(item.createdAt) : null, descriptionHtmlOrText: fullText, descriptionVerified: fullText.length > 80, applyUrl: item.applyUrl || item.hostedUrl, sourceAttributionUrl: item.hostedUrl, atsPlatform: "Lever" });
        }
      } catch (e: any) { errors.push(`${token}: ${e.message}`); }
    }
    return { adapterKey: "lever", status: errors.length && !jobs.length ? "DEGRADED" : "CONNECTED", jobs, error: errors.join("; ") || undefined };
  },
};
