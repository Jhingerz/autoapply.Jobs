import { JobSourceAdapter } from "./types";
export const RemoteOkAdapter: JobSourceAdapter = {
  adapterKey: "remoteok",
  async fetchJobs() {
    const res = await fetch("https://remoteok.com/api", { headers: { "User-Agent": "AutopilotCareerAI/1.0" } });
    if (!res.ok) return { adapterKey: "remoteok", status: "DEGRADED", jobs: [], error: `HTTP ${res.status}` };
    const jobs = ((await res.json()) as any[]).slice(1).filter((j) => j.position && j.company).map((j) => ({ sourceKey: "remoteok", externalId: String(j.id), title: String(j.position), company: String(j.company), locationRaw: `Remote (${String(j.location || "Worldwide")})`, isRemote: true, employmentType: "FULL_TIME", postedAt: j.date ? new Date(String(j.date)) : null, descriptionHtmlOrText: String(j.description || ""), descriptionVerified: String(j.description || "").length > 80, applyUrl: String(j.apply_url || j.url), sourceAttributionUrl: String(j.url) }));
    return { adapterKey: "remoteok", status: "CONNECTED", jobs };
  },
};
