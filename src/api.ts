export type Section = { title: string; cover: string; summary: string; details: string[] };
export type Handoff = {
  headline: string;
  sections: Section[];
  contacts: { name: string; covers: string }[];
  do_not_touch: string[];
  emergency: string;
};
export type Standin = {
  slug: string;
  name: string;
  role: string;
  away_from: string;
  away_to: string;
  handoff: Handoff;
  is_demo: boolean;
};
export type Status = "answered" | "partial" | "unknown";
export type Question = {
  id: number;
  asker: string;
  question: string;
  answer: string;
  status: Status;
  topic: string;
  owner_reply: string | null;
  created_at: string;
  resolved_at: string | null;
};
export type Gap = { id: number; question: string; verdict: "covered" | "thin" | "missing"; why: string; patched: boolean };
export type Fact = { id: number; question: string; answer: string; source: string; created_at: string };
export type Briefing = {
  opener: string;
  themes: { title: string; count: number; what_people_needed: string; next_step: string }[];
  open_loops: string[];
  handoff_fixes: string[];
};

export async function api<T>(path: string, opts: { method?: string; body?: unknown; key?: string } = {}): Promise<T> {
  const res = await fetch(`/api/${path}`, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    headers: {
      ...(opts.body ? { "content-type": "application/json" } : {}),
      ...(opts.key ? { "x-admin-key": opts.key } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({ error: "Unexpected response from the server." }));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmtDay(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}${y !== new Date().getUTCFullYear() ? `, ${y}` : ""}`;
}
export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
export function awayState(from: string, to: string) {
  const today = new Date().toISOString().slice(0, 10);
  const daysTo = (iso: string) => Math.round((Date.parse(iso) - Date.parse(today)) / 86400000);
  if (today < from) return { label: `Leaves in ${daysTo(from)} day${daysTo(from) === 1 ? "" : "s"}`, phase: "before" as const };
  if (today <= to) return { label: `Back in ${daysTo(to) + 1} day${daysTo(to) === 0 ? "" : "s"}`, phase: "away" as const };
  return { label: "Back at work", phase: "back" as const };
}

export const deskKeyStore = {
  get: (slug: string) => localStorage.getItem(`standin:key:${slug}`) ?? "",
  set: (slug: string, key: string) => localStorage.setItem(`standin:key:${slug}`, key),
  drop: (slug: string) => localStorage.removeItem(`standin:key:${slug}`),
};
