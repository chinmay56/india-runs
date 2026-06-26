"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Info, Trophy } from "lucide-react";
import { motion } from "framer-motion";
import { RecBadge, ScoreBadge } from "@/components/ScoreBadge";
import { api } from "@/services/api";

// Score dimension descriptions for the comparison table
const METRIC_DESC: Record<string, string> = {
  "Overall":    "Weighted composite final score (0–100)",
  "Career":     "Career trajectory, seniority, and role relevance (30%)",
  "Reward":     "Awards, recognition, publications, open-source (25%)",
  "Semantic":   "Textual match with the job description (20%)",
  "Behavior":   "Soft skills and communication signals (15%)",
  "Skill":      "Direct tech-stack and must-have keyword match (10%)",
  "Confidence": "How verifiable and consistent the signals are",
  "Evidence":   "Number of distinct evidence items found in the profile",
};

function DiffCell({ a, b, label }: { a: number; b: number; label: string }) {
  const d = a - b;
  // green = winning side, red = losing side, neutral = within 2 pts
  const aStyle = d > 2 ? "text-ok font-semibold" : d < -2 ? "text-danger" : "text-ink-2";
  const bStyle = d < -2 ? "text-ok font-semibold" : d > 2 ? "text-danger" : "text-ink-2";
  return (
    <tr className="trow group">
      <td className={`px-5 py-3 text-right text-sm tabular-nums ${aStyle}`}>{a.toFixed(1)}</td>
      <td className="px-5 py-3 text-center">
        <span className="text-xs font-medium text-ink">{label}</span>
        {METRIC_DESC[label] && (
          <p className="text-[10px] text-ink-3 leading-tight mt-0.5">{METRIC_DESC[label]}</p>
        )}
      </td>
      <td className={`px-5 py-3 text-left text-sm tabular-nums ${bStyle}`}>{b.toFixed(1)}</td>
    </tr>
  );
}

export default function ComparePage() {
  const sp = useSearchParams();
  const [idA, setIdA] = useState(sp.get("a") ?? "");
  const [idB, setIdB] = useState(sp.get("b") ?? "");
  const [go,  setGo]  = useState(!!(sp.get("a") && sp.get("b")));

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["compare", idA, idB],
    queryFn: () => api.compare(idA.trim(), idB.trim()),
    enabled: go && !!idA.trim() && !!idB.trim(),
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="page-title">Compare Candidates</h1>
        <p className="page-sub">
          Enter two candidate IDs to see a side-by-side breakdown of their scores, strengths,
          and the AI's reasoning for which candidate is the stronger hire.
        </p>
      </div>

      {/* How-to */}
      <div className="flex items-start gap-2.5 bg-blue/5 border border-blue/15 rounded-xl px-4 py-3">
        <Info className="w-4 h-4 text-blue shrink-0 mt-0.5" />
        <p className="text-sm text-ink-2 leading-relaxed">
          <strong className="text-ink">How to use:</strong> You can also start a comparison from the{" "}
          <a href="/ranking" className="text-blue hover:underline">Rankings</a> page by clicking{" "}
          <em>Compare</em> on two rows. Candidate IDs look like <code className="bg-surface-2 px-1.5 py-0.5 rounded text-xs">CAND_0000001</code>.
        </p>
      </div>

      {/* Input form */}
      <form onSubmit={e => { e.preventDefault(); setGo(true); }}
        className="card p-5 space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-36 space-y-1.5">
            <label className="section-label">Candidate A</label>
            <p className="text-xs text-ink-3">The first candidate to compare</p>
            <input value={idA} onChange={e => { setIdA(e.target.value); setGo(false); }}
              placeholder="CAND_0000001" className="field" />
          </div>
          <div className="flex flex-col items-center justify-end pb-2.5">
            <ArrowRight className="w-4 h-4 text-ink-3" />
            <span className="text-[10px] text-ink-3 mt-0.5">vs</span>
          </div>
          <div className="flex-1 min-w-36 space-y-1.5">
            <label className="section-label">Candidate B</label>
            <p className="text-xs text-ink-3">The second candidate to compare</p>
            <input value={idB} onChange={e => { setIdB(e.target.value); setGo(false); }}
              placeholder="CAND_0000002" className="field" />
          </div>
          <button type="submit" disabled={!idA.trim() || !idB.trim()} className="btn-accent self-end">
            Compare →
          </button>
        </div>
      </form>

      {isLoading && <Spinner />}
      {isError && (
        <div className="card p-5 space-y-1">
          <p className="text-danger font-medium text-sm">Comparison failed</p>
          <p className="text-sm text-ink-3">{(error as Error).message}</p>
        </div>
      )}

      {data && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          {/* Winner banner */}
          <div className="card p-5 flex items-start gap-3" style={{ borderLeft: "3px solid #16a34a" }}>
            <Trophy className="w-4 h-4 text-ok shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-ink">
                Winner: <span className="text-ok">{data.winner}</span>
              </p>
              <p className="text-sm text-ink-2 mt-1.5 leading-relaxed">{data.explanation}</p>
            </div>
          </div>

          {/* Side-by-side cards */}
          <div className="grid grid-cols-2 gap-4">
            {[data.candidate_a, data.candidate_b].map((c, i) => {
              const isWinner = c.candidate_id === data.winner;
              return (
                <div key={i} className={`card p-5 space-y-3 ${isWinner ? "border-ok/30" : ""}`}>
                  <div className="flex items-center gap-2">
                    {isWinner && <Trophy className="w-3.5 h-3.5 text-ok" />}
                    <div>
                      <p className="section-label">{i === 0 ? "Candidate A" : "Candidate B"}</p>
                      <h2 className="font-bold text-ink mt-0.5">{c.candidate_id}</h2>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <ScoreBadge score={c.final_score} />
                    <RecBadge rec={c.recommendation} />
                  </div>
                  <p className="text-xs text-ink-3">
                    Rank #{c.rank} · Confidence {c.confidence_score.toFixed(1)}%
                  </p>
                  {c.why_ranked && (
                    <p className="text-xs text-ink-3 leading-relaxed border-t border-line pt-2 italic">
                      &ldquo;{c.why_ranked}&rdquo;
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Score comparison table */}
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-line bg-surface-2">
              <p className="font-semibold text-sm text-ink">Score-by-Score Comparison</p>
              <div className="flex items-center gap-4 mt-2 text-xs text-ink-3">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-ok inline-block" /> Higher = winning side
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-danger inline-block" /> Lower = losing side
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-ink-3/30 inline-block" /> Within 2 pts = tie
                </span>
              </div>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="px-5 py-3 text-right text-xs font-semibold text-ink-2">{data.candidate_a.candidate_id}</th>
                  <th className="px-5 py-3 text-center section-label">Metric</th>
                  <th className="px-5 py-3 text-left  text-xs font-semibold text-ink-2">{data.candidate_b.candidate_id}</th>
                </tr>
              </thead>
              <tbody>
                <DiffCell label="Overall"    a={data.candidate_a.final_score}      b={data.candidate_b.final_score} />
                <DiffCell label="Career"     a={data.candidate_a.career_score}     b={data.candidate_b.career_score} />
                <DiffCell label="Reward"     a={data.candidate_a.reward_score}     b={data.candidate_b.reward_score} />
                <DiffCell label="Semantic"   a={data.candidate_a.semantic_score}   b={data.candidate_b.semantic_score} />
                <DiffCell label="Behavior"   a={data.candidate_a.behavior_score}   b={data.candidate_b.behavior_score} />
                <DiffCell label="Skill"      a={data.candidate_a.skill_score}      b={data.candidate_b.skill_score} />
                <DiffCell label="Confidence" a={data.candidate_a.confidence_score} b={data.candidate_b.confidence_score} />
                <DiffCell label="Evidence"   a={data.candidate_a.evidence_count}   b={data.candidate_b.evidence_count} />
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex items-center gap-2.5 text-ink-3 text-sm py-6">
      <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
        className="block w-4 h-4 rounded-full border-2 border-ink-3/30 border-t-blue/60" />
      Comparing candidates…
    </div>
  );
}
