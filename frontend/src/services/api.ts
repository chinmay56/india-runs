import type { Analytics, CandidateDetail, CandidateSummary, CompareResponse, JDParsed, TopCandidateResponse } from "@/types";

const BASE = "/api";

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Request failed");
  }
  return res.json();
}

export const api = {
  health: () =>
    req<{ status: string; candidates_loaded: number; rankings_available: number }>("/health"),

  loadData: (path: string) =>
    req<{ loaded: number; path: string; status: string }>("/load-data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path }),
    }),

  uploadJD: (text: string) =>
    req<JDParsed>("/upload-jd", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    }),

  rank: (jd: JDParsed, top_n = 100) =>
    req<{ job_id: string; status: string }>("/rank", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jd, top_n }),
    }),

  getRankStatus: (job_id: string) =>
    req<{ job_id: string; status: string; total: number; error?: string }>(`/rank/status/${job_id}`),

  getCandidate: (id: string) =>
    req<CandidateDetail>(`/candidate/${id}`),

  getTopCandidates: (limit = 100) =>
    req<{ candidates: CandidateSummary[] }>(`/top-candidates?limit=${limit}`),

  getAnalytics: () =>
    req<Analytics>("/analytics"),

  compare: (a: string, b: string) =>
    req<CompareResponse>(`/compare?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`),

  getTopCandidate: () =>
    req<TopCandidateResponse>("/top-candidate"),
};
