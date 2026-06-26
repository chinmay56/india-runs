import type { ReactNode } from "react";
import { motion } from "framer-motion";

export function StatCard({ label, value, sub, icon, index = 0 }: {
  label: string; value: string | number; sub?: string; icon?: ReactNode; index?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      className="card p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="section-label">{label}</p>
          <p className="text-3xl font-extrabold mt-2 tabular-nums leading-none tracking-tight text-ink">
            {value}
          </p>
          {sub && <p className="text-xs text-ink-3 mt-1.5 leading-snug">{sub}</p>}
        </div>
        {icon && (
          <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 text-blue-600"
            style={{ background: "rgba(37,99,235,0.07)", border: "1px solid rgba(37,99,235,0.12)" }}>
            {icon}
          </div>
        )}
      </div>
    </motion.div>
  );
}
