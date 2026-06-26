import type { ReactNode } from "react";
import { motion } from "framer-motion";

const ACCENTS = [
  { iconBg: "rgba(37,99,235,0.1)",  iconColor: "#2563eb", border: "rgba(37,99,235,0.12)",  tint: "rgba(37,99,235,0.03)"  },
  { iconBg: "rgba(124,58,237,0.1)", iconColor: "#7c3aed", border: "rgba(124,58,237,0.12)", tint: "rgba(124,58,237,0.03)" },
  { iconBg: "rgba(22,163,74,0.1)",  iconColor: "#16a34a", border: "rgba(22,163,74,0.12)",  tint: "rgba(22,163,74,0.03)"  },
  { iconBg: "rgba(217,119,6,0.1)",  iconColor: "#d97706", border: "rgba(217,119,6,0.12)",  tint: "rgba(217,119,6,0.03)"  },
];

export function StatCard({ label, value, sub, icon, index = 0 }: {
  label: string; value: string | number; sub?: string; icon?: ReactNode; index?: number;
}) {
  const a = ACCENTS[index % ACCENTS.length];
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.07, ease: [0.25, 0.1, 0.25, 1] }}
      whileHover={{ y: -2, transition: { duration: 0.15 } }}
      className="card p-5 cursor-default overflow-hidden relative"
      style={{ borderTop: `2px solid ${a.border}` }}
    >
      {/* Background tint blob */}
      <div className="absolute top-0 right-0 w-24 h-24 rounded-full pointer-events-none"
        style={{ background: a.tint, filter: "blur(20px)", transform: "translate(30%, -30%)" }} />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="section-label">{label}</p>
          <p className="text-[32px] font-extrabold mt-2 tabular-nums leading-none tracking-tight" style={{ color: a.iconColor }}>{value}</p>
          {sub && <p className="text-xs text-ink-3 mt-1.5 font-medium">{sub}</p>}
        </div>
        {icon && (
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
            style={{ background: a.iconBg, border: `1.5px solid ${a.border}`, color: a.iconColor }}>
            {icon}
          </div>
        )}
      </div>
    </motion.div>
  );
}
