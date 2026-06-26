"use client";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { CheckCircle, GitCompare, XCircle } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { RecBadge, ScoreBadge } from "@/components/ScoreBadge";
import { api } from "@/services/api";

// Score dimension descriptions shown below each bar label
const DIMS: Record<string, string> = {
  "Overall Score":   "Weighted composite across all 6 scoring dimensions",
  "Confidence":      "Consistency and verifiability of the candidate's signals",
  "Career":          "Career trajectory, seniority, and role relevance (30%)",
  "Behavior":        "Soft skills, collaboration signals, communication patterns (15%)",
  "Semantic Match":  "Textual similarity between resume and job description (20%)",
  "Skill":           "Direct tech-stack and keyword match with must-haves (10%)",
  "Reward":          "Awards, recognition, open-source, publications (25%)",
  "Logistics":       "Location, availability, and logistical fit factors",
};

function ScoreBar({ label, score, delay = 0 }: { label: string; score: number; delay?: number }) {
  const color = score >= 75 ? "bg-ok" : score >= 50 ? "bg-blue" : "bg-danger";
  const textColor = score >= 75 ? "text-ok" : score >= 50 ? "text-blue" : "text-danger";
  const desc = DIMS[label];
  return (
    <div className="space-y-1">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink leading-tight">{label}</p>
          {desc && <p className="text-xs text-ink-3 mt-0.5 leading-snug">{desc}</p>}
        </div>
        <span className={`text-sm font-bold tabular-nums shrink-0 mt-0.5 ${textColor}`}>{score.toFixed(1)}</span>
      </div>
      <div className="h-1.5 bg-surface-2 rounded-full overflow-hidden">
        <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(score, 100)}%` }}
          transition={{ duration: 0.6, delay, ease: [0.25, 0.1, 0.25, 1] }}
          className={`h-full rounded-full ${color}`} />
      </div>
    </div>
  );
}

export default function CandidateDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["candidate", id], queryFn: () => api.getCandidate(id), enabled: !!id,
  });

  if (isLoading) return <Spinner />;
  if (isError || !data) return <p className="text-danger text-sm">Candidate not found.</p>;

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-ink-3">
        <Link href="/ranking" className="hover:text-ink transition-colors">Rankings</Link>
        <span>/</span>
        <span className="text-ink font-medium">{data.candidate_id}</span>
      </nav>

      {/* Header card */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="card p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="section-label mb-1">Candidate Profile</p>
            <h1 className="text-xl font-bold text-ink">{data.candidate_id}</h1>
            <p className="text-sm text-ink-3 mt-1">
              Rank <strong className="text-ink">#{data.rank}</strong> · {data.evidence_count} evidence items verified
            </p>
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0">
            <ScoreBadge score={data.final_score} />
            <RecBadge rec={data.recommendation} />
          </div>
        </div>
        {data.summary && (
          <p className="text-sm text-ink-2 mt-4 pt-4 border-t border-line leading-relaxed">{data.summary}</p>
        )}
        <div className="mt-4 flex gap-2">
          <Link href={`/compare?a=${data.candidate_id}`}
            className="btn text-xs gap-1.5 py-1.5">
            <GitCompare className="w-3.5 h-3.5" /> Compare with another
          </Link>
        </div>
      </motion.div>

      {/* Score breakdown */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}
        className="card p-6 space-y-5">
        <div>
          <p className="font-semibold text-ink">Score Breakdown</p>
          <p className="text-sm text-ink-3 mt-0.5">
            Each dimension is weighted and combined into the final score.
            Green ≥ 75 · Blue 50–74 · Red &lt; 50.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-5">
          <ScoreBar label="Overall Score"  score={data.final_score}      delay={0.1} />
          <ScoreBar label="Confidence"     score={data.confidence_score} delay={0.15} />
          <ScoreBar label="Career"         score={data.career_score}     delay={0.2} />
          <ScoreBar label="Behavior"       score={data.behavior_score}   delay={0.25} />
          <ScoreBar label="Semantic Match" score={data.semantic_score}   delay={0.3} />
          <ScoreBar label="Skill"          score={data.skill_score}      delay={0.35} />
          <ScoreBar label="Reward"         score={data.reward_score}     delay={0.4} />
          <ScoreBar label="Logistics"      score={data.logistics_score}  delay={0.45} />
        </div>
        {data.penalty_total < 0 && (
          <div className="pt-4 border-t border-line">
            <p className="text-sm text-danger font-medium">
              Penalty deductions: {data.penalty_total} pts
              <span className="text-ink-3 font-normal ml-2">— see consistency flags below</span>
            </p>
          </div>
        )}
      </motion.div>

      {/* Rewards / Penalties */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }} className="card p-5 space-y-3">
          <div>
            <p className="font-semibold text-ok text-sm">Rewards</p>
            <p className="text-xs text-ink-3 mt-0.5">Positive signals that boosted this candidate's score</p>
          </div>
          {data.rewards.length === 0 && <p className="text-sm text-ink-3">No reward signals detected</p>}
          {data.rewards.map((r, i) => (
            <div key={i} className="flex justify-between items-center text-sm">
              <span className="text-ink-2 capitalize">{r.name.replace(/_/g, " ")}</span>
              <span className="font-semibold tabular-nums text-ok">+{r.points}</span>
            </div>
          ))}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }} className="card p-5 space-y-3">
          <div>
            <p className="font-semibold text-danger text-sm">Penalties</p>
            <p className="text-xs text-ink-3 mt-0.5">Negative signals that reduced this candidate's score</p>
          </div>
          {data.penalties.length === 0 && <p className="text-sm text-ink-3">No penalties applied</p>}
          {data.penalties.map((r, i) => (
            <div key={i} className="flex justify-between items-center text-sm">
              <span className="text-ink-2 capitalize">{r.name.replace(/_/g, " ")}</span>
              <span className="font-semibold tabular-nums text-danger">{r.points}</span>
            </div>
          ))}
        </motion.div>
      </div>

      {/* Strengths / Weaknesses */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.24 }} className="card p-5 space-y-2.5">
          <div>
            <p className="font-semibold text-sm text-ink">Strengths</p>
            <p className="text-xs text-ink-3 mt-0.5">Key reasons this candidate ranks well</p>
          </div>
          {data.strengths.map((s, i) => (
            <div key={i} className="flex gap-2.5 text-sm text-ink-2">
              <CheckCircle className="w-4 h-4 text-ok shrink-0 mt-0.5" />
              <span className="leading-relaxed">{s}</span>
            </div>
          ))}
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.27 }} className="card p-5 space-y-2.5">
          <div>
            <p className="font-semibold text-sm text-ink">Gaps &amp; Risks</p>
            <p className="text-xs text-ink-3 mt-0.5">Areas that may require closer scrutiny</p>
          </div>
          {data.weaknesses.map((w, i) => (
            <div key={i} className="flex gap-2.5 text-sm text-ink-2">
              <XCircle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
              <span className="leading-relaxed">{w}</span>
            </div>
          ))}
        </motion.div>
      </div>

      {/* Consistency flags */}
      {data.consistency_flags.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.32 }}
          className="card p-5 space-y-3">
          <div>
            <p className="font-semibold text-warn text-sm">Consistency Flags</p>
            <p className="text-xs text-ink-3 mt-0.5">
              Detected inconsistencies between different parts of the candidate's profile
            </p>
          </div>
          {data.consistency_flags.map((f, i) => (
            <div key={i} className="flex items-start justify-between gap-4 text-sm">
              <div>
                <span className="font-medium text-ink capitalize">{f.check.replace(/_/g, " ")}</span>
                <span className="text-ink-3 mx-2">—</span>
                <span className="text-ink-2">{f.detail}</span>
              </div>
              <span className="text-danger font-semibold tabular-nums shrink-0">−{f.penalty} pts</span>
            </div>
          ))}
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
      Loading candidate…
    </div>
  );
}
