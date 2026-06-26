"use client";
import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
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

// Light-theme tooltip style (matches the white card surface)
const TIP_STYLE = {
  background: "#ffffff",
  border: "1px solid #dae2ff",
  borderRadius: 10,
  color: "#0f172a",
  fontSize: 13,
  boxShadow: "0 4px 16px rgba(15,23,42,0.08)",
};
const AXIS_STYLE = { fill: "#94a3b8", fontSize: 12 };

export default function AnalyticsPage() {
  const { data, isLoading, isError } = useQuery({ queryKey: ["analytics"], queryFn: api.getAnalytics });

  if (isLoading) return <Spinner />;
  if (isError || !data) return (
    <div className="card p-8 text-center space-y-2 max-w-md">
      <p className="font-semibold text-ink">No analytics data</p>
      <p className="text-sm text-ink-3">Run a ranking first from the Upload page to see results here.</p>
    </div>
  );

  const pieData = Object.entries(data.recommendation_breakdown).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Analytics</h1>
        <p className="page-sub">
          Aggregate view of the hiring pipeline — score distribution, recommendation split,
          and readiness breakdown across all ranked candidates.
        </p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard index={0} label="Total Candidates" value={data.total_candidates.toLocaleString()} icon={<Users className="w-5 h-5" />} />
        <StatCard index={1} label="Average Score"    value={data.average_score.toFixed(1)}           icon={<BarChart2 className="w-5 h-5" />} />
        <StatCard index={2} label="Top Score"        value={data.top_score.toFixed(1)}               icon={<Award className="w-5 h-5" />} />
        <StatCard index={3} label="High Risk"        value={data.high_risk_count} sub="Score below 40 — not recommended" icon={<AlertTriangle className="w-5 h-5" />} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Score distribution */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="card p-5">
          <p className="font-semibold text-ink text-sm">Score Distribution</p>
          <p className="text-sm text-ink-3 mt-0.5 mb-5">
            How candidates are spread across score ranges. Green = strong hires, red = weak matches.
          </p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.score_distribution} barCategoryGap="28%">
              <XAxis dataKey="range" tick={AXIS_STYLE} axisLine={false} tickLine={false} />
              <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={TIP_STYLE}
                cursor={{ fill: "rgba(37,99,235,0.04)" }}
                formatter={(val: number) => [`${val} candidates`, "Count"]}
              />
              <Bar dataKey="count" radius={[5, 5, 0, 0]}>
                {data.score_distribution.map((_, i) => (
                  <Cell key={i}
                    fill={i >= 3 ? "#16a34a" : i === 2 ? "#f59e0b" : "#ef4444"}
                    fillOpacity={0.8}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Recommendation split */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="card p-5">
          <p className="font-semibold text-ink text-sm">Recommendation Split</p>
          <p className="text-sm text-ink-3 mt-0.5 mb-5">
            Proportion of candidates in each hiring tier.
          </p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%"
                innerRadius={52} outerRadius={82} paddingAngle={2}>
                {pieData.map(e => <Cell key={e.name} fill={REC_COLOR[e.name] ?? "#94a3b8"} />)}
              </Pie>
              <Legend wrapperStyle={{ fontSize: 12, color: "#475569" }} />
              <Tooltip
                contentStyle={TIP_STYLE}
                formatter={(val: number, name: string) => [`${val} candidates`, name]}
              />
            </PieChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* Hiring readiness breakdown */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
        className="card p-5">
        <p className="font-semibold text-ink text-sm">Hiring Readiness Breakdown</p>
        <p className="text-sm text-ink-3 mt-0.5 mb-5">
          Percentage of your candidate pool in each recommendation category. Aim for a healthy
          &ldquo;Recommend&rdquo; + &ldquo;Strongly Recommend&rdquo; pool above 20%.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(data.recommendation_breakdown).map(([rec, count], i) => {
            const pct = ((count / data.total_candidates) * 100).toFixed(1);
            return (
              <motion.div key={rec}
                initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.45 + i * 0.06 }}
                className="card-inner p-4 text-center space-y-1">
                <p className="text-2xl font-bold tabular-nums" style={{ color: REC_COLOR[rec] ?? "#94a3b8" }}>
                  {pct}%
                </p>
                <p className="text-xs font-medium text-ink">{rec}</p>
                <p className="text-xs text-ink-3">{count.toLocaleString()} candidates</p>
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
    <div className="flex items-center gap-2.5 text-ink-3 text-sm py-6">
      <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
        className="block w-4 h-4 rounded-full border-2 border-ink-3/30 border-t-blue/60" />
      Loading analytics…
    </div>
  );
}
