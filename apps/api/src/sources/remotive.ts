import { JobSourceAdapter } from "./types";
export const RemotiveAdapter: JobSourceAdapter = {
  adapterKey: "remotive",
  async fetchJobs() {
    const res = await fetch("https://remotive.com/api/remote-jobs?category=marketing&limit=50");
    if (!res.ok) return { adapterKey: "remotive", status: "DEGRADED", jobs: [], error: `HTTP ${res.status}` };
    const data = (await res.json()) as any;
    const jobs = (data.jobs || []).map((j: any) => ({ sourceKey: "remotive", externalId: String(j.id), title: j.title, company: j.company_name, locationRaw: `Remote (${j.candidate_required_location || "Worldwide"})`, isRemote: true, employmentType: j.job_type || "full_time", postedAt: j.publication_date ? new Date(j.publication_date) : null, descriptionHtmlOrText: j.description || "", descriptionVerified: Boolean(j.description && j.description.length > 80), salaryDisclosed: j.salary || undefined, applyUrl: j.url, sourceAttributionUrl: j.url }));
    return { adapterKey: "remotive", status: "CONNECTED", jobs };
  },
};
