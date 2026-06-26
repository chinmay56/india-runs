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
    <aside className="w-56 shrink-0 flex flex-col border-r border-slate-200"
      style={{ minHeight: "100vh", background: "#fff" }}>

      {/* Logo */}
      <div className="px-5 py-5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: "rgb(37,99,235)" }}>
            <span className="text-white text-[11px] font-bold tracking-tight">TL</span>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 leading-tight">TalentLens</p>
            <p className="text-[10px] text-slate-400 font-medium">Recruiter AI</p>
          </div>
        </div>
      </div>

      {/* Status */}
      <div className="px-4 py-3 border-b border-slate-100 space-y-1.5">
        <Pill on={dataReady}  label={dataReady  ? `${health!.candidates_loaded.toLocaleString()} candidates` : "No data loaded"} />
        <Pill on={ranksReady} label={ranksReady ? `${health!.rankings_available} ranked` : "Rankings pending"} />
        {dataReady && !ranksReady && (
          <Link href="/upload" className="block text-[11px] text-blue-600 font-semibold hover:underline pl-2.5 mt-0.5">
            Run ranking →
          </Link>
        )}
      </div>

      {/* Links */}
      <nav className="flex-1 py-2 px-2">
        {links.map(({ href, label, icon: Icon }) => {
          const active = path.startsWith(href);
          return (
            <Link key={href} href={href} className="relative block group mb-0.5">
              {active && (
                <motion.div layoutId="nav-pill" className="absolute inset-0 rounded-lg bg-blue-50"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }} />
              )}
              <span className={cn(
                "relative flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] transition-colors",
                active ? "text-blue-600 font-semibold" : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
              )}>
                <Icon className={cn("w-4 h-4 shrink-0", active ? "text-blue-600" : "text-slate-400 group-hover:text-slate-500")} />
                {label}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-slate-100">
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <p className="text-[11px] text-slate-400">System online</p>
        </div>
      </div>
    </aside>
  );
}

function Pill({ on, label }: { on: boolean; label: string }) {
  return (
    <div className={cn(
      "flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[11px] font-medium",
      on ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-400"
    )}>
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", on ? "bg-emerald-500" : "bg-slate-300")} />
      {label}
    </div>
  );
}
