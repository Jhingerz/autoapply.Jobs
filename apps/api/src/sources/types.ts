export interface DiscoveredJob {
  sourceKey: string; externalId: string; title: string; company: string; locationRaw: string;
  isRemote: boolean; employmentType: string; postedAt: Date | null; descriptionHtmlOrText: string;
  descriptionVerified: boolean; salaryDisclosed?: string; applyUrl: string; sourceAttributionUrl?: string; atsPlatform?: string;
}
export interface SourceFetchResult { adapterKey: string; status: "CONNECTED" | "DEGRADED" | "BLOCKED"; jobs: DiscoveredJob[]; error?: string; }
export interface JobSourceAdapter { adapterKey: string; fetchJobs(config: Record<string, unknown>, maxAgeDays: number): Promise<SourceFetchResult>; }
