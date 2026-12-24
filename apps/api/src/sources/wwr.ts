import { XMLParser } from "fast-xml-parser";
import { JobSourceAdapter } from "./types";
export const WeWorkRemotelyAdapter: JobSourceAdapter = {
  adapterKey: "wwr",
  async fetchJobs() {
    const res = await fetch("https://weworkremotely.com/categories/remote-marketing-jobs.rss");
    if (!res.ok) return { adapterKey: "wwr", status: "DEGRADED", jobs: [], error: `HTTP ${res.status}` };
    const items = new XMLParser().parse(await res.text())?.rss?.channel?.item;
    const list = Array.isArray(items) ? items : items ? [items] : [];
    const jobs = list.map((it: any) => { const [c, ...r] = String(it.title || "").split(":"); return { sourceKey: "wwr", externalId: it.guid || it.link, title: r.length ? r.join(":").trim() : String(it.title), company: r.length ? c.trim() : "Unknown", locationRaw: `Remote (${it.region || "Worldwide"})`, isRemote: true, employmentType: it.type || "FULL_TIME", postedAt: it.pubDate ? new Date(it.pubDate) : null, descriptionHtmlOrText: it.description || "", descriptionVerified: (it.description || "").length > 80, applyUrl: it.link, sourceAttributionUrl: it.link }; });
    return { adapterKey: "wwr", status: "CONNECTED", jobs };
  },
};
