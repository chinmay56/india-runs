"use client";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Award, BarChart2, Users } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { RecBadge, ScoreBadge } from "@/components/ScoreBadge";
import { StatCard } from "@/components/StatCard";
import { api } from "@/services/api";

export default function DashboardPage() {
  const { data: analytics, isLoading: la } = useQuery({ queryKey: ["analytics"], queryFn: api.getAnalytics, retry: false });
  const { data: topData,   isLoading: lt } = useQuery({ queryKey: ["top-candidates"], queryFn: () => api.getTopCandidates(5), retry: false });
  const loading = la || lt;

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="page-title">Dashboard</h1>
        <p className="page-sub">Recruiter intelligence overview</p>
      </div>

      {loading && <Spinner />}

      {!analytics && !loading && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="card p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-blue/10 flex items-center justify-center mx-auto">
            <BarChart2 className="w-6 h-6 text-blue" />
          </div>
          <div>
            <p className="font-semibold text-ink">No ranking data yet</p>
            <p className="text-sm text-ink-2 mt-1">Upload a job description to start scoring candidates.</p>
          </div>
          <Link href="/upload" className="btn-accent inline-flex">Upload a JD to start ranking</Link>
        </motion.div>
      )}

      {analytics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard index={0} label="Candidates"  value={analytics.total_candidates.toLocaleString()} icon={<Users className="w-5 h-5" />} />
          <StatCard index={1} label="Avg Score"   value={analytics.average_score.toFixed(1)}           icon={<BarChart2 className="w-5 h-5" />} />
          <StatCard index={2} label="Top Score"   value={analytics.top_score.toFixed(1)}               icon={<Award className="w-5 h-5" />} />
          <StatCard index={3} label="High Risk"   value={analytics.high_risk_count} sub="Score < 40"   icon={<AlertTriangle className="w-5 h-5" />} />
        </div>
      )}

      {analytics && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="card p-5">
          <p className="section-label mb-4">Recommendation Breakdown</p>
          <div className="flex flex-wrap gap-3">
            {Object.entries(analytics.recommendation_breakdown).map(([rec, count]) => (
              <div key={rec} className="flex items-center gap-2.5 bg-surface-2 border border-line rounded-xl px-4 py-2.5">
                <RecBadge rec={rec} />
                <span className="text-sm font-bold text-ink tabular-nums">{count}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {topData && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.38 }}
          className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-line">
            <div>
              <p className="font-semibold text-ink text-sm">Top 5 Candidates</p>
              <p className="text-[11px] text-ink-3 mt-0.5">Highest scoring candidates from latest ranking</p>
            </div>
            <Link href="/ranking" className="text-xs text-blue hover:underline font-medium">View all →</Link>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-2">
                {["Rank", "Candidate", "Score", "Confidence", "Recommendation"].map(h => (
                  <th key={h} className="px-5 py-3 text-left section-label">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {topData.candidates.map((c, i) => (
                <motion.tr key={c.candidate_id}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  transition={{ delay: 0.42 + i * 0.05 }}
                  className="trow"
                >
                  <td className="px-5 py-3.5">
                    <span className="text-xs font-bold text-ink-3 bg-surface-2 px-2 py-1 rounded-md">#{c.rank}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <Link href={`/candidates/${c.candidate_id}`} className="text-blue hover:underline font-medium">{c.candidate_id}</Link>
                  </td>
                  <td className="px-5 py-3.5"><ScoreBadge score={c.final_score} /></td>
                  <td className="px-5 py-3.5 text-ink-2 tabular-nums text-sm">{c.confidence_score.toFixed(1)}%</td>
                  <td className="px-5 py-3.5"><RecBadge rec={c.recommendation} /></td>
                </motion.tr>
              ))}
            </tbody>
          </table>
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
