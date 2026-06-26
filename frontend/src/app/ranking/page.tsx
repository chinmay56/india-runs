"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { GitCompare, Info, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { RecBadge, ScoreBadge } from "@/components/ScoreBadge";
import { api } from "@/services/api";

const RECS = ["All", "Strongly Recommend", "Recommend", "Consider", "Not Recommended"];

// What each recommendation tier means
const REC_HELP: Record<string, string> = {
  "Strongly Recommend": "Top-tier fit — meets all must-haves with bonus signals",
  "Recommend": "Strong match — meets most requirements",
  "Consider": "Partial match — worth a closer look",
  "Not Recommended": "Significant gaps against the job requirements",
};

const SEL = "border border-line rounded-lg px-3 py-2 text-sm text-ink-2 bg-white focus:outline-none focus:border-blue/40 focus:text-ink transition-colors";

export default function RankingPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [sortBy, setSortBy] = useState<"rank" | "score" | "confidence">("rank");
  const [selA,   setSelA]   = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["top-candidates-all"],
    queryFn: () => api.getTopCandidates(100),
  });

  const rows = (data?.candidates ?? [])
    .filter(c =>
      (filter === "All" || c.recommendation === filter) &&
      c.candidate_id.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) =>
      sortBy === "rank" ? a.rank - b.rank :
      sortBy === "score" ? b.final_score - a.final_score :
      b.confidence_score - a.confidence_score
    );

  function compare(id: string) {
    if (!selA) { setSelA(id); return; }
    if (selA === id) { setSelA(null); return; }
    router.push(`/compare?a=${encodeURIComponent(selA)}&b=${encodeURIComponent(id)}`);
    setSelA(null);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="page-title">Candidate Rankings</h1>
        <p className="page-sub">
          The top 100 candidates scored against your job description. Each row shows
          the AI-computed score, recruiter confidence, and hiring recommendation.
        </p>
      </div>

      {/* How-to hint */}
      <div className="flex items-start gap-2.5 bg-blue/5 border border-blue/15 rounded-xl px-4 py-3">
        <Info className="w-4 h-4 text-blue shrink-0 mt-0.5" />
        <p className="text-sm text-ink-2 leading-relaxed">
          <strong className="text-ink">Tip:</strong> Use the <em>Compare</em> button on any two rows to get a
          side-by-side breakdown. Filter by recommendation tier or sort by score to narrow down quickly.
        </p>
      </div>

      {/* Controls */}
      <div className="card p-3 flex flex-wrap gap-3 items-center">
        {/* Search */}
        <div className="flex flex-col gap-0.5">
          <span className="section-label">Search</span>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-ink-3" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Candidate ID…" className="field pl-9 w-44 py-2 text-sm" />
          </div>
        </div>

        {/* Filter */}
        <div className="flex flex-col gap-0.5">
          <span className="section-label">Filter by recommendation</span>
          <select value={filter} onChange={e => setFilter(e.target.value)} className={SEL}
            title={filter !== "All" ? REC_HELP[filter] : "Show all candidates"}>
            {RECS.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>

        {/* Sort */}
        <div className="flex flex-col gap-0.5">
          <span className="section-label">Sort by</span>
          <select value={sortBy} onChange={e => setSortBy(e.target.value as typeof sortBy)} className={SEL}>
            <option value="rank">Rank (default AI order)</option>
            <option value="score">Final Score (highest first)</option>
            <option value="confidence">Confidence (most certain first)</option>
          </select>
        </div>

        <div className="ml-auto text-sm text-ink-3 self-end pb-2">
          {rows.length > 0 && <span>{rows.length} candidate{rows.length !== 1 ? "s" : ""}</span>}
        </div>
      </div>

      {/* Filter explanation */}
      <AnimatePresence>
        {filter !== "All" && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
            className="flex items-center gap-2 text-sm text-ink-2 bg-surface-2 rounded-lg px-4 py-2.5 border border-line">
            <span className="font-medium text-ink">{filter}:</span> {REC_HELP[filter]}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compare selection banner */}
      <AnimatePresence>
        {selA && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            className="flex items-center gap-3 card px-4 py-3 border-blue/20 bg-blue/5">
            <GitCompare className="w-4 h-4 text-blue shrink-0" />
            <div className="text-sm">
              <span className="font-semibold text-ink">{selA}</span>
              <span className="text-ink-2"> selected as Candidate A — now click <strong>Compare</strong> on another row</span>
            </div>
            <button onClick={() => setSelA(null)} className="ml-auto text-ink-3 hover:text-ink p-1 rounded transition-colors">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {isLoading && <Spinner />}
      {isError && (
        <div className="card p-6 text-center space-y-2">
          <p className="text-danger font-medium">Failed to load rankings</p>
          <p className="text-sm text-ink-3">Run a ranking first from the <Link href="/upload" className="text-blue hover:underline">Upload</Link> page.</p>
        </div>
      )}

      {!isLoading && !isError && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-2">
                {[
                  { label: "Rank",           tip: "AI-determined ranking order" },
                  { label: "Candidate ID",   tip: "Unique identifier for the candidate" },
                  { label: "Score",          tip: "Weighted composite score (0–100)" },
                  { label: "Confidence",     tip: "How certain the AI is about this score" },
                  { label: "Recommendation", tip: "Hiring tier based on score thresholds" },
                  { label: "",               tip: "" },
                ].map(h => (
                  <th key={h.label} title={h.tip}
                    className="px-5 py-3 text-left section-label cursor-default">
                    {h.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-ink-3">
                    No candidates match your current filter.
                  </td>
                </tr>
              )}
              {rows.map((c, i) => (
                <motion.tr key={c.candidate_id}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.015, duration: 0.2 }}
                  className={`trow ${c.candidate_id === selA ? "bg-blue/5" : ""}`}>
                  <td className="px-5 py-3.5">
                    <span className="text-xs font-bold text-ink-3 bg-surface-2 px-2 py-0.5 rounded-md">#{c.rank}</span>
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-ink">
                    <Link href={`/candidates/${c.candidate_id}`} className="hover:text-blue transition-colors">
                      {c.candidate_id}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5"><ScoreBadge score={c.final_score} /></td>
                  <td className="px-5 py-3.5 text-ink-2 tabular-nums">{c.confidence_score.toFixed(1)}%</td>
                  <td className="px-5 py-3.5"><RecBadge rec={c.recommendation} /></td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <Link href={`/candidates/${c.candidate_id}`}
                        className="text-xs text-ink-3 hover:text-ink border border-line hover:border-ink-3/30 px-2 py-1 rounded transition-all">
                        View
                      </Link>
                      <button onClick={() => compare(c.candidate_id)}
                        title="Compare this candidate side-by-side with another"
                        className={`flex items-center gap-1 text-xs px-2 py-1 rounded border transition-all duration-100 ${
                          c.candidate_id === selA
                            ? "border-blue/40 text-blue bg-blue/10 font-semibold"
                            : selA
                            ? "border-blue/30 text-blue bg-blue/5 hover:bg-blue/10"
                            : "border-line text-ink-3 hover:text-ink hover:border-ink-3/30"
                        }`}>
                        <GitCompare className="w-3 h-3" />
                        {c.candidate_id === selA ? "Selected" : "Compare"}
                      </button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex items-center gap-2.5 text-ink-3 text-sm py-6">
      <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
        className="block w-4 h-4 rounded-full border-2 border-ink-3/30 border-t-blue/60" />
      Loading rankings…
    </div>
  );
}
