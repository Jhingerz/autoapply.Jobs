import { JobSourceAdapter } from "./types";
export function createRestrictedBoardAdapter(adapterKey: string, probeUrl: string): JobSourceAdapter {
  return {
    adapterKey,
    async fetchJobs() {
      try {
        const res = await fetch(probeUrl, { headers: { "User-Agent": "AutopilotCareerAI/1.0" } });
        return { adapterKey, status: "BLOCKED", jobs: [], error: `Bulk search restricted (HTTP ${res.status}). Use Manual URL Import or Gmail alerts.` };
      } catch (e: any) { return { adapterKey, status: "BLOCKED", jobs: [], error: e.message }; }
    },
  };
}
