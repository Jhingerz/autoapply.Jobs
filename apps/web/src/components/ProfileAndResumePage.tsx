import React, { useEffect, useState } from "react";
import { apiFetch, API_BASE } from "../api/client";
export function CandidateProfilePage() {
  const [profile, setProfile] = useState<any>(null); const [saving, setSaving] = useState(false); const [msg, setMsg] = useState("");
  const load = async () => setProfile(await apiFetch("/profile"));
  useEffect(() => { load().catch(console.error); }, []);
  if (!profile) return <div className="text-sm text-slate-400">Loading profile...</div>;
  const setPii = (k: string, v: string) => setProfile({ ...profile, pii: { ...profile.pii, [k]: v } });
  const setComp = (k: string, v: string) => setProfile({ ...profile, compAndAuth: { ...profile.compAndAuth, [k]: v } });
  return (
    <div className="space-y-6 max-w-4xl">
      {profile.pendingExtraction && (
        <div className="bg-amber-950/30 border border-amber-500/40 rounded-xl p-4 space-y-3">
          <h3 className="font-semibold text-amber-300">Confirm Extracted Resume Details</h3>
          <pre className="text-xs bg-slate-950 p-3 rounded overflow-x-auto">{JSON.stringify(profile.pendingExtraction, null, 2)}</pre>
          <div className="flex gap-2">
            <button onClick={async () => { const e = profile.pendingExtraction; await apiFetch("/profile", { method: "PUT", body: JSON.stringify({ ...profile, pii: { ...profile.pii, email: profile.pii?.email || e.email, phone: profile.pii?.phone || e.phone }, linkedinUrl: profile.linkedinUrl || e.linkedinUrl, clearPendingExtraction: true }) }); await load(); }} className="px-3 py-1.5 rounded bg-emerald-500 text-slate-950 font-semibold text-xs">Confirm & Verify</button>
            <button onClick={async () => { await apiFetch("/profile", { method: "PUT", body: JSON.stringify({ ...profile, clearPendingExtraction: true }) }); await load(); }} className="px-3 py-1.5 rounded bg-slate-800 text-xs">Discard</button>
          </div>
        </div>
      )}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <h3 className="font-semibold mb-2">Upload Resume (PDF / DOCX)</h3>
        <input type="file" accept=".pdf,.docx" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const fd = new FormData(); fd.append("resume", f); fd.append("isMaster", "true"); const r = await fetch(`${API_BASE}/resumes/upload`, { method: "POST", headers: { Authorization: `Bearer ${localStorage.getItem("authToken") || ""}` }, body: fd }); if (r.ok) { setMsg("Parsed. Confirm above."); await load(); } }} className="text-sm" />
        {msg && <p className="text-xs text-emerald-400 mt-2">{msg}</p>}
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
        <h3 className="font-semibold">Encrypted Candidate Master Profile</h3>
        <div className="grid md:grid-cols-2 gap-3 text-sm">
          {[["Full Legal Name", profile.pii?.fullLegalName || "", (v: string) => setPii("fullLegalName", v)],["Email", profile.pii?.email || "", (v: string) => setPii("email", v)],["Phone", profile.pii?.phone || "", (v: string) => setPii("phone", v)],["Address", profile.pii?.address || "", (v: string) => setPii("address", v)],["LinkedIn", profile.linkedinUrl || "", (v: string) => setProfile({ ...profile, linkedinUrl: v })],["Portfolio", profile.portfolioUrl || "", (v: string) => setProfile({ ...profile, portfolioUrl: v })],["Expected Salary", profile.compAndAuth?.salaryExpectations || "", (v: string) => setComp("salaryExpectations", v)],["Current Comp", profile.compAndAuth?.currentCompensation || "", (v: string) => setComp("currentCompensation", v)],["Notice Period", profile.compAndAuth?.noticePeriod || "", (v: string) => setComp("noticePeriod", v)],["Work Authorization", profile.compAndAuth?.workAuthorization || "", (v: string) => setComp("workAuthorization", v)]].map(([label, val, fn]: any) => (
            <label key={label} className="block"><span className="text-xs text-slate-400">{label}</span><input value={val} onChange={(e) => fn(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-slate-950 border border-slate-800 text-sm" /></label>
          ))}
        </div>
        <button disabled={saving} onClick={async () => { setSaving(true); await apiFetch("/profile", { method: "PUT", body: JSON.stringify(profile) }); setSaving(false); setMsg("Saved."); }} className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm">{saving ? "Saving..." : "Save Verified Profile"}</button>
      </div>
    </div>
  );
}
