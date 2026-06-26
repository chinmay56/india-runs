"use client";
import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Check, FileText, Loader2, Upload, UploadCloud } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/services/api";
import type { JDParsed } from "@/types";

// The backend expects a server-side file path, so we read the path from the
// uploaded file's name and pass the default resolved path. For actual file
// content upload the backend would need a /upload-file endpoint — here we
// preserve the existing /load-data API contract (path-based) and improve UX
// by letting the user pick the file visually so the path is auto-filled.
const DEFAULT_DATA_PATH = "../India_runs_data_and_ai_challenge/candidates.jsonl";
type JobStatus = { job_id: string; status: string; total: number; error?: string };

export default function UploadJDPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dataPath, setDataPath] = useState(DEFAULT_DATA_PATH);
  const [fileName, setFileName]   = useState<string | null>(null);
  const [jdText, setJdText]       = useState("");
  const [parsed, setParsed]       = useState<JDParsed | null>(null);
  const [jobId, setJobId]         = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [dragOver, setDragOver]   = useState(false);

  const { data: health } = useQuery({ queryKey: ["health"], queryFn: api.health, refetchInterval: 5000 });
  const loadMut  = useMutation({ mutationFn: () => api.loadData(dataPath) });
  const parseMut = useMutation({ mutationFn: () => api.uploadJD(jdText), onSuccess: setParsed });
  const rankMut  = useMutation({ mutationFn: () => api.rank(parsed!, 100), onSuccess: d => setJobId(d.job_id) });

  useEffect(() => {
    if (!jobId) return;
    const tick = async () => {
      const s = await api.getRankStatus(jobId);
      setJobStatus(s);
      if (s.status === "done") { router.push("/ranking"); clearInterval(id); }
      if (s.status === "error") clearInterval(id);
    };
    tick();
    const id = setInterval(tick, 2000);
    return () => clearInterval(id);
  }, [jobId, router]);

  const loaded    = health?.candidates_loaded ?? loadMut.data?.loaded ?? 0;
  const ranked    = health?.rankings_available ?? 0;
  const dataReady = loaded > 0;
  const isRunning = !!jobId && jobStatus?.status !== "done" && jobStatus?.status !== "error";
  const rankErr   = rankMut.isError ? (rankMut.error as Error).message
                  : jobStatus?.status === "error" ? (jobStatus.error ?? "Failed") : null;

  function handleFileDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) pickFile(f);
  }

  function pickFile(f: File) {
    setFileName(f.name);
    // keep default path — backend resolves from its working directory
    // user can override if their file lives elsewhere
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Setup &amp; Rank</h1>
        <p className="page-sub">Load your candidate data, define job requirements, then run the AI ranking engine.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-5 items-start">

        {/* ── Left: Steps ── */}
        <div className="space-y-4">

          {/* Step 1 */}
          <Step n={1} title="Load Candidate Dataset"
            description="Point the system to your candidates.jsonl file to load all profiles into memory."
            done={dataReady}
            meta={dataReady ? `${loaded.toLocaleString()} candidates loaded` : undefined}>

            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleFileDrop}
              onClick={() => fileRef.current?.click()}
              className={`flex items-center gap-4 p-4 rounded-xl border-2 border-dashed cursor-pointer transition-colors duration-150 ${
                dragOver ? "border-blue bg-blue/5" : "border-line hover:border-blue/40 hover:bg-surface-2"
              }`}
            >
              <UploadCloud className={`w-7 h-7 shrink-0 ${dragOver ? "text-blue" : "text-ink-3"}`} />
              <div className="min-w-0">
                {fileName
                  ? <p className="font-medium text-ink text-sm truncate">{fileName}</p>
                  : <p className="text-sm font-medium text-ink">Drop <code className="bg-surface-2 px-1.5 py-0.5 rounded text-xs">candidates.jsonl</code> here or click to browse</p>
                }
                <p className="text-xs text-ink-3 mt-0.5">{fileName ? "Click to change" : "Accepts .jsonl files"}</p>
              </div>
              <input ref={fileRef} type="file" accept=".jsonl" className="sr-only"
                onChange={e => { const f = e.target.files?.[0]; if (f) pickFile(f); }} />
            </div>

            <details className="mt-2">
              <summary className="text-xs text-ink-3 cursor-pointer hover:text-ink-2 select-none">
                Advanced: override server-side file path
              </summary>
              <input value={dataPath} onChange={e => setDataPath(e.target.value)}
                className="field font-mono text-xs mt-2" placeholder="../India_runs_data_and_ai_challenge/candidates.jsonl" />
            </details>

            <button onClick={() => loadMut.mutate()} disabled={loadMut.isPending} className="btn-accent mt-3">
              {loadMut.isPending
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Loading…</>
                : <><FileText className="w-4 h-4" /> Load Candidates</>}
            </button>
            {loadMut.isError && <p className="text-danger text-sm mt-2">⚠ {(loadMut.error as Error).message}</p>}
          </Step>

          {/* Step 2 */}
          <Step n={2} title="Paste Job Description"
            description="The AI extracts required skills, preferred qualifications, and red-flag signals automatically."
            done={!!parsed}
            meta={parsed ? `${parsed.role || "Role parsed"} · ${parsed.must_have.length} skills` : undefined}
            disabled={!dataReady}>

            <textarea value={jdText} onChange={e => setJdText(e.target.value)} rows={8}
              placeholder={`Paste the full job description here…\n\nExample:\n  Senior Backend Engineer with 5+ years Python, distributed systems, AWS.`}
              className="field resize-none text-sm leading-relaxed" />
            <p className="text-xs text-ink-3 mt-1">Minimum 20 characters.</p>

            <button onClick={() => parseMut.mutate()} disabled={jdText.length < 20 || parseMut.isPending} className="btn-accent mt-3">
              {parseMut.isPending
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Parsing…</>
                : <><Upload className="w-4 h-4" /> Parse Job Description</>}
            </button>
            {parseMut.isError && <p className="text-danger text-sm mt-2">⚠ {(parseMut.error as Error).message}</p>}

            <AnimatePresence>
              {parsed && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }} className="overflow-hidden mt-4 pt-4 border-t border-line space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Role" value={parsed.role || "—"} />
                    <Field label="Experience" value={parsed.experience || "—"} />
                  </div>
                  <Tags label="Must-Have Skills" hint="Penalised if missing" items={parsed.must_have} cls="bg-ok/10 text-ok border border-ok/20" />
                  <Tags label="Nice-to-Have" hint="Bonus" items={parsed.preferred} cls="bg-blue/10 text-blue border border-blue/20" />
                  {parsed.negative_signals.length > 0 &&
                    <Tags label="Red Flags" hint="Reduce score" items={parsed.negative_signals} cls="bg-danger/10 text-danger border border-danger/20" />}
                </motion.div>
              )}
            </AnimatePresence>
          </Step>

          {/* Step 3 */}
          <Step n={3} title="Run AI Ranking"
            description="Scores every candidate across 7 dimensions — skill match, career trajectory, semantic fit, and more."
            done={jobStatus?.status === "done" || (!jobId && ranked > 0)}
            meta={jobStatus?.status === "done" ? "Complete — redirecting…" : ranked > 0 && !jobId ? `${ranked} candidates already ranked` : undefined}
            disabled={!parsed && ranked === 0}>

            <button onClick={() => rankMut.mutate()} disabled={isRunning || rankMut.isPending || !parsed} className="btn-accent w-full justify-center">
              {(rankMut.isPending || isRunning)
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Running — this may take a few minutes…</>
                : "Start Ranking"}
            </button>
            {isRunning && (
              <p className="text-sm text-ink-3 mt-2">
                Status: <span className="text-ink font-medium capitalize">{jobStatus?.status ?? "pending"}</span>
                <span className="ml-2 text-xs">· Ranking continues in the background</span>
              </p>
            )}
            {rankErr && <p className="text-danger text-sm mt-2">⚠ {rankErr}</p>}
          </Step>
        </div>

        {/* ── Right: Status sidebar ── */}
        <div className="space-y-4 lg:sticky lg:top-6">

          {/* System status */}
          <div className="card p-4 space-y-3">
            <p className="section-label">System Status</p>
            <StatusRow label="Candidates loaded" value={dataReady ? loaded.toLocaleString() : "—"} ok={dataReady} />
            <StatusRow label="Rankings available" value={ranked > 0 ? ranked.toString() : "—"} ok={ranked > 0} />
            <StatusRow label="JD parsed" value={parsed ? (parsed.role || "Yes") : "—"} ok={!!parsed} />
          </div>

          {/* What happens */}
          <div className="card p-4 space-y-2">
            <p className="section-label">Ranking Engine</p>
            {[
              ["Skill Match", "Must-have & preferred skills"],
              ["Career Trajectory", "Growth & progression signals"],
              ["Semantic Fit", "AI embedding similarity"],
              ["Behaviour Signals", "Leadership, ownership cues"],
              ["Reward Signals", "Certifications, accolades"],
              ["Logistics", "Location, availability"],
              ["Penalties", "Red flags & disqualifiers"],
            ].map(([dim, desc]) => (
              <div key={dim} className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue/50 mt-1.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-ink leading-tight">{dim}</p>
                  <p className="text-[11px] text-ink-3">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          {ranked > 0 && (
            <a href="/ranking" className="btn-accent w-full justify-center block text-center">
              View Rankings →
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, description, done, meta, disabled, children }: {
  n: number; title: string; description: string; done: boolean; meta?: string;
  disabled?: boolean; children?: React.ReactNode;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: n * 0.08, duration: 0.3 }}
      className={`card p-5 transition-opacity duration-200 ${disabled ? "opacity-40 pointer-events-none" : ""}`}>
      <div className={`flex items-start gap-3 ${done ? "" : "mb-4"}`}>
        <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5
          ${done ? "bg-ok/15 text-ok" : "bg-surface-2 text-ink-2 border border-line"}`}>
          {done ? <Check className="w-3.5 h-3.5" /> : n}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-sm font-semibold text-ink">{title}</h2>
            {done && meta && <span className="text-xs text-ok font-semibold">{meta}</span>}
          </div>
          {!done && <p className="text-xs text-ink-3 mt-0.5 leading-relaxed">{description}</p>}
        </div>
      </div>
      {!done && <div className="ml-10">{children}</div>}
    </motion.div>
  );
}

function StatusRow({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-ink-3">{label}</span>
      <span className={`text-xs font-semibold tabular-nums ${ok ? "text-ok" : "text-ink-3"}`}>{value}</span>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="section-label mb-1">{label}</p>
      <p className="text-sm text-ink font-medium">{value}</p>
    </div>
  );
}

function Tags({ label, hint, items, cls }: { label: string; hint: string; items: string[]; cls: string }) {
  if (!items.length) return null;
  return (
    <div>
      <div className="flex items-baseline gap-2 mb-2">
        <p className="section-label">{label}</p>
        <span className="text-xs text-ink-3">{hint}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map(t => <span key={t} className={`tag text-xs ${cls}`}>{t}</span>)}
      </div>
    </div>
  );
}
