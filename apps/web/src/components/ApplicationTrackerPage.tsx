import React, { useEffect, useState } from "react";
import { apiFetch } from "../api/client";
const LABELS: Record<string, { label: string; badge: string }> = {
  AWAITING_YOUR_APPROVAL: { label: "Awaiting Your Approval", badge: "bg-sky-500/20 text-sky-300" },
  BLOCKED_MISSING_INFO: { label: "Blocked: Missing Profile Info", badge: "bg-amber-500/20 text-amber-300" },
  BLOCKED_SECURITY_GATE: { label: "Blocked: Security / CAPTCHA", badge: "bg-rose-500/20 text-rose-300" },
  MANUAL_MODE_PREPARED: { label: "Prepared (Manual Mode)", badge: "bg-indigo-500/20 text-indigo-300" },
  NOT_PREPARED_YET: { label: "Queued / Not Prepared Yet", badge: "bg-slate-700 text-slate-300" },
  POTENTIAL_MATCH_REVIEW: { label: "Potential Match (70–79)", badge: "bg-purple-500/20 text-purple-300" },
};
export function ApplicationTrackerPage({ onNavigate }: { onNavigate: (p: string) => void }) {
  const [data, setData] = useState<any>(null); const [tab, setTab] = useState<"LEFT" | "APPLIED">("LEFT"); const [reason, setReason] = useState("ALL"); const [search, setSearch] = useState(""); const [busy, setBusy] = useState<string | null>(null);
  const load = async () => setData(await apiFetch("/tracker/summary"));
  useEffect(() => { load().catch(console.error); }, []);
  if (!data) return <div className="text-sm text-slate-400">Loading tracker...</div>;
  const { counts, appliedList, remainingList, automationMode } = data;
  const q = search.toLowerCase();
  const leftFiltered = remainingList.filter((i: any) => (reason === "ALL" || i.leftReasonCategory === reason) && (!q || i.title.toLowerCase().includes(q) || i.company.toLowerCase().includes(q) || i.leftReasonDetail.toLowerCase().includes(q)));
  const appliedFiltered = appliedList.filter((i: any) => !q || i.title.toLowerCase().includes(q) || i.company.toLowerCase().includes(q));
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4"><div className="text-xs text-slate-400">Eligible Matches</div><div className="text-3xl font-bold mt-1">{counts.totalEligibleMatches}</div><div className="text-xs text-slate-500 mt-1">Mode: {automationMode}</div></div>
        <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-xl p-4"><div className="text-xs text-emerald-300">Applied (Submitted)</div><div className="text-3xl font-bold text-emerald-400 mt-1">{counts.totalApplied}</div></div>
        <div className="bg-amber-950/25 border border-amber-500/30 rounded-xl p-4"><div className="text-xs text-amber-300">Left (Not Applied)</div><div className="text-3xl font-bold text-amber-400 mt-1">{counts.totalLeft}</div></div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs space-y-1">
          <div>Awaiting Approval: <strong className="text-sky-300">{counts.breakdownByReason.awaitingApproval}</strong></div>
          <div>Missing Info: <strong className="text-amber-300">{counts.breakdownByReason.blockedMissingInfo}</strong></div>
          <div>Security Gate: <strong className="text-rose-300">{counts.breakdownByReason.blockedSecurityGate}</strong></div>
          <div>Queued/Potential: <strong>{counts.breakdownByReason.queuedNotPrepared + counts.breakdownByReason.potentialReview}</strong></div>
        </div>
      </div>
      <div className="flex flex-wrap justify-between gap-3">
        <div className="flex gap-2">
          <button onClick={() => setTab("LEFT")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "LEFT" ? "bg-amber-500 text-slate-950" : "bg-slate-900 border border-slate-800"}`}>Which Ones Are Left & Why ({counts.totalLeft})</button>
          <button onClick={() => setTab("APPLIED")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "APPLIED" ? "bg-emerald-500 text-slate-950" : "bg-slate-900 border border-slate-800"}`}>Applied ({counts.totalApplied})</button>
        </div>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter by company, role, reason..." className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-sm w-64" />
      </div>
      {tab === "LEFT" && <div className="flex flex-wrap gap-2"><button onClick={() => setReason("ALL")} className={`px-3 py-1 rounded-full text-xs ${reason === "ALL" ? "bg-slate-100 text-slate-950 font-semibold" : "bg-slate-900 border border-slate-800 text-slate-400"}`}>All ({counts.totalLeft})</button>{Object.entries(LABELS).map(([k, v]) => <button key={k} onClick={() => setReason(k)} className={`px-3 py-1 rounded-full text-xs border ${reason === k ? "border-emerald-400 bg-emerald-500/15 text-emerald-300" : "border-slate-800 bg-slate-900 text-slate-400"}`}>{v.label}</button>)}</div>}
      <div className="space-y-3">
        {tab === "LEFT" && leftFiltered.map((item: any) => {
          const meta = LABELS[item.leftReasonCategory] || LABELS.NOT_PREPARED_YET;
          return (
            <div key={item.jobId} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap justify-between gap-3">
                <div><div className="flex items-center gap-2 flex-wrap"><h3 className="font-semibold">{item.title}</h3><span className="text-xs px-2 py-0.5 rounded bg-slate-800">{item.atsPlatform}</span><span className="text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">{item.matchScore ?? 0}/100</span><span className={`text-xs px-2 py-0.5 rounded ${meta.badge}`}>{meta.label}</span></div><p className="text-xs text-slate-400 mt-1">{item.company} · {item.locationRaw}</p></div>
                <div className="flex gap-2 items-center">
                  {item.recommendedAction === "APPROVE_AND_SUBMIT" && item.applicationId && <button disabled={busy === item.jobId} onClick={async () => { setBusy(item.jobId); await apiFetch(`/applications/${item.applicationId}/approve`, { method: "POST" }); await load(); setBusy(null); }} className="px-3 py-1.5 rounded bg-emerald-500 text-slate-950 font-semibold text-xs">Approve & Submit</button>}
                  {item.recommendedAction === "PREPARE_NOW" && <button disabled={busy === item.jobId} onClick={async () => { setBusy(item.jobId); await apiFetch(`/tracker/jobs/${item.jobId}/prepare-now`, { method: "POST" }); await load(); setBusy(null); }} className="px-3 py-1.5 rounded bg-sky-500 text-slate-950 font-semibold text-xs">Prepare Now</button>}
                  {item.recommendedAction === "FILL_MISSING_INFO" && <button onClick={() => onNavigate("/profile")} className="px-3 py-1.5 rounded bg-amber-500 text-slate-950 font-semibold text-xs">Fill Missing Info</button>}
                  <a href={item.applyUrl} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded bg-slate-800 text-xs">Open ATS</a>
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded p-2.5 text-xs text-slate-300"><strong>Why left:</strong> {item.leftReasonDetail}</div>
            </div>
          );
        })}
        {tab === "APPLIED" && appliedFiltered.map((a: any) => (
          <div key={a.applicationId} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex justify-between">
            <div><h3 className="font-semibold">{a.title} — {a.company}</h3><p className="text-xs text-slate-400 mt-1">{a.atsPlatform} · {a.status} {a.externalAppId ? `· ID: ${a.externalAppId}` : ""}</p></div>
            <a href={a.applyUrl} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded bg-slate-800 text-xs self-start">Job Link</a>
          </div>
        ))}
      </div>
    </div>
  );
}
