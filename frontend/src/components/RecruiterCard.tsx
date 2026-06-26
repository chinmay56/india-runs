"use client";
import { CheckCircle, AlertTriangle, Shield } from "lucide-react";
import { motion } from "framer-motion";
import { RecBadge, ScoreBadge } from "./ScoreBadge";
import type { CandidateDetail } from "@/types";

export function RecruiterCard({ candidate, compact = false }: { candidate: CandidateDetail; compact?: boolean }) {
  const pct   = Math.round(candidate.confidence_score);
  const bar   = pct >= 70 ? "bg-ok" : pct >= 50 ? "bg-blue" : "bg-danger";
  const label = pct >= 70 ? "Ready to Hire" : pct >= 50 ? "Needs Review" : "Not Ready";
  const labelColor = pct >= 70 ? "text-ok" : pct >= 50 ? "text-blue" : "text-danger";

  return (
    <div className="card p-5 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-label mb-1">Recruiter Decision</p>
          <p className="font-bold text-ink">{candidate.candidate_id}</p>
          <p className="text-xs text-ink-3 mt-0.5">
            Rank #{candidate.rank} · {candidate.evidence_count} verified evidence items
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <ScoreBadge score={candidate.final_score} />
          <RecBadge rec={candidate.recommendation} />
        </div>
      </div>

      {/* Confidence reasoning */}
      {candidate.confidence_reasoning && (
        <div className="flex items-start gap-2.5 bg-surface-2 rounded-lg p-3">
          <Shield className="w-4 h-4 text-ink-3 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-ink-3 uppercase tracking-wide mb-0.5">Why this confidence score</p>
            <p className="text-sm text-ink-2 leading-relaxed">{candidate.confidence_reasoning}</p>
          </div>
        </div>
      )}

      {/* Hiring readiness bar */}
      <div>
        <div className="flex justify-between items-baseline mb-1.5">
          <div>
            <span className="text-sm font-medium text-ink">Hiring Readiness</span>
            <span className="text-xs text-ink-3 ml-2">Based on confidence score ({pct}%)</span>
          </div>
          <span className={`text-xs font-semibold ${labelColor}`}>{label}</span>
        </div>
        <div className="h-2 bg-surface-2 rounded-full overflow-hidden">
          <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }}
            transition={{ duration: 0.65, ease: [0.25, 0.1, 0.25, 1] }}
            className={`h-full rounded-full ${bar}`} />
        </div>
      </div>

      {/* Strengths */}
      {!compact && candidate.strengths.slice(0, 3).length > 0 && (
        <div className="space-y-2">
          <div>
            <p className="text-sm font-semibold text-ink">Key Strengths</p>
            <p className="text-xs text-ink-3 mt-0.5">Top signals that favour this candidate</p>
          </div>
          {candidate.strengths.slice(0, 3).map((s, i) => (
            <div key={i} className="flex gap-2.5 text-sm text-ink-2">
              <CheckCircle className="w-4 h-4 text-ok shrink-0 mt-0.5" />
              <span className="leading-relaxed">{s}</span>
            </div>
          ))}
        </div>
      )}

      {/* Risks */}
      {!compact && candidate.weaknesses
        .slice(0, 2)
        .filter(w => w !== "No significant concerns identified").length > 0 && (
        <div className="space-y-2">
          <div>
            <p className="text-sm font-semibold text-ink">Risks to Consider</p>
            <p className="text-xs text-ink-3 mt-0.5">Areas that may need closer evaluation before hiring</p>
          </div>
          {candidate.weaknesses.slice(0, 2).map((w, i) => (
            <div key={i} className="flex gap-2.5 text-sm text-ink-2">
              <AlertTriangle className="w-4 h-4 text-warn shrink-0 mt-0.5" />
              <span className="leading-relaxed">{w}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
