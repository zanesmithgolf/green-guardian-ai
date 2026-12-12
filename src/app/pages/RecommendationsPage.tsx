import React, { useState, useMemo } from "react";
import {
  Sparkles, Check, Clock, X, ChevronDown, ChevronUp, Leaf,
  Droplets, Wind, Calendar, RefreshCw, TrendingUp, TrendingDown, Minus,
  Wand2, CalendarDays, CloudRain, AlertTriangle, Thermometer,
  ArrowRight, BarChart2, DollarSign, Users, Info, Zap, Play, BookOpen
} from "lucide-react";
import { useApp, Task } from "../App";
import { computeRecommendations, computeEstimatedStimp, ComputedRecommendation } from "../utils/recommendations";
import { findRelatedNotes } from "../utils/smartNotes";
import { turfLabel } from "../lib/turfgrass";
import { toast } from "sonner";

// ── Defaults ──────────────────────────────────────────────────────────────────
const DEFAULT_CS = {
  targetStimp: 10.5, playVolume: "medium" as const,
  mowingHeightGreens: 7, rollingFrequency: "every-other" as const,
};

const URGENCY_CONFIG = {
  urgent:      { label: "Urgent",      color: "#dc2626", bg: "#fef2f2" },
  recommended: { label: "Recommended", color: "#d97706", bg: "#fffbeb" },
  upcoming:    { label: "Upcoming",    color: "#2563eb", bg: "#eff6ff" },
};

const CATEGORY_META: Record<string, { icon: React.FC<any>; color: string; label: string }> = {
  chemical:   { icon: Droplets,    color: "#dc2626", label: "Chemical" },
  mechanical: { icon: Wind,        color: "#7c3aed", label: "Mechanical" },
  cultural:   { icon: Leaf,        color: "#228B22", label: "Cultural" },
  irrigation: { icon: Droplets,    color: "#0284c7", label: "Irrigation" },
};

// ── Climate context bar ───────────────────────────────────────────────────────
function ClimateContext() {
  const { weather, grassConfig, courseSettings, accountCourse } = useApp();
  const c = weather.current;
  const rain = weather.daily[0]?.rain ?? 0;
  const greens = turfLabel(grassConfig?.find(g => g.area === "Greens")?.grassType);
  const stimp = courseSettings?.targetStimp ?? 10.5;

  const pills = [
    c ? { label: `${c.temp}°F`, icon: Thermometer, warn: (c.temp ?? 0) > 88 } : null,
    c ? { label: `${c.humidity}% humidity`, icon: Droplets, warn: (c.humidity ?? 0) > 72 } : null,
    c ? { label: `Dew pt ${c.dewPoint}°F`, icon: CloudRain, warn: (c.dewPoint ?? 0) > 60 } : null,
    { label: `Stimp target ${stimp}`, icon: TrendingUp, warn: false },
    { label: greens, icon: Leaf, warn: false },
    rain > 50 ? { label: `${rain}% rain today`, icon: CloudRain, warn: true } : null,
  ].filter(Boolean) as { label: string; icon: React.FC<any>; warn: boolean }[];

  return (
    <div className="flex flex-wrap gap-2 items-center px-4 py-3 rounded-xl border border-border mb-4"
      style={{ background: "var(--muted)" }}>
      <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest mr-1">Analyzing</span>
      {pills.map(({ label, icon: Icon, warn }) => (
        <span key={label} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border"
          style={warn
            ? { background: "#fef2f215", borderColor: "#dc262640", color: "#dc2626" }
            : { background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }}>
          <Icon size={10} /> {label}
        </span>
      ))}
      {weather.loading && <RefreshCw size={12} className="animate-spin text-muted-foreground ml-auto" />}
    </div>
  );
}

// ── Stimp gauge ───────────────────────────────────────────────────────────────
function StimpGauge() {
  const { weather, courseSettings, tasks, grassConfig } = useApp();
  const cs = courseSettings ?? DEFAULT_CS;
  const estimated = computeEstimatedStimp(cs, weather, tasks ?? []);
  const target = cs.targetStimp;
  const delta = +(target - estimated).toFixed(1);
  const gc = Math.abs(delta) < 0.3 ? "#228B22" : Math.abs(delta) < 0.8 ? "#d97706" : "#dc2626";

  return (
    <div className="bg-card rounded-xl border border-border p-4 mb-4">
      <div className="flex items-center gap-3">
        <div className="text-center min-w-[56px]">
          <div className="text-xs text-muted-foreground">Est. Stimp</div>
          <div className="text-2xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: gc }}>{estimated}</div>
        </div>
        <div className="flex-1">
          <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
            <span>8.0</span><span>10.5</span><span>13.0</span>
          </div>
          <div className="h-2.5 rounded-full overflow-hidden relative" style={{ background: "#e2e8f0" }}>
            <div className="h-full rounded-full transition-all duration-700"
              style={{ width: `${Math.min(((estimated - 8) / 5) * 100, 100)}%`, background: gc }} />
            <div className="absolute top-0 bottom-0 w-0.5 rounded-full" style={{ left: `${((target - 8) / 5) * 100}%`, background: "#228B22" }} />
          </div>
          <div className="text-[10px] text-muted-foreground mt-0.5 text-right">
            Target: <strong style={{ color: "#228B22" }}>{target}</strong>
          </div>
        </div>
        <div className="text-center min-w-[56px]">
          <div className="text-xs text-muted-foreground">Gap</div>
          <div className="text-2xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: gc }}>
            {delta > 0 ? `+${delta}` : delta}
          </div>
        </div>
        <div className="text-xs text-muted-foreground text-right max-w-[120px] leading-snug hidden sm:block">
          {Math.abs(delta) < 0.3
            ? "✓ On target — no stimp recs needed"
            : delta > 0 ? "Recs below will help close the gap"
            : "Greens above target — slow down"}
        </div>
      </div>
    </div>
  );
}

// ── Date picker modal (from WeeklyPlanPage) ───────────────────────────────────
interface DatePickerModalProps {
  rec: ComputedRecommendation;
  onConfirm: (date: string) => void;
  onCancel: () => void;
}

function DatePickerModal({ rec, onConfirm, onCancel }: DatePickerModalProps) {
  const { weather, tasks, events } = useApp();
  const [mode, setMode] = useState<"auto" | "manual">("auto");
  const [manualDate, setManualDate] = useState(rec.suggestedDate);

  const today = new Date();
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today); d.setDate(d.getDate() + i);
    return d.toISOString().slice(0, 10);
  });

  const rainByDate: Record<string, number> = {};
  weather.daily.forEach((d, i) => {
    const dt = new Date(today); dt.setDate(dt.getDate() + i);
    rainByDate[dt.toISOString().slice(0, 10)] = d.rain;
  });

  const tasksOn = (date: string) => (tasks ?? []).filter(t => t.date === date).length;
  const eventsOn = (date: string) => (events ?? []).filter(e => e.date === date).length;

  const scoreDay = (date: string) => {
    const rain = rainByDate[date] ?? 20;
    return rain + tasksOn(date) * 5 + (eventsOn(date) > 0 ? 30 : 0);
  };

  const bestDate = days.slice(0, 7).reduce((b, d) => scoreDay(d) < scoreDay(b) ? d : b, days[0]);
  const confirmDate = mode === "auto" ? bestDate : manualDate;

  const dayLabel = (date: string) =>
    new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  const rc = (pct: number) => pct >= 60 ? "#2563eb" : pct >= 30 ? "#d97706" : "#228B22";

  const guidelines: string[] = rec.category === "chemical"
    ? ["Apply on days with rain < 30% to avoid washoff", "Wind under 10 mph for spray applications", "Morning application only — before dew dries"]
    : rec.category === "mechanical"
    ? ["Avoid day before or during events", "Allow 3–5 day recovery window", "Prefer mid-week when play is lighter"]
    : ["Can be done any day — prefer calm, dry conditions"];

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="p-5 border-b border-border">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Schedule Task</h3>
            <button onClick={onCancel}><X size={18} className="text-muted-foreground" /></button>
          </div>
          <p className="text-sm text-muted-foreground truncate">{rec.title}</p>
        </div>
        <div className="p-5 space-y-4">
          <div className="flex gap-2">
            {(["auto", "manual"] as const).map(m => (
              <button key={m} onClick={() => setMode(m)}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border transition-all ${mode === m ? "text-white border-transparent" : "border-border text-muted-foreground hover:bg-muted"}`}
                style={mode === m ? { background: "#228B22" } : {}}>
                {m === "auto" ? <><Wand2 size={14} /> Auto</> : <><CalendarDays size={14} /> Manual</>}
              </button>
            ))}
          </div>

          {mode === "auto" && (
            <div className="p-4 rounded-xl" style={{ background: "#f0fdf4" }}>
              <div className="text-xs font-bold text-green-800 mb-1">✓ Best available date</div>
              <div className="text-xl font-bold text-green-700 mb-2" style={{ fontFamily: "'Libre Baskerville', serif" }}>{dayLabel(bestDate)}</div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className="px-2 py-0.5 rounded-full bg-white border border-green-200 text-green-700">🌧 {rainByDate[bestDate] ?? "<20"}% rain</span>
                <span className="px-2 py-0.5 rounded-full bg-white border border-green-200 text-green-700">{tasksOn(bestDate)} existing tasks</span>
                {eventsOn(bestDate) === 0 && <span className="px-2 py-0.5 rounded-full bg-white border border-green-200 text-green-700">✓ No events</span>}
              </div>
            </div>
          )}

          {mode === "manual" && (
            <div>
              <input type="date" value={manualDate} min={today.toISOString().slice(0, 10)}
                onChange={e => setManualDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-green-200 mb-3" />
              {manualDate && (
                <div className="p-3 rounded-xl text-xs space-y-1" style={{ background: "var(--muted)" }}>
                  {(rainByDate[manualDate] ?? 0) >= 60 && <div style={{ color: "#2563eb" }}><CloudRain size={10} className="inline mr-1" />{rainByDate[manualDate]}% rain — consider rescheduling</div>}
                  {eventsOn(manualDate) > 0 && <div style={{ color: "#d97706" }}><AlertTriangle size={10} className="inline mr-1" />Event on this day — heavy traffic</div>}
                  {(rainByDate[manualDate] ?? 0) < 30 && eventsOn(manualDate) === 0 && <div style={{ color: "#228B22" }}><Check size={10} className="inline mr-1" />Good conditions — low rain, no conflicts</div>}
                </div>
              )}
            </div>
          )}

          <div className="flex gap-1">
            {days.slice(0, 7).map(date => {
              const rain = rainByDate[date] ?? 20;
              const isActive = mode === "auto" ? date === bestDate : date === manualDate;
              const d = new Date(date + "T12:00:00");
              return (
                <button key={date} onClick={() => { setMode("manual"); setManualDate(date); }}
                  className="flex-1 text-center rounded-lg py-1.5 border transition-all"
                  style={{ background: isActive ? "#228B22" : "var(--muted)", borderColor: isActive ? "#228B22" : "transparent" }}>
                  <div className="text-[9px] font-medium" style={{ color: isActive ? "white" : "var(--muted-foreground)" }}>{d.toLocaleDateString("en-US", { weekday: "short" })}</div>
                  <div className="text-[10px] font-bold mt-0.5" style={{ color: isActive ? "white" : rc(rain) }}>{rain}%</div>
                </button>
              );
            })}
          </div>

          {guidelines.length > 0 && (
            <div className="border-t border-border pt-3">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Scheduling guidelines</div>
              {guidelines.map((g, i) => <div key={i} className="text-xs text-muted-foreground mb-1">· {g}</div>)}
            </div>
          )}
        </div>
        <div className="px-5 pb-5 flex gap-2">
          <button onClick={onCancel} className="flex-1 py-2.5 rounded-xl border border-border text-sm hover:bg-muted">Cancel</button>
          <button onClick={() => onConfirm(confirmDate)}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white hover:opacity-90"
            style={{ background: "#228B22" }}>
            Schedule for {dayLabel(confirmDate)}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Recommendation card ───────────────────────────────────────────────────────
interface RecCardProps {
  rec: ComputedRecommendation;
  status: "pending" | "accepted" | "deferred" | "dismissed";
  onSchedule: () => void;
  onDefer: () => void;
  onDismiss: () => void;
  onRestore: () => void;
  onViewPlan: () => void;
  onAddNote: () => void;
  relatedNotes: ReturnType<typeof findRelatedNotes>;
}

function RecCard({ rec, status, onSchedule, onDefer, onDismiss, onRestore, onViewPlan, onAddNote, relatedNotes }: RecCardProps) {
  const [expanded, setExpanded] = useState(false);
  const uc = URGENCY_CONFIG[rec.urgency];
  const cm = CATEGORY_META[rec.category] ?? CATEGORY_META.cultural;
  const Icon = cm.icon;
  const isPending = status === "pending";
  const isAccepted = status === "accepted";

  return (
    <div className="bg-card rounded-2xl border overflow-hidden transition-all duration-200"
      style={{
        borderColor: isAccepted ? "#228B2250" : isPending ? uc.color + "30" : "var(--border)",
        opacity: status === "dismissed" ? 0.45 : 1,
      }}>

      {/* Priority stripe */}
      <div className="h-1 w-full" style={{ background: isPending ? uc.color : isAccepted ? "#228B22" : "var(--border)" }} />

      <div className="p-5">
        {/* Header row */}
        <div className="flex items-start gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: isAccepted ? "#228B2215" : cm.color + "15" }}>
            <Icon size={18} style={{ color: isAccepted ? "#228B22" : cm.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center flex-wrap gap-1.5 mb-1">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide"
                style={{ background: uc.bg, color: uc.color }}>{uc.label}</span>
              <span className="text-[11px] text-muted-foreground px-2 py-0.5 rounded-full border border-border">{cm.label}</span>
              {isAccepted && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#f0fdf4", color: "#228B22" }}>✓ Scheduled</span>}
              {status === "deferred" && <span className="text-[11px] px-2 py-0.5 rounded-full" style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}>Deferred</span>}
            </div>
            <h3 className="font-bold text-base leading-tight">{rec.title}</h3>
            <div className="flex items-center gap-1.5 mt-1">
              <Calendar size={11} className="text-muted-foreground" />
              <span className="text-xs text-muted-foreground">{rec.suggestedDate}</span>
              <span className="text-muted-foreground">·</span>
              <span className="text-xs capitalize text-muted-foreground">{rec.area}</span>
            </div>
          </div>
          <button onClick={() => setExpanded(e => !e)} className="p-1 text-muted-foreground hover:text-foreground flex-shrink-0 mt-0.5">
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>

        {/* Short reason — always visible */}
        <div className="flex items-start gap-2 mb-3 px-1">
          <Info size={13} className="flex-shrink-0 mt-0.5" style={{ color: uc.color }} />
          <p className="text-sm text-slate-600 leading-relaxed">{rec.reason}</p>
        </div>

        {/* Impact chips */}
        <div className="flex flex-wrap gap-2 mb-4">
          {[
            { icon: TrendingUp,  val: rec.urgency === "urgent" ? "High impact" : "Moderate impact", color: cm.color },
            { icon: Clock,       val: rec.area,   color: "var(--muted-foreground)" },
          ].map(({ icon: IIcon, val, color }) => (
            <span key={val} className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-border">
              <IIcon size={10} style={{ color }} /> <span>{val}</span>
            </span>
          ))}
        </div>

        {relatedNotes.length > 0 && (
          <div className="rounded-xl bg-muted p-3 mb-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold mb-1">
              <BookOpen size={12} /> Related Smart Note
            </div>
            <p className="text-xs text-muted-foreground line-clamp-2">
              {new Date(`${relatedNotes[0].date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}: {relatedNotes[0].content}
            </p>
          </div>
        )}

        {/* Actions */}
        {isPending && (
          <div className="flex gap-2 flex-wrap">
            <button onClick={onSchedule}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white flex-1 justify-center hover:opacity-90 transition-opacity"
              style={{ background: "#228B22" }}>
              <Check size={14} /> Accept & Schedule
            </button>
            <button onClick={onViewPlan}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm border border-border hover:bg-muted transition-colors text-muted-foreground">
              <ArrowRight size={13} /> Plan
            </button>
            <button onClick={onAddNote}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm border border-border hover:bg-muted transition-colors text-muted-foreground">
              <BookOpen size={13} /> Note
            </button>
            <button onClick={onDefer}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm border border-border hover:bg-muted transition-colors text-muted-foreground">
              <Clock size={13} />
            </button>
            <button onClick={onDismiss}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm text-muted-foreground hover:text-foreground transition-colors">
              <X size={13} />
            </button>
          </div>
        )}
        {!isPending && (
          <button onClick={onRestore} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
            ↩ Restore to pending
          </button>
        )}
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="border-t border-border px-5 pb-5 pt-4 space-y-4">
          {/* Why bullets */}
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">Why this, why now</div>
            <div className="space-y-2">
              {rec.basedOn.map((b, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: uc.color }} />
                  <span className="text-slate-600">{b}</span>
                </div>
              ))}
            </div>
          </div>
          {/* Application detail */}
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">Application instructions</div>
            <p className="text-sm leading-relaxed text-slate-700">{rec.detail}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Accepted queue banner ─────────────────────────────────────────────────────
function AcceptedBanner({ count, onGenerate }: { count: number; onGenerate: () => void }) {
  if (count === 0) return null;
  return (
    <div className="sticky top-2 z-20 mx-0 mb-4">
      <div className="flex items-center gap-3 px-4 py-3 rounded-2xl shadow-lg border"
        style={{ background: "#228B22", borderColor: "#166534" }}>
        <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
          <Check size={14} className="text-white" />
        </div>
        <div className="flex-1">
          <div className="text-sm font-bold text-white">{count} recommendation{count !== 1 ? "s" : ""} accepted</div>
          <div className="text-xs text-white/70">Ready to generate your weekly maintenance plan</div>
        </div>
        <button onClick={onGenerate}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-white text-green-800 hover:bg-green-50 transition-colors whitespace-nowrap flex-shrink-0">
          <Wand2 size={14} /> Generate Weekly Plan
        </button>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function RecommendationsPage() {
  const { tasks, setTasks, grassConfig, weather, courseSettings: rawCS, events, weeklyRounds, navigateTo, smartNotes, setSmartNotes, moistureLogs, greenSpeedLogs, staff, annualBudget, budgetEntries } = useApp();
  const cs = rawCS ?? DEFAULT_CS;

  const computedRecs = useMemo(
    () => computeRecommendations(grassConfig, weather, cs, tasks, events, weeklyRounds, {
      smartNotes, moistureLogs, greenSpeedLogs, staffCount: staff.length, annualBudget,
      budgetSpent: budgetEntries.reduce((sum, entry) => sum + entry.amount, 0),
    }),
    [grassConfig, weather, cs, tasks, events, weeklyRounds, smartNotes, moistureLogs, greenSpeedLogs, staff.length, annualBudget, budgetEntries]
  );

  const [overrides, setOverrides] = useState<Record<string, "accepted" | "deferred" | "dismissed">>({});
  const [schedulingRec, setSchedulingRec] = useState<ComputedRecommendation | null>(null);
  const [filterUrgency, setFilterUrgency] = useState("all");
  const [filterArea, setFilterArea] = useState("all");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [noteRec, setNoteRec] = useState<ComputedRecommendation | null>(null);
  const [noteText, setNoteText] = useState("");

  const recs = computedRecs.map(r => ({ ...r, status: overrides[r.id] ?? "pending" as const }));

  const setStatus = (id: string, status: "accepted" | "deferred" | "dismissed") =>
    setOverrides(o => ({ ...o, [id]: status }));
  const restore = (id: string) => setOverrides(o => { const n = { ...o }; delete n[id]; return n; });

  const confirmAccept = (rec: typeof recs[0], date: string) => {
    setStatus(rec.id, "accepted");
    const newTask: Task = {
      id: `rec-${rec.id}-${Date.now()}`,
      title: rec.title, date, type: rec.taskType, area: rec.area,
      assignedTo: [], status: "pending", notes: rec.detail, priority: rec.taskPriority,
    };
    setTasks(prev => prev.some(t => t.id.startsWith(`rec-${rec.id}`)) ? prev : [...prev, newTask]);
    setSchedulingRec(null);
  };

  const visible = recs.filter(r => {
    const urgencyMatch = filterUrgency === "all" || r.urgency === filterUrgency;
    const areaMatch = filterArea === "all" || r.area === filterArea || r.area === "all";
    return urgencyMatch && areaMatch;
  });

  const pending = recs.filter(r => r.status === "pending");
  const accepted = recs.filter(r => r.status === "accepted");
  const history = recs.filter(r => r.status !== "pending");

  const saveRecommendationNote = () => {
    if (!noteRec || !noteText.trim()) return;
    setSmartNotes(prev => [{
      id: `sn${Date.now()}`,
      content: noteText.trim(),
      date: new Date().toISOString().slice(0, 10),
      category: noteRec.category === "chemical" ? "spray" : "maintenance",
      tags: noteRec.title.toLowerCase().split(/\s+/).filter(word => word.length > 4).slice(0, 4),
      area: noteRec.area,
      influencesRecs: true,
    }, ...prev]);
    toast.success("Smart Note saved", { description: `Linked to ${noteRec.title}` });
    setNoteRec(null);
    setNoteText("");
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 pb-24 lg:pb-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2.5" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            Smart Recommendations
            {pending.length > 0 && (
              <span className="text-sm px-2 py-0.5 rounded-full font-semibold text-white align-middle" style={{ background: "#dc2626" }}>
                {pending.length}
              </span>
            )}
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Live · updates when weather, settings, or completed tasks change
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => navigateTo("demo")}
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-border bg-card hover:bg-muted transition-colors">
            <Play size={11} /> Live Demo
          </button>
          <Sparkles size={18} style={{ color: "#228B22" }} />
        </div>
      </div>

      {/* Climate context */}
      <ClimateContext />

      {/* Stimp gauge */}
      <StimpGauge />

      {/* Sticky accepted banner */}
      <AcceptedBanner count={accepted.length} onGenerate={() => navigateTo("weeklyplan")} />

      {/* Filters */}
      <div className="flex gap-1.5 flex-wrap mb-4">
        {["all", "urgent", "recommended", "upcoming"].map(u => (
          <button key={u} onClick={() => setFilterUrgency(u)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize border transition-all ${filterUrgency === u ? "text-white border-transparent" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
            style={filterUrgency === u ? { background: u === "urgent" ? "#dc2626" : u === "recommended" ? "#d97706" : u === "upcoming" ? "#2563eb" : "#228B22" } : {}}>
            {u === "all" ? `All (${recs.length})` : u}
          </button>
        ))}
        <span className="w-px h-6 bg-border self-center" />
        {["all", "greens", "fairways", "rough", "tees"].map(a => (
          <button key={a} onClick={() => setFilterArea(a)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize border transition-all ${filterArea === a ? "text-white border-transparent" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
            style={filterArea === a ? { background: "#228B22" } : {}}>
            {a}
          </button>
        ))}
      </div>

      {/* Rec cards */}
      <div className="space-y-3 mb-6">
        {visible.length === 0 && (
          <div className="text-center py-14 text-muted-foreground">
            <Sparkles size={32} className="mx-auto mb-2 opacity-30" />
            <p>No recommendations match this filter.</p>
          </div>
        )}
        {visible.map(rec => (
          <RecCard
            key={rec.id}
            rec={rec}
            status={(overrides[rec.id] ?? "pending") as any}
            onSchedule={() => setSchedulingRec(rec)}
            onDefer={() => setStatus(rec.id, "deferred")}
            onDismiss={() => setStatus(rec.id, "dismissed")}
            onRestore={() => restore(rec.id)}
            onViewPlan={() => navigateTo("weeklyplan")}
            onAddNote={() => setNoteRec(rec)}
            relatedNotes={findRelatedNotes(smartNotes, `${rec.title} ${rec.reason}`, rec.area, 1)}
          />
        ))}
      </div>

      {/* History */}
      {history.length > 0 && (
        <div className="bg-card rounded-2xl border border-border overflow-hidden mb-6">
          <button onClick={() => setHistoryOpen(o => !o)}
            className="w-full flex items-center justify-between px-5 py-4 text-sm font-semibold hover:bg-muted transition-colors">
            <span>Action history ({history.length})</span>
            {historyOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          {historyOpen && (
            <div className="border-t border-border divide-y divide-border">
              {history.map(r => (
                <div key={r.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full capitalize"
                    style={{ background: r.status === "accepted" ? "#f0fdf4" : "var(--muted)", color: r.status === "accepted" ? "#228B22" : "var(--muted-foreground)" }}>
                    {r.status}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{r.title}</div>
                    <div className="text-xs text-muted-foreground capitalize">{r.area} · {r.category}</div>
                  </div>
                  <button onClick={() => restore(r.id)} className="text-xs px-2 py-1 rounded-lg border border-border hover:bg-muted">Restore</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bottom CTA */}
      {accepted.length > 0 && (
        <button onClick={() => navigateTo("weeklyplan")}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl text-base font-bold text-white transition-opacity hover:opacity-90"
          style={{ background: "#228B22" }}>
          <Wand2 size={18} /> Generate Full Weekly Plan ({accepted.length} accepted)
          <ArrowRight size={16} />
        </button>
      )}

      {/* Date picker modal */}
      {schedulingRec && (
        <DatePickerModal
          rec={schedulingRec}
          onConfirm={(date) => confirmAccept(schedulingRec as any, date)}
          onCancel={() => setSchedulingRec(null)}
        />
      )}

      {noteRec && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border w-full max-w-sm p-5 shadow-xl">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-bold">Add Smart Note</h3>
              <button onClick={() => setNoteRec(null)}><X size={18} /></button>
            </div>
            <p className="text-xs text-muted-foreground mb-3">{noteRec.title}</p>
            <textarea
              value={noteText}
              onChange={event => setNoteText(event.target.value)}
              rows={4}
              placeholder="What did you observe or change?"
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <div className="flex gap-2 mt-4">
              <button onClick={() => setNoteRec(null)} className="flex-1 py-2.5 rounded-lg border border-border text-sm">Cancel</button>
              <button onClick={saveRecommendationNote} disabled={!noteText.trim()} className="flex-1 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50">Save note</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
