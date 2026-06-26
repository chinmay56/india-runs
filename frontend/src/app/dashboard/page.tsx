"use client";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Award, BarChart2, Users, ArrowRight } from "lucide-react";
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
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="page-title">Dashboard</h1>
        <p className="page-sub">Recruiter intelligence overview</p>
      </div>

      {loading && <Spinner />}

      {!analytics && !loading && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="card p-10 text-center space-y-4 max-w-md">
          <BarChart2 className="w-8 h-8 text-slate-300 mx-auto" />
          <div>
            <p className="font-semibold text-slate-800">No ranking data yet</p>
            <p className="text-sm text-slate-500 mt-1">Upload a job description to start scoring candidates.</p>
          </div>
          <Link href="/upload" className="btn-accent inline-flex">Upload a JD to start</Link>
        </motion.div>
      )}

      {analytics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard index={0} label="Candidates"  value={analytics.total_candidates.toLocaleString()} icon={<Users className="w-4 h-4" />} />
          <StatCard index={1} label="Avg Score"   value={analytics.average_score.toFixed(1)}           icon={<BarChart2 className="w-4 h-4" />} />
          <StatCard index={2} label="Top Score"   value={analytics.top_score.toFixed(1)}               icon={<Award className="w-4 h-4" />} />
          <StatCard index={3} label="High Risk"   value={analytics.high_risk_count} sub="Score below 40" icon={<AlertTriangle className="w-4 h-4" />} />
        </div>
      )}

      {analytics && Object.keys(analytics.recommendation_breakdown).length > 0 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="card p-5">
          <p className="section-label mb-3">Recommendation Breakdown</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(analytics.recommendation_breakdown).map(([rec, count]) => (
              <div key={rec} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <RecBadge rec={rec} />
                <span className="text-sm font-semibold text-slate-700 tabular-nums">{(count as number).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {topData && topData.candidates.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.32 }}
          className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div>
              <p className="font-semibold text-slate-900 text-sm">Top 5 Candidates</p>
              <p className="text-xs text-slate-400 mt-0.5">From the latest ranking run</p>
            </div>
            <Link href="/ranking" className="btn text-xs">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60">
                {["Rank", "Candidate", "Score", "Confidence", "Recommendation"].map(h => (
                  <th key={h} className="px-5 py-3 text-left section-label">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {topData.candidates.map((c, i) => (
                <motion.tr key={c.candidate_id}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  transition={{ delay: 0.36 + i * 0.05 }}
                  className="trow"
                >
                  <td className="px-5 py-3.5">
                    <span className="text-xs font-bold text-slate-400 tabular-nums">#{c.rank}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <Link href={`/candidates/${c.candidate_id}`} className="text-blue-600 hover:underline font-medium">
                      {c.candidate_id}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5"><ScoreBadge score={c.final_score} /></td>
                  <td className="px-5 py-3.5 text-slate-500 tabular-nums">{c.confidence_score.toFixed(1)}%</td>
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
    <div className="flex items-center gap-2.5 text-slate-400 text-sm py-6">
      <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.85, ease: "linear" }}
        className="block w-4 h-4 rounded-full border-2 border-slate-200 border-t-blue-500" />
      Loading…
    </div>
  );
}
