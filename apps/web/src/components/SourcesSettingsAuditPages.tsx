import React, { useEffect, useState } from "react";
import { apiFetch } from "../api/client";
export function AutomationSettingsPage() {
  const [s, setS] = useState<any>(null); const [msg, setMsg] = useState("");
  useEffect(() => { apiFetch("/dashboard/overview").then((d) => setS(d.settings || { mode: "APPROVAL_REQUIRED", paused: false, maxJobAgeDays: 10, minAutoApplyScore: 80, dailyMaxApps: 15, geminiModel: "gemini-2.5-flash", emailDigestEnabled: true })); }, []);
  if (!s) return null;
  return (
    <div className="max-w-2xl bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 text-sm">
      <label className="block"><span className="text-xs text-slate-400">Automation Mode</span>
        <select value={s.mode} onChange={(e) => setS({ ...s, mode: e.target.value })} className="mt-1 w-full px-3 py-2 rounded bg-slate-950 border border-slate-800">
          <option value="MANUAL">A. Manual (Prepare Only)</option><option value="APPROVAL_REQUIRED">B. Approval Required (Default)</option><option value="AUTHORIZED_AUTO_APPLY">C. Authorized Auto-Apply</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="text-xs text-slate-400">Max Job Age (Days)</span><input type="number" value={s.maxJobAgeDays} onChange={(e) => setS({ ...s, maxJobAgeDays: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 rounded bg-slate-950 border border-slate-800" /></label>
        <label className="block"><span className="text-xs text-slate-400">Min Auto-Apply Score</span><input type="number" value={s.minAutoApplyScore} onChange={(e) => setS({ ...s, minAutoApplyScore: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 rounded bg-slate-950 border border-slate-800" /></label>
      </div>
      <label className="flex items-center gap-2"><input type="checkbox" checked={s.paused} onChange={(e) => setS({ ...s, paused: e.target.checked })} /><span>Pause Daily Automation</span></label>
      <button onClick={async () => { await apiFetch("/automation/settings", { method: "PUT", body: JSON.stringify(s) }); setMsg("Saved."); }} className="px-4 py-2 rounded bg-emerald-500 text-slate-950 font-semibold">Save Settings</button>
      {msg && <span className="ml-3 text-xs text-emerald-400">{msg}</span>}
    </div>
  );
}
export function AuditAndSecurityPage() {
  const [logs, setLogs] = useState<any[]>([]);
  useEffect(() => { apiFetch("/audit-logs").then(setLogs).catch(console.error); }, []);
  return (
    <div className="space-y-3">
      <button onClick={async () => { const d = await apiFetch("/privacy/export"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)])); a.download = "autopilot-export.json"; a.click(); }} className="px-3 py-1.5 rounded bg-slate-800 text-xs">Export My Data (JSON)</button>
      {logs.map((l) => <div key={l.id} className="bg-slate-900 border border-slate-800 rounded p-3 text-xs flex justify-between"><span><strong className="text-emerald-300">{l.action}</strong> · {l.entityType}</span><span className="text-slate-400">{new Date(l.createdAt).toLocaleString()}</span></div>)}
    </div>
  );
}
