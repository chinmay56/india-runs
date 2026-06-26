export function ScoreBadge({ score }: { score: number }) {
  const s = score >= 75
    ? { bg: "rgba(22,163,74,0.1)",  color: "#15803d", border: "rgba(22,163,74,0.25)"  }
    : score >= 50
    ? { bg: "rgba(37,99,235,0.1)",  color: "#2563eb", border: "rgba(37,99,235,0.2)"   }
    : { bg: "rgba(220,38,38,0.1)",  color: "#dc2626", border: "rgba(220,38,38,0.2)"   };
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums"
      style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
      {score.toFixed(1)}
    </span>
  );
}

const REC: Record<string, { bg: string; color: string; border: string }> = {
  "Strongly Recommend": { bg: "rgba(22,163,74,0.1)",  color: "#15803d", border: "rgba(22,163,74,0.25)"  },
  "Recommend":          { bg: "rgba(22,163,74,0.06)", color: "#16a34a", border: "rgba(22,163,74,0.15)"  },
  "Consider":           { bg: "rgba(217,119,6,0.1)",  color: "#b45309", border: "rgba(217,119,6,0.2)"   },
  "Not Recommended":    { bg: "rgba(220,38,38,0.1)",  color: "#dc2626", border: "rgba(220,38,38,0.2)"   },
};

export function RecBadge({ rec }: { rec: string }) {
  const s = REC[rec] ?? { bg: "rgba(148,163,184,0.1)", color: "#64748b", border: "rgba(148,163,184,0.2)" };
  return (
    <span className="inline-block px-2.5 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap"
      style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
      {rec}
    </span>
  );
}
