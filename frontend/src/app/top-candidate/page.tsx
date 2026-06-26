"use client";
import { useQuery } from "@tanstack/react-query";
import { Trophy, TrendingUp } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { RecBadge, ScoreBadge } from "@/components/ScoreBadge";
import { RecruiterCard } from "@/components/RecruiterCard";
import { api } from "@/services/api";

// Human-readable descriptions for each score dimension
const SCORE_DIMS: Record<string, { weight: string; desc: string }> = {
  "Overall":    { weight: "final",  desc: "Weighted composite of all dimensions below" },
  "Confidence": { weight: "",       desc: "How consistent and verifiable the candidate's signals are" },
  "Career":     { weight: "30%",    desc: "Trajectory, seniority, progression, and role relevance" },
  "Reward":     { weight: "25%",    desc: "Awards, recognition, publications, open-source contributions" },
  "Semantic":   { weight: "20%",    desc: "How closely the resume text matches the job description" },
  "Behavior":   { weight: "15%",    desc: "Communication patterns, collaboration signals, soft skills" },
  "Skill":      { weight: "10%",    desc: "Direct keyword and tech-stack match with must-have skills" },
};

function ScoreBar({ label, score, delay = 0 }: { label: string; score: number; delay?: number }) {
  const dim = SCORE_DIMS[label] ?? { weight: "", desc: "" };
  const color = score >= 75 ? "bg-ok" : score >= 50 ? "bg-blue" : "bg-danger";
  const textColor = score >= 75 ? "text-ok" : score >= 50 ? "text-blue" : "text-danger";
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <span className="text-sm font-medium text-ink">{label}</span>
          {dim.weight && <span className="text-xs text-ink-3 ml-1.5">({dim.weight})</span>}
          {dim.desc && <p className="text-xs text-ink-3 mt-0.5 leading-snug">{dim.desc}</p>}
        </div>
        <span className={`text-sm font-bold tabular-nums shrink-0 ${textColor}`}>{score.toFixed(1)}</span>
      </div>
      <div className="h-1.5 bg-surface-2 rounded-full overflow-hidden">
        <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(score, 100)}%` }}
          transition={{ duration: 0.65, delay, ease: [0.25, 0.1, 0.25, 1] }}
          className={`h-full rounded-full ${color}`} />
      </div>
    </div>
  );
}

export default function TopCandidatePage() {
  const { data, isLoading, isError } = useQuery({ queryKey: ["top-candidate"], queryFn: api.getTopCandidate });

  if (isLoading) return <Spinner />;
  if (isError || !data) return <p className="text-danger text-sm">Failed to load. Run a ranking first.</p>;

  const { candidate: c, vs_rank2 } = data;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-yellow/15 border border-yellow/30 flex items-center justify-center shrink-0">
          <Trophy className="w-5 h-5 text-yellow-600" />
        </div>
        <div>
          <h1 className="page-title">Top Candidate</h1>
          <p className="page-sub">Full profile and score breakdown of the #1 ranked candidate from the latest ranking run.</p>
        </div>
      </div>

      {/* Hero card */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="card p-6" style={{ borderLeft: "3px solid #2563eb" }}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="section-label mb-1">Rank #1 Candidate</p>
            <h2 className="text-xl font-bold text-ink">{c.candidate_id}</h2>
            <p className="text-sm text-ink-3 mt-1">
              {c.evidence_count} evidence items verified · Confidence {c.confidence_score.toFixed(1)}%
            </p>
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0">
            <ScoreBadge score={c.final_score} />
            <RecBadge rec={c.recommendation} />
          </div>
        </div>
        {c.why_ranked && (
          <div className="mt-4 pt-4 border-t border-line flex gap-2.5">
            <TrendingUp className="w-4 h-4 text-blue shrink-0 mt-0.5" />
            <div>
              <p className="section-label mb-1">Why ranked #1</p>
              <p className="text-sm text-ink-2 leading-relaxed">{c.why_ranked}</p>
            </div>
          </div>
        )}
      </motion.div>

      {/* Score breakdown */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        className="card p-6 space-y-5">
        <div>
          <p className="font-semibold text-ink">Score Breakdown</p>
          <p className="text-sm text-ink-3 mt-0.5">
            Each dimension contributes a weighted percentage to the final score.
            Green ≥ 75 · Blue 50–74 · Red &lt; 50.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-5">
          <ScoreBar label="Overall"    score={c.final_score}      delay={0.1} />
          <ScoreBar label="Confidence" score={c.confidence_score} delay={0.15} />
          <ScoreBar label="Career"     score={c.career_score}     delay={0.2} />
          <ScoreBar label="Reward"     score={c.reward_score}     delay={0.25} />
          <ScoreBar label="Semantic"   score={c.semantic_score}   delay={0.3} />
          <ScoreBar label="Behavior"   score={c.behavior_score}   delay={0.35} />
          <ScoreBar label="Skill"      score={c.skill_score}      delay={0.4} />
        </div>
        {c.penalty_total < 0 && (
          <div className="pt-4 border-t border-line">
            <p className="text-sm text-danger font-medium">
              Penalty deductions: {c.penalty_total} pts
              <span className="text-ink-3 font-normal ml-2">— inconsistency flags or disqualifying signals</span>
            </p>
          </div>
        )}
      </motion.div>

      {/* Recruiter summary */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
        <RecruiterCard candidate={c} />
      </motion.div>

      {/* vs #2 */}
      {vs_rank2 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }}
          className="card p-5 space-y-4">
          <div>
            <p className="font-semibold text-ink">Why #1 Beats #2</p>
            <p className="text-sm text-ink-3 mt-0.5">
              Head-to-head AI explanation of the margin between the top two candidates.
            </p>
          </div>
          <p className="text-sm text-ink-2 leading-relaxed">{vs_rank2.explanation}</p>
          <div className="grid grid-cols-2 gap-3">
            {[vs_rank2.candidate_a, vs_rank2.candidate_b].map((cd, i) => (
              <div key={i} className={`card-inner p-4 ${i === 0 ? "border border-ok/25" : ""}`}>
                <p className="section-label mb-1">{i === 0 ? "Rank #1 (Winner)" : "Rank #2"}</p>
                <p className="font-semibold text-ink text-sm">{cd.candidate_id}</p>
                <p className="text-xs text-ink-3 mt-1.5">Score {cd.final_score.toFixed(1)} · {cd.evidence_count} evidence items</p>
              </div>
            ))}
          </div>
          <Link href={`/compare?a=${vs_rank2.candidate_a.candidate_id}&b=${vs_rank2.candidate_b.candidate_id}`}
            className="inline-flex items-center gap-1.5 text-sm text-blue hover:underline font-medium">
            Open full side-by-side comparison →
          </Link>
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
      Loading…
    </div>
  );
}
