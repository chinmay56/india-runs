"use client";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, CartesianGrid,
} from "recharts";
import { AlertTriangle, Award, BarChart2, Users } from "lucide-react";
import { motion } from "framer-motion";
import { StatCard } from "@/components/StatCard";
import { api } from "@/services/api";

const REC_COLOR: Record<string, string> = {
  "Strongly Recommend": "#16a34a",
  "Recommend":          "#4ade80",
  "Consider":           "#f59e0b",
  "Not Recommended":    "#ef4444",
};

const BAR_COLOR = (i: number) => i >= 3 ? "#16a34a" : i === 2 ? "#f59e0b" : "#ef4444";

const TIP = {
  background: "#fff",
  border: "1px solid #e2e8f0",
  borderRadius: 8,
  color: "#0f172a",
  fontSize: 13,
  boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
};
const AXIS = { fill: "#94a3b8", fontSize: 11 };

export default function AnalyticsPage() {
  const { data, isLoading, isError } = useQuery({ queryKey: ["analytics"], queryFn: api.getAnalytics });

  if (isLoading) return <Spinner />;
  if (isError || !data || data.total_candidates === 0) return (
    <div className="card p-10 text-center space-y-2 max-w-sm">
      <BarChart2 className="w-8 h-8 text-slate-300 mx-auto" />
      <p className="font-semibold text-slate-800">No analytics data yet</p>
      <p className="text-sm text-slate-400">Run a ranking first from the Upload page.</p>
    </div>
  );

  const pieData = Object.entries(data.recommendation_breakdown).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="page-title">Analytics</h1>
        <p className="page-sub">Aggregate view across all ranked candidates.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard index={0} label="Total Candidates" value={data.total_candidates.toLocaleString()} icon={<Users className="w-4 h-4" />} />
        <StatCard index={1} label="Average Score"    value={data.average_score.toFixed(1)}           icon={<BarChart2 className="w-4 h-4" />} />
        <StatCard index={2} label="Top Score"        value={data.top_score.toFixed(1)}               icon={<Award className="w-4 h-4" />} />
        <StatCard index={3} label="High Risk"        value={data.high_risk_count} sub="Score below 40" icon={<AlertTriangle className="w-4 h-4" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}
          className="card p-5">
          <p className="font-semibold text-slate-900 text-sm">Score Distribution</p>
          <p className="text-xs text-slate-400 mt-0.5 mb-5">Candidate spread across score bands</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.score_distribution} barCategoryGap="30%" margin={{ left: -12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="range" tick={AXIS} axisLine={false} tickLine={false} />
              <YAxis tick={AXIS} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={TIP} cursor={{ fill: "rgba(0,0,0,0.03)", radius: 4 }}
                formatter={(v: number) => [`${v} candidates`, "Count"]} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {data.score_distribution.map((_, i) => (
                  <Cell key={i} fill={BAR_COLOR(i)} fillOpacity={0.85} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.26 }}
          className="card p-5">
          <p className="font-semibold text-slate-900 text-sm">Recommendation Split</p>
          <p className="text-xs text-slate-400 mt-0.5 mb-5">Proportion in each hiring tier</p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name"
                cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} strokeWidth={0}>
                {pieData.map(e => <Cell key={e.name} fill={REC_COLOR[e.name] ?? "#94a3b8"} />)}
              </Pie>
              <Legend wrapperStyle={{ fontSize: 11, color: "#64748b" }} iconType="circle" iconSize={8} />
              <Tooltip contentStyle={TIP}
                formatter={(v: number, name: string) => [`${v} candidates`, name]} />
            </PieChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.34 }}
        className="card p-5">
        <p className="font-semibold text-slate-900 text-sm">Hiring Readiness</p>
        <p className="text-xs text-slate-400 mt-0.5 mb-5">Percentage of pool in each recommendation category</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(data.recommendation_breakdown).map(([rec, count], i) => {
            const pct = data.total_candidates > 0
              ? ((count as number) / data.total_candidates * 100).toFixed(1)
              : "0.0";
            const color = REC_COLOR[rec] ?? "#94a3b8";
            return (
              <motion.div key={rec}
                initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.40 + i * 0.06 }}
                className="card-inner p-4 text-center">
                <p className="text-2xl font-extrabold tabular-nums" style={{ color }}>{pct}%</p>
                <p className="text-xs font-semibold text-slate-700 mt-1.5 leading-snug">{rec}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{(count as number).toLocaleString()}</p>
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex items-center gap-2.5 text-slate-400 text-sm py-6">
      <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.85, ease: "linear" }}
        className="block w-4 h-4 rounded-full border-2 border-slate-200 border-t-blue-500" />
      Loading analytics…
    </div>
  );
}
