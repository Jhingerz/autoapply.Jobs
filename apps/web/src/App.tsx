import React, { useEffect, useState } from "react";
import { apiFetch, API_BASE } from "./api/client";
import { ApplicationTrackerPage } from "./components/ApplicationTrackerPage";
import { CandidateProfilePage } from "./components/ProfileAndResumePage";
import { AutomationSettingsPage, AuditAndSecurityPage } from "./components/SourcesSettingsAuditPages";

const ROUTES = [
  { path: "/", label: "Overview" }, { path: "/tracker", label: "Applied vs Left Tracker" },
  { path: "/jobs", label: "Discover Jobs" }, { path: "/matches", label: "AI Job Matches" },
  { path: "/resumes", label: "Resume Studio" }, { path: "/crm", label: "Application CRM" },
  { path: "/recruiters", label: "Recruiter Tracker" }, { path: "/interviews", label: "Interview Tracker" },
  { path: "/notifications", label: "Notifications" }, { path: "/profile", label: "Candidate Profile" },
  { path: "/sources", label: "Connected Sources" }, { path: "/settings", label: "Automation Settings" },
  { path: "/security", label: "Security & Audit Logs" },
];

export default function App() {
  const [authed, setAuthed] = useState(Boolean(localStorage.getItem("authToken")));
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [loginErr, setLoginErr] = useState("");
  const [path, setPath] = useState(window.location.pathname || "/");
  const [overview, setOverview] = useState<any>(null); const [jobs, setJobs] = useState<any[]>([]); const [apps, setApps] = useState<any[]>([]); const [notifs, setNotifs] = useState<any[]>([]); const [running, setRunning] = useState(false);

  const navigate = (p: string) => { window.history.pushState({}, "", p); setPath(p); };
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || "/"), onUnauth = () => setAuthed(false);
    window.addEventListener("popstate", onPop); window.addEventListener("autopilot:unauth", onUnauth);
    return () => { window.removeEventListener("popstate", onPop); window.removeEventListener("autopilot:unauth", onUnauth); };
  }, []);

  const loadAll = async () => {
    const [ov, jb, ap, nf] = await Promise.all([apiFetch("/dashboard/overview"), apiFetch("/jobs?page=1&pageSize=30"), apiFetch("/applications"), apiFetch("/notifications")]);
    setOverview(ov); setJobs(jb.items || []); setApps(ap || []); setNotifs(nf || []);
  };
  useEffect(() => { if (authed) loadAll().catch(console.error); }, [authed]);

  if (!authed) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <form onSubmit={async (e) => {
          e.preventDefault(); setLoginErr("");
          const r = await fetch(`${API_BASE}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
          const d = await r.json();
          if (!r.ok) return setLoginErr(d.error || "Login failed");
          localStorage.setItem("authToken", d.token); setAuthed(true);
        }} className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h1 className="text-xl font-bold text-emerald-400">Autopilot Career AI</h1>
          <p className="text-xs text-slate-400">Sign in to open your job tracker & automation controls.</p>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Owner Email" required className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-800 text-sm" />
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Owner Password" required className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-800 text-sm" />
          {loginErr && <p className="text-xs text-rose-400">{loginErr}</p>}
          <button type="submit" className="w-full py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm">Sign In</button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      <aside className="w-64 border-r border-slate-800 bg-slate-900/70 p-4 flex flex-col">
        <div className="mb-6 px-2"><h1 className="text-lg font-bold text-emerald-400">Autopilot Career AI</h1><p className="text-xs text-slate-400">Daily 07:00 AM IST</p></div>
        <nav className="space-y-1 flex-1 overflow-y-auto">
          {ROUTES.map((r) => <button key={r.path} onClick={() => navigate(r.path)} className={`w-full text-left px-3 py-2 rounded-lg text-sm ${path === r.path ? "bg-emerald-500/15 text-emerald-300 font-medium border border-emerald-500/30" : "text-slate-300 hover:bg-slate-800"}`}>{r.label}</button>)}
        </nav>
        <button onClick={() => { localStorage.removeItem("authToken"); setAuthed(false); }} className="mt-4 text-xs text-slate-400 hover:text-slate-200 text-left px-3">Sign Out</button>
      </aside>
      <main className="flex-1 p-6 overflow-y-auto">
        <header className="flex justify-between items-center mb-6 pb-4 border-b border-slate-800">
          <h2 className="text-2xl font-semibold">{ROUTES.find((r) => r.path === path)?.label || "Overview"}</h2>
          <button disabled={running} onClick={async () => { setRunning(true); await apiFetch("/automation/run-now", { method: "POST" }); await loadAll(); setRunning(false); }} className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm">{running ? "Running..." : "Run Now"}</button>
        </header>
        {path === "/" && overview && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {[["New Today", overview.kpis.newToday],["Strong Matches", overview.kpis.strongMatches],["Submitted", overview.kpis.submitted],["Confirmations", overview.kpis.confirmations],["Awaiting Input", overview.kpis.awaitingInput],["Interviews", overview.kpis.interviews],["Rejections", overview.kpis.rejections],["Response Rate", `${overview.kpis.responseRate}%`],["Success Rate", `${overview.kpis.successRate}%`]].map(([l, v]) => (
                <div key={String(l)} className="bg-slate-900 border border-slate-800 rounded-xl p-4"><div className="text-xs text-slate-400">{l}</div><div className="text-2xl font-bold mt-1">{v}</div></div>
              ))}
            </div>
            <button onClick={() => navigate("/tracker")} className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm">Open Applied vs Left Tracker →</button>
          </div>
        )}
        {path === "/tracker" && <ApplicationTrackerPage onNavigate={navigate} />}
        {(path === "/jobs" || path === "/matches") && (
          <div className="space-y-3">
            {jobs.filter((j) => path === "/jobs" || (j.matchScore ?? 0) >= 70).map((j) => (
              <div key={j.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex justify-between gap-4">
                <div><div className="flex items-center gap-2"><h4 className="font-semibold">{j.title}</h4><span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">{j.matchScore ?? 0}/100 · {j.classification}</span></div><p className="text-xs text-slate-400 mt-1">{j.company} · {j.locationRaw}</p><p className="text-xs text-slate-300 whitespace-pre-line mt-2">{j.matchExplanation}</p></div>
                <a href={j.applyUrl} target="_blank" rel="noreferrer" className="self-start text-xs px-3 py-1.5 rounded bg-slate-800">Official Link</a>
              </div>
            ))}
          </div>
        )}
        {(path === "/crm" || path === "/resumes" || path === "/recruiters" || path === "/interviews") && (
          <div className="space-y-3">
            {apps.map((a) => (
              <div key={a.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                <div className="flex justify-between"><h4 className="font-semibold">{a.job?.title} — {a.job?.company}</h4><span className="text-xs px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">{a.status}</span></div>
                <p className="text-xs text-slate-400 mt-1">ATS: {a.atsPlatform} {a.tailoredResumeKey ? `· Resume: ${a.tailoredResumeKey}` : ""}</p>
                {a.coverLetterText && path === "/resumes" && <pre className="text-xs bg-slate-950 p-3 rounded mt-2 whitespace-pre-wrap">{a.coverLetterText}</pre>}
              </div>
            ))}
          </div>
        )}
        {path === "/notifications" && <div className="space-y-2">{notifs.map((n) => <div key={n.id} className="bg-slate-900 border border-slate-800 rounded p-3 text-sm"><strong>{n.title}</strong><p className="text-xs text-slate-400 mt-1">{n.message}</p></div>)}</div>}
        {path === "/profile" && <CandidateProfilePage />}
        {path === "/sources" && overview && (
          <div className="grid md:grid-cols-3 gap-3">{overview.sources.map((s: any) => <div key={s.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-sm"><div className="flex justify-between"><strong>{s.displayName}</strong><span className="text-xs">{s.status}</span></div><p className="text-xs text-slate-400 mt-1">Collected: {s.postingsCollected} · Rejected: {s.jobsRejected}</p>{s.lastError && <p className="text-xs text-rose-400 mt-1">{s.lastError}</p>}</div>)}</div>
        )}
        {path === "/settings" && <AutomationSettingsPage />}
        {path === "/security" && <AuditAndSecurityPage />}
      </main>
    </div>
  );
}