"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart2, GitCompare, LayoutDashboard, List, Trophy, Upload } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { api } from "@/services/api";

const links = [
  { href: "/dashboard",     label: "Dashboard",     icon: LayoutDashboard },
  { href: "/upload",        label: "Upload JD",     icon: Upload },
  { href: "/ranking",       label: "Rankings",      icon: List },
  { href: "/top-candidate", label: "Top Candidate", icon: Trophy },
  { href: "/compare",       label: "Compare",       icon: GitCompare },
  { href: "/analytics",     label: "Analytics",     icon: BarChart2 },
];

export function Nav() {
  const path = usePathname();
  const { data: health } = useQuery({ queryKey: ["health"], queryFn: api.health, refetchInterval: 10000 });

  const dataReady  = !!health && health.candidates_loaded > 0;
  const ranksReady = !!health && health.rankings_available > 0;

  return (
    <aside className="w-60 shrink-0 flex flex-col border-r border-line"
      style={{ minHeight: "100vh", background: "linear-gradient(180deg, #ffffff 0%, #f5f7ff 100%)" }}>

      {/* Accent stripe at top */}
      <div className="h-0.5 w-full" style={{ background: "linear-gradient(90deg, #2563eb 0%, #7c3aed 100%)" }} />

      {/* Logo */}
      <div className="px-5 py-4 border-b border-line">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 relative overflow-hidden"
            style={{ background: "linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)", boxShadow: "0 4px 14px rgba(37,99,235,0.35)" }}>
            {/* shine */}
            <div className="absolute inset-0 opacity-30" style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.5) 0%, transparent 60%)" }} />
            <span className="relative text-white text-xs font-bold tracking-tight">TL</span>
          </div>
          <div>
            <p className="text-sm font-bold text-ink leading-tight tracking-tight">TalentLens</p>
            <p className="text-[10px] text-ink-3 font-medium tracking-[0.12em] uppercase">Recruiter AI</p>
          </div>
        </div>
      </div>

      {/* Status */}
      <div className="px-4 py-3 border-b border-line space-y-1.5">
        <Pill on={dataReady}  label={dataReady  ? `${health!.candidates_loaded.toLocaleString()} candidates` : "No data loaded"} />
        <Pill on={ranksReady} label={ranksReady ? `${health!.rankings_available} ranked` : "Rankings pending"} />
        {dataReady && !ranksReady && (
          <Link href="/upload" className="block text-[10px] text-blue font-semibold hover:underline pl-3 mt-0.5">Run ranking →</Link>
        )}
      </div>

      {/* Links */}
      <nav className="flex-1 py-3 px-2.5 space-y-0.5">
        {links.map(({ href, label, icon: Icon }) => {
          const active = path.startsWith(href);
          return (
            <Link key={href} href={href} className="relative block group">
              {active && (
                <motion.div layoutId="nav-pill" className="absolute inset-0 rounded-xl"
                  style={{ background: "linear-gradient(135deg, rgba(37,99,235,0.1) 0%, rgba(124,58,237,0.06) 100%)", border: "1px solid rgba(37,99,235,0.15)" }}
                  transition={{ type: "spring", stiffness: 500, damping: 40 }} />
              )}
              <span className={cn(
                "relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors duration-100",
                active ? "text-blue font-semibold" : "text-ink-2 hover:text-ink hover:bg-black/[0.03]"
              )}>
                <Icon className={cn("w-[17px] h-[17px] shrink-0 transition-colors", active ? "text-blue" : "text-ink-3 group-hover:text-ink-2")} />
                {label}
                {active && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-blue/60 shrink-0" />
                )}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-line flex items-center justify-between">
        <p className="text-[10px] text-ink-3/50 font-medium">© 2025 TalentLens AI</p>
        <div className="w-1.5 h-1.5 rounded-full bg-ok/70" title="System online" />
      </div>
    </aside>
  );
}

function Pill({ on, label }: { on: boolean; label: string }) {
  return (
    <div className={cn(
      "flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors",
      on ? "bg-ok/[0.08] text-ok" : "text-ink-3 bg-black/[0.02]"
    )}>
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0 transition-colors", on ? "bg-ok" : "bg-ink-3/30")} />
      {label}
    </div>
  );
}
