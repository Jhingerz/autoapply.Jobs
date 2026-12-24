export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:4000/api";
export async function apiFetch(path: string, init: RequestInit = {}) {
  const token = localStorage.getItem("authToken") || "";
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init.headers || {}) } });
  if (res.status === 401) { localStorage.removeItem("authToken"); window.dispatchEvent(new Event("autopilot:unauth")); throw new Error("Login required"); }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
  return res.json();
}
