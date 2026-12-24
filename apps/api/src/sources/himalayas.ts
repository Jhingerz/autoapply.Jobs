import { JobSourceAdapter, DiscoveredJob } from "./types";
export const HimalayasAdapter: JobSourceAdapter = {
  adapterKey: "himalayas",
  async fetchJobs() {
    const jobs: DiscoveredJob[] = [];
    for (const q of ["marketing automation", "crm", "lifecycle", "retention", "email marketing"]) {
      const res = await fetch(`https://himalayas.app/jobs/api/search?q=${encodeURIComponent(q)}&limit=20`);
      if (!res.ok) return { adapterKey: "himalayas", status: "DEGRADED", jobs, error: `HTTP ${res.status}` };
      const data = (await res.json()) as any;
      for (const j of data.jobs || []) {
        jobs.push({ sourceKey: "himalayas", externalId: j.guid, title: j.title, company: j.companyName, locationRaw: `Remote (${j.locationRestrictions?.length ? j.locationRestrictions.join(", ") : "Worldwide"})`, isRemote: true, employmentType: j.employmentType || "Full-Time", postedAt: j.pubDate ? new Date(j.pubDate * 1000) : null, descriptionHtmlOrText: j.description || "", descriptionVerified: Boolean(j.description && j.description.length > 80), salaryDisclosed: j.minSalary && j.maxSalary ? `${j.currency || ""} ${j.minSalary}-${j.maxSalary}`.trim() : undefined, applyUrl: j.applicationLink, sourceAttributionUrl: j.guid });
      }
    }
    return { adapterKey: "himalayas", status: "CONNECTED", jobs };
  },
};
