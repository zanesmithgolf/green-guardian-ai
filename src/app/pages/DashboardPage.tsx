import React, { useState, useMemo } from "react";
import {
  CloudRain, Cloud, Sun, Snowflake, CloudSun, Wind, Droplets, Thermometer,
  CheckCircle2, Circle, Clock, Sparkles, ChevronRight, Bell, DollarSign,
  Loader2, AlertCircle, Gauge, TrendingUp, TrendingDown, Minus,
  Scissors, Shovel, ClipboardList, BarChart2, BookOpen, StickyNote,
  CalendarPlus, Check, Plus, X,
} from "lucide-react";
import { useApp, SmartNote, Task } from "../App";
import { computeRecommendations, computeEstimatedStimp } from "../utils/recommendations";
import { turfLabel, turfProfile } from "../lib/turfgrass";
import { DelayOutlook } from "../components/DelayOutlook";
import { courseLocalStamp } from "../lib/weather-parse";
import { predictFrostMornings, predictRainDelay } from "../lib/delays";
import { findRelatedNotes } from "../utils/smartNotes";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";

// ── Weather helpers ───────────────────────────────────────────────────────────

function codeToIcon(code: number): "sun" | "partly" | "cloud" | "rain" | "snow" {
  if (code === 0) return "sun";
  if (code <= 2) return "partly";
  if (code <= 48) return "cloud";
  if (code <= 77) return "snow";
  if (code <= 99) return "rain";
  return "cloud";
}

function WeatherIcon({ code, size = 20 }: { code: number; size?: number }) {
  const t = codeToIcon(code);
  if (t === "rain") return <CloudRain size={size} style={{ color: "#2980b9" }} />;
  if (t === "sun") return <Sun size={size} style={{ color: "#f59e0b" }} />;
  if (t === "snow") return <Snowflake size={size} style={{ color: "#60a5fa" }} />;
  if (t === "partly") return <CloudSun size={size} className="opacity-80" />;
  return <Cloud size={size} className="text-muted-foreground" />;
}

// ── Today's recommended actions ──────────────────────────────────────────────

const TodayRecommendedActions = () => {
  const {
    tasks, setTasks, grassConfig, weather, courseSettings, events, weeklyRounds,
    smartNotes, setSmartNotes, staff, moistureLogs, greenSpeedLogs, annualBudget, budgetEntries,
  } = useApp();
  const recommendations = useMemo(
    () => computeRecommendations(grassConfig, weather, courseSettings, tasks, events, weeklyRounds, {
      smartNotes, moistureLogs, greenSpeedLogs, staffCount: staff.length, annualBudget,
      budgetSpent: budgetEntries.reduce((sum, entry) => sum + entry.amount, 0),
    }),
    [grassConfig, weather, courseSettings, tasks, events, weeklyRounds, smartNotes, moistureLogs, greenSpeedLogs, staff.length, annualBudget, budgetEntries],
  );
  const actions = recommendations
    .filter(rec => rec.urgency !== "upcoming")
    .slice(0, 4);
  const [noteFor, setNoteFor] = useState<(typeof recommendations)[number] | null>(null);
  const [noteText, setNoteText] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const greensGrass = grassConfig.find(config => (config?.area ?? "").toLowerCase() === "greens")?.grassType ?? "Greens grass not set";
  const latestMoisture = moistureLogs[0];

  const createTask = (rec: (typeof recommendations)[number], completed = false) => {
    const date = completed ? today : rec.suggestedDate;
    const pendingMatch = tasks.find(task => task.title === rec.title && task.status !== "completed");
    if (completed && pendingMatch) {
      setTasks(prev => prev.map(task =>
        task.id === pendingMatch.id ? { ...task, date: today, status: "completed" } : task,
      ));
      toast.success("Action marked done", { description: `${rec.title} · ${today}` });
      return;
    }
    const existing = tasks.some(task =>
      task.title === rec.title &&
      task.date === date &&
      (completed ? task.status === "completed" : true),
    );
    if (existing) {
      toast.info(completed ? "This action is already logged as done." : "This action is already on the calendar.");
      return;
    }

    const task: Task = {
      id: `dashboard-${rec.id}-${Date.now()}`,
      title: rec.title,
      date,
      type: rec.taskType,
      area: rec.area,
      assignedTo: completed && staff[0] ? [staff[0].name] : [],
      status: completed ? "completed" : "pending",
      notes: rec.detail,
      priority: rec.taskPriority,
      recurrence: "none",
    };
    setTasks(prev => [...prev, task]);
    toast.success(completed ? "Action marked done" : "Action scheduled", {
      description: `${rec.title} · ${new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
    });
  };

  const saveNote = () => {
    if (!noteFor || !noteText.trim()) return;
    setSmartNotes(prev => [{
      id: `sn${Date.now()}`,
      content: noteText.trim(),
      date: today,
      category: noteFor.category === "chemical" ? "spray" : "maintenance",
      tags: noteFor.title.toLowerCase().split(/\s+/).filter(word => word.length > 4).slice(0, 4),
      area: noteFor.area,
      influencesRecs: true,
    }, ...prev]);
    toast.success("Smart Note saved", { description: `Linked to ${noteFor.title}` });
    setNoteText("");
    setNoteFor(null);
  };

  return (
    <section className="mb-4" data-tour="today-actions">
      <div className="flex items-end justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-primary" />
            <h2 className="text-lg font-bold">Today&apos;s Recommended Actions</h2>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Prioritized from live weather, course settings, maintenance history, and notes.
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <span className="rounded-full bg-muted px-2 py-1 text-[10px] text-muted-foreground">
              Weather: {weather.current ? `${weather.current.temp}°F · ${weather.current.humidity}% humidity` : "loading"}
            </span>
            <span className="rounded-full bg-muted px-2 py-1 text-[10px] text-muted-foreground">
              Moisture: {latestMoisture ? `${latestMoisture.value}% · ${latestMoisture.area}` : "no reading"}
            </span>
            <span className="rounded-full bg-muted px-2 py-1 text-[10px] text-muted-foreground">{turfLabel(greensGrass)}</span>
            <span className="rounded-full bg-muted px-2 py-1 text-[10px] text-muted-foreground">
              {smartNotes.filter(note => note.influencesRecs).length} learning notes
            </span>
          </div>
        </div>
        <span className="text-xs font-semibold text-muted-foreground">
          {actions.length} action{actions.length === 1 ? "" : "s"}
        </span>
      </div>

      {actions.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-5 flex items-center gap-3">
          <CheckCircle2 size={20} className="text-primary" />
          <div>
            <div className="text-sm font-semibold">No urgent actions right now</div>
            <p className="text-xs text-muted-foreground">Your current maintenance plan is on track.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {actions.map(rec => {
            const related = findRelatedNotes(smartNotes, `${rec.title} ${rec.reason}`, rec.area, 1);
            const scheduled = tasks.some(task => task.title === rec.title && task.status !== "completed");
            const completed = tasks.some(task => task.title === rec.title && task.date === today && task.status === "completed");
            return (
              <div key={rec.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-semibold uppercase tracking-wide text-primary">{rec.urgency}</span>
                    <h3 className="font-semibold text-sm mt-1">{rec.title}</h3>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{rec.reason}</p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {rec.basedOn.slice(0, 3).map((source, index) => (
                        <span key={`${source}-${index}`} className="rounded-md border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          {source}
                        </span>
                      ))}
                    </div>
                  </div>
                  <span className="rounded-full bg-muted px-2 py-1 text-xs capitalize text-muted-foreground">{rec.area}</span>
                </div>
                {related[0] && (
                  <div className="mt-3 rounded-lg bg-muted p-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <BookOpen size={12} />
                      Related note · {new Date(`${related[0].date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{related[0].content}</p>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 mt-3">
                  <Button size="sm" onClick={() => createTask(rec)} disabled={scheduled}>
                    <CalendarPlus size={14} />
                    {scheduled ? "Scheduled" : "Schedule"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => createTask(rec, true)} disabled={completed}>
                    <Check size={14} />
                    {completed ? "Done" : "Mark Done"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setNoteFor(rec)}>
                    <Plus size={14} />
                    Add note
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={Boolean(noteFor)} onOpenChange={open => !open && setNoteFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a Smart Note</DialogTitle>
            <DialogDescription>
              This note will be linked to {noteFor?.title} and used by future recommendations.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={noteText}
            onChange={event => setNoteText(event.target.value)}
            placeholder="What did you observe or change?"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNoteFor(null)}>Cancel</Button>
            <Button onClick={saveNote} disabled={!noteText.trim()}>Save note</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};

const QuickLogs = () => {
  const { setGreenSpeedLogs, setMoistureLogs, courseSettings } = useApp();
  const [kind, setKind] = useState<"speed" | "moisture" | null>(null);
  const [value, setValue] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");

  const save = () => {
    const reading = Number(value);
    if (!kind || !Number.isFinite(reading)) return;
    if (kind === "speed") {
      setGreenSpeedLogs(prev => [{
        id: `gs${Date.now()}`, date, value: reading, area: "All Greens",
        notes: note, direction: new Date().getHours() < 12 ? "am" : "pm",
      }, ...prev]);
      toast.success(`Green speed logged — ${reading.toFixed(1)} ft`, {
        description: `Target ${(Number.isFinite(courseSettings?.targetStimp) ? courseSettings.targetStimp : 10.5).toFixed(1)} ft · ${date}`,
      });
    } else {
      setMoistureLogs(prev => [{
        id: `ml${Date.now()}`, date, value: reading, area: "Greens", method: "TDR", notes: note,
      }, ...prev]);
      toast.success(`Moisture / humidity logged — ${reading}%`, { description: date });
    }
    setValue("");
    setNote("");
    setKind(null);
  };

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4" data-tour="quick-logs">
        <Button variant="outline" onClick={() => setKind("speed")}>
          <Gauge size={15} /> Log Green Speed
        </Button>
        <Button variant="outline" onClick={() => setKind("moisture")}>
          <Droplets size={15} /> Log Moisture / Humidity
        </Button>
      </div>
      <Dialog open={kind !== null} onOpenChange={open => !open && setKind(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{kind === "speed" ? "Log Green Speed" : "Log Moisture / Humidity"}</DialogTitle>
            <DialogDescription>Add a field reading to the course history.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="quick-log-value">{kind === "speed" ? "Reading (feet)" : "Reading (%)"}</Label>
              <Input
                id="quick-log-value"
                type="number"
                step={kind === "speed" ? "0.1" : "1"}
                value={value}
                onChange={event => setValue(event.target.value)}
                placeholder={kind === "speed" ? "10.5" : "28"}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-log-date">Date</Label>
              <Input id="quick-log-date" type="date" value={date} onChange={event => setDate(event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-log-note">Note (optional)</Label>
              <Textarea id="quick-log-note" value={note} onChange={event => setNote(event.target.value)} placeholder="Conditions, location, or follow-up…" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setKind(null)}>Cancel</Button>
            <Button onClick={save} disabled={!value || !date}>Save reading</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

// ── Smart Plan CTA ────────────────────────────────────────────────────────────

const SmartPlanCTA = () => {
  const { navigateTo, weather, grassConfig, courseSettings, tasks, events, weeklyRounds, smartNotes, moistureLogs, greenSpeedLogs, staff, annualBudget, budgetEntries } = useApp();
  const recs = useMemo(() =>
    computeRecommendations(grassConfig, weather, courseSettings, tasks, events, weeklyRounds, {
      smartNotes, moistureLogs, greenSpeedLogs, staffCount: staff.length, annualBudget,
      budgetSpent: budgetEntries.reduce((sum, entry) => sum + entry.amount, 0),
    }),
    [grassConfig, weather, courseSettings, tasks, events, weeklyRounds, smartNotes, moistureLogs, greenSpeedLogs, staff.length, annualBudget, budgetEntries]
  );
  const urgent = recs.filter(r => r.urgency === "urgent").length;
  const recommended = recs.filter(r => r.urgency === "recommended").length;

  return (
    <div className="rounded-2xl p-5 text-white relative overflow-hidden mb-4"
      style={{ background: "linear-gradient(135deg, #1c4428 0%, #228B22 60%, #2d9e2d 100%)" }}>
      <div className="absolute top-0 right-0 w-48 h-48 rounded-full opacity-10" style={{ background: "white", transform: "translate(30%, -30%)" }} />
      <div className="absolute bottom-0 left-0 w-32 h-32 rounded-full opacity-5" style={{ background: "white", transform: "translate(-20%, 40%)" }} />
      <div className="relative">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={16} className="opacity-80" />
              <span className="text-xs font-semibold uppercase tracking-widest opacity-80">AI-Powered Weekly Plan</span>
            </div>
            <h2 className="text-xl font-bold mb-1" style={{ fontFamily: "'Libre Baskerville', serif" }}>
              Generate Today's Smart Plan
            </h2>
            <p className="text-sm opacity-80 mb-4 leading-relaxed">
              Based on live weather, your grass types, and course conditions — get a full week of prioritized maintenance decisions in one tap.
            </p>
            <div className="flex gap-3 flex-wrap">
              {urgent > 0 && (
                <div className="flex items-center gap-1.5 bg-red-500/20 border border-red-400/30 rounded-full px-3 py-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-400" />
                  <span className="text-xs font-semibold text-red-200">{urgent} urgent action{urgent > 1 ? "s" : ""}</span>
                </div>
              )}
              {recommended > 0 && (
                <div className="flex items-center gap-1.5 bg-amber-500/20 border border-amber-400/30 rounded-full px-3 py-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span className="text-xs font-semibold text-amber-200">{recommended} recommended</span>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-2 mt-4">
          <button onClick={() => navigateTo("weeklyplan")}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all hover:scale-105"
            style={{ background: "rgba(255,255,255,0.95)", color: "#1c4428" }}>
            <ClipboardList size={15} />
            Generate Smart Plan
          </button>
          <button onClick={() => navigateTo("recommendations")}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm border border-white/30 hover:bg-white/10 transition-all">
            View Recommendations
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Weather card ──────────────────────────────────────────────────────────────

const WeatherCard = () => {
  const { weather } = useApp();
  const { current, loading, error, daily } = weather;
  const nowLocal = weather.utcOffsetSeconds == null ? "" : courseLocalStamp(new Date(), weather.utcOffsetSeconds).slice(0, 16);
  const frostMorning = predictFrostMornings({ hours: weather.delayHours ?? [], sunrises: weather.sunrises ?? [], nowLocal })[0];
  const rainDelay = predictRainDelay({ hours: weather.delayHours ?? [], nowLocal });

  if (loading) return (
    <div className="bg-card rounded-xl border border-border p-5 flex items-center justify-center h-48">
      <Loader2 size={24} className="animate-spin text-primary" />
    </div>
  );
  if (error || !current) return (
    <div className="bg-card rounded-xl border border-border p-5 flex items-center justify-center h-48">
      <div className="text-center"><AlertCircle size={20} className="mx-auto mb-2 text-destructive" /><p className="text-xs text-muted-foreground">Weather unavailable</p></div>
    </div>
  );

  return (
    <div className="bg-card rounded-xl border border-border p-5 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-24 h-24 rounded-full opacity-5" style={{ background: "#228B22", transform: "translate(20%, -30%)" }} />
      <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Live Conditions</div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="text-5xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>{current.temp}°</div>
          <div className="text-sm text-muted-foreground mt-1">{current.description}</div>
          <div className="text-xs text-muted-foreground">Feels {current.feelsLike}°F</div>
        </div>
        <WeatherIcon code={current.weatherCode} size={52} />
      </div>
      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border">
        {[
          { icon: Wind, label: "Wind", val: `${current.windSpeed} mph` },
          { icon: Droplets, label: "Humidity", val: `${current.humidity}%` },
          { icon: Thermometer, label: "Dew Pt", val: `${current.dewPoint}°` },
        ].map(({ icon: Icon, label, val }) => (
          <div key={label} className="text-center">
            <Icon size={13} className="mx-auto mb-0.5 text-muted-foreground" />
            <div className="text-[10px] text-muted-foreground">{label}</div>
            <div className="text-xs font-bold tabular-nums">{val}</div>
          </div>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {[
          { label: "Frost", val: frostMorning?.likelihood ?? "n/a", color: frostMorning?.likelihood === "likely" || frostMorning?.likelihood === "possible" ? "#2563eb" : "#16a34a" },
          { label: "Rain", val: rainDelay.status === "play" ? "Play on" : rainDelay.status === "cart-path" ? "Paths" : rainDelay.status === "closure" ? "Closure" : rainDelay.status === "lightning" ? "Lightning" : "n/a", color: rainDelay.status === "play" ? "#16a34a" : "#2980b9" },
          { label: "Soil Temp", val: current.soilTemp != null ? `${current.soilTemp}°F` : "—", color: "var(--muted-foreground)" },
        ].map(({ label, val, color }) => (
          <div key={label} className="rounded-lg px-2 py-1.5 text-center" style={{ background: color + "12" }}>
            <div className="text-[10px]" style={{ color }}>{label}</div>
            <div className="text-xs font-bold" style={{ color }}>{val}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── 7-Day forecast strip ──────────────────────────────────────────────────────

const ForecastStrip = () => {
  const { weather } = useApp();
  const { daily, loading } = weather;
  if (loading || !daily.length) return (
    <div className="bg-card rounded-xl border border-border p-4 flex items-center justify-center h-20">
      <Loader2 size={16} className="animate-spin text-muted-foreground" />
    </div>
  );
  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">7-Day Forecast</div>
      <div className="flex gap-1.5">
        {daily.map(({ day, hi, lo, rain, weatherCode }) => (
          <div key={day} className="flex-1 flex flex-col items-center gap-0.5 py-2 rounded-lg" style={{ background: "var(--muted)" }}>
            <div className="text-[10px] font-medium text-muted-foreground">{day.slice(0, 3)}</div>
            <WeatherIcon code={weatherCode ?? 0} size={14} />
            <div className="text-xs font-bold tabular-nums">{hi}°</div>
            <div className="text-[10px] text-muted-foreground">{lo}°</div>
            <div className="text-[10px]" style={{ color: rain > 40 ? "#2980b9" : "var(--muted-foreground)" }}>{rain}%</div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Alert strip ───────────────────────────────────────────────────────────────

const AlertStrip = () => {
  const { weather } = useApp();
  const { current, daily } = weather;
  if (!current) return null;
  const alerts: { color: string; text: string }[] = [];
  if ((daily[0]?.rain ?? 0) >= 60) alerts.push({ color: "#2980b9", text: `Rain chance today ${daily[0].rain}% — see the rain delay forecast` });
  if (current.humidity >= 78) alerts.push({ color: "#b5870c", text: `Disease pressure — Humidity ${current.humidity}%` });
  if (!alerts.length) return null;
  return (
    <div className="flex flex-wrap gap-2 mb-4">
      {alerts.map((a, i) => (
        <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border"
          style={{ background: a.color + "12", borderColor: a.color + "30", color: a.color }}>
          <AlertCircle size={13} />
          {a.text}
        </div>
      ))}
    </div>
  );
};

// ── Today's tasks ─────────────────────────────────────────────────────────────

const TasksCard = () => {
  const { tasks, setTasks } = useApp();
  const today = new Date().toISOString().slice(0, 10);
  const todayTasks = tasks.filter(t => t.date === today);
  const upcomingTasks = tasks
    .filter(task => task.status !== "completed" && (task.date ?? "") > today)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))
    .slice(0, 4);
  const done = todayTasks.filter(t => t.status === "completed").length;

  const toggle = (id: string) => setTasks(prev => prev.map(t => {
    if (t.id !== id) return t;
    const next: typeof t.status = t.status === "pending" ? "in-progress" : t.status === "in-progress" ? "completed" : "pending";
    return { ...t, status: next };
  }));

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Today's Tasks</div>
        <span className="text-xs px-2 py-0.5 rounded-full font-bold text-white" style={{ background: done === todayTasks.length && todayTasks.length > 0 ? "#16a34a" : "#228B22" }}>
          {done}/{todayTasks.length}
        </span>
      </div>
      {todayTasks.length === 0 && <p className="text-sm text-muted-foreground py-2">No tasks scheduled. Add tasks in Calendar.</p>}
      <div className="space-y-1.5">
        {todayTasks.map(task => (
          <button key={task.id} onClick={() => toggle(task.id)}
            className="w-full flex items-start gap-2.5 py-2.5 px-2 rounded-lg border-b border-border last:border-0 hover:bg-muted/40 transition-colors text-left">
            {task.status === "completed"
              ? <CheckCircle2 size={16} className="mt-0.5 flex-shrink-0" style={{ color: "#16a34a" }} />
              : task.status === "in-progress"
              ? <Clock size={16} className="mt-0.5 flex-shrink-0" style={{ color: "#f59e0b" }} />
              : <Circle size={16} className="mt-0.5 flex-shrink-0 text-muted-foreground" />}
            <div className="flex-1 min-w-0">
              <div className={`text-sm font-medium ${task.status === "completed" ? "line-through text-muted-foreground" : ""}`}>{task.title}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{task.assignedTo.join(", ") || "Unassigned"} · {task.area}</div>
            </div>
            <span className={`text-xs px-1.5 py-0.5 rounded font-medium flex-shrink-0 ${task.priority === "high" ? "bg-red-50 text-red-600" : task.priority === "medium" ? "bg-amber-50 text-amber-600" : "bg-gray-50 text-gray-500"}`}>
              {task.priority}
            </span>
          </button>
        ))}
      </div>
      {upcomingTasks.length > 0 && (
        <div className="mt-4 pt-3 border-t border-border">
          <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">Upcoming</div>
          <div className="space-y-2">
            {upcomingTasks.map(task => (
              <div key={task.id} className="flex items-start gap-2 rounded-lg bg-muted p-2.5">
                <CalendarPlus size={13} className="text-primary mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold truncate">{task.title}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {new Date(`${task.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                    {" · "}{task.assignedTo.join(", ") || "Unassigned"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ── Aerify & Verticut Advisor ─────────────────────────────────────────────────

const AerifyAdvisor = () => {
  const { tasks, setTasks, grassConfig, navigateTo, courseSettings, weather, events, weeklyRounds, smartNotes, moistureLogs, greenSpeedLogs, staff, annualBudget, budgetEntries } = useApp();
  const recs = useMemo(() =>
    computeRecommendations(grassConfig, weather, courseSettings, tasks, events, weeklyRounds, {
      smartNotes, moistureLogs, greenSpeedLogs, staffCount: staff.length, annualBudget,
      budgetSpent: budgetEntries.reduce((sum, entry) => sum + entry.amount, 0),
    }),
    [grassConfig, weather, courseSettings, tasks, events, weeklyRounds, smartNotes, moistureLogs, greenSpeedLogs, staff.length, annualBudget, budgetEntries]
  );
  const aerifyRec = recs.find(r => r.id === "aerify-greens");
  const verticutRec = recs.find(r => r.id === "verticut-greens");
  const verticutFwRec = recs.find(r => r.id === "verticut-fairways");

  const items = [aerifyRec, verticutRec, verticutFwRec].filter(Boolean);
  if (!items.length) {
    const greensGrass = grassConfig.find(config => (config?.area ?? "").toLowerCase() === "greens")?.grassType ?? "";
    const greensTurf = turfProfile(greensGrass);
    const soilTemp = weather.current?.soilTemp;
    const month = new Date().getMonth();
    const timing = !greensTurf.resolved
      ? `Choose a greens grass in Settings so aerification follows that species. Soil temperature: ${soilTemp != null ? `${soilTemp}°F` : "unavailable"}.`
      : !greensTurf.summerCore && month >= 5 && month <= 7
      ? `${greensTurf.label} is not core-aerified in summer. Plan hollow tines for early fall, and use solid tines only if the soil is hot.`
      : `No aerification or verticut is due for ${greensTurf.label} in the current growth window. Soil temperature: ${soilTemp != null ? `${soilTemp}°F` : "unavailable"}.`;
    return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Shovel size={14} className="text-primary" />
          <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Aerify / Verticut Timing</div>
        </div>
        <Button size="sm" variant="ghost" onClick={() => navigateTo("recommendations")}>Review plan</Button>
      </div>
      <div className="flex items-start gap-2 py-2">
        <CheckCircle2 size={16} className="text-primary mt-0.5" />
        <div>
          <p className="text-sm font-medium">No disruptive practice recommended today</p>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{timing}</p>
          <p className="text-[10px] text-muted-foreground mt-2">{turfLabel(greensGrass)} · {courseSettings.soilType?.replace("-", " ") ?? "soil not set"} · live forecast</p>
        </div>
      </div>
    </div>
  );
  }

  const urgencyColor = { urgent: "#dc2626", recommended: "#f59e0b", upcoming: "#2980b9" };
  const schedule = (rec: NonNullable<typeof aerifyRec>) => {
    if (tasks.some(task => task.title === rec.title && task.status !== "completed")) {
      toast.info("This seasonal practice is already scheduled.");
      return;
    }
    setTasks(prev => [...prev, {
      id: `seasonal-${rec.id}-${Date.now()}`,
      title: rec.title,
      date: rec.suggestedDate,
      type: rec.taskType,
      area: rec.area,
      assignedTo: [],
      status: "pending",
      notes: rec.detail,
      priority: rec.taskPriority,
      recurrence: "none",
    }]);
    toast.success("Seasonal practice scheduled", {
      description: `${rec.title} · ${rec.suggestedDate}`,
    });
  };

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Shovel size={14} style={{ color: "#228B22" }} />
          <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Aerify / Verticut Advisor</div>
        </div>
        <button onClick={() => navigateTo("recommendations")} className="text-xs" style={{ color: "var(--primary)" }}>Details →</button>
      </div>
      <div className="space-y-2">
        {items.map((rec, i) => {
          const color = urgencyColor[rec!.urgency];
          return (
            <div key={i} className="flex items-start gap-3 p-2.5 rounded-lg border"
              style={{ borderColor: color + "30", background: color + "08" }}>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold">{rec!.title}</div>
                <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  Consider {rec!.title.toLowerCase()} on{" "}
                  {new Date(`${rec!.suggestedDate}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  {" "}because {rec!.reason.charAt(0).toLowerCase() + rec!.reason.slice(1)}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={() => schedule(rec!)}
                  disabled={tasks.some(task => task.title === rec!.title && task.status !== "completed")}>
                  <CalendarPlus size={13} />
                  {tasks.some(task => task.title === rec!.title && task.status !== "completed") ? "Scheduled" : "Schedule"}
                </Button>
              </div>
              <span className="text-xs font-bold uppercase px-1.5 py-0.5 rounded flex-shrink-0" style={{ color, background: color + "15" }}>
                {rec!.urgency}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ── Stimp + Green Speed status ────────────────────────────────────────────────

const StimpStatusCard = () => {
  const { courseSettings, greenSpeedLogs, tasks, weather, navigateTo } = useApp();
  const cs = courseSettings ?? { targetStimp: 10.5, playVolume: "medium", mowingHeightGreens: 7, rollingFrequency: "every-other" };
  const estimated = computeEstimatedStimp(cs, weather, tasks);
  const lastLog = greenSpeedLogs[0];
  const actual = lastLog?.value ?? null;
  const target = Number.isFinite(cs.targetStimp) ? cs.targetStimp : 10.5;
  const diff = actual != null ? actual - target : estimated - target;
  const display = actual ?? estimated;

  const TrendIcon = diff > 0.2 ? TrendingUp : diff < -0.2 ? TrendingDown : Minus;
  const trendColor = diff > 0.2 ? "#16a34a" : diff < -0.2 ? "#dc2626" : "#64748b";

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Gauge size={14} style={{ color: "#228B22" }} />
          <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Green Speed
          </div>
        </div>
        <button onClick={() => navigateTo("notes")} className="text-xs" style={{ color: "var(--primary)" }}>Log reading →</button>
      </div>
      <div className="flex items-end gap-3 mb-3">
        <div>
          <div className="text-4xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: trendColor }}>
            {display.toFixed(1)}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">{actual ? `Last reading${lastLog.date ? ` · ${lastLog.date.slice(5)}` : ""}` : "Est. based on settings"}</div>
        </div>
        <div className="flex flex-col items-center pb-1">
          <TrendIcon size={20} style={{ color: trendColor }} />
          <div className="text-xs font-semibold" style={{ color: trendColor }}>
            {Math.abs(diff) < 0.2 ? "On target" : diff > 0 ? `+${diff.toFixed(1)} over` : `${diff.toFixed(1)} under`}
          </div>
        </div>
      </div>
      <div className="relative h-2 rounded-full overflow-hidden mb-1" style={{ background: "var(--muted)" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (display / 13) * 100)}%`, background: trendColor }} />
        <div className="absolute top-0 h-full w-0.5 bg-foreground/20" style={{ left: `${(target / 13) * 100}%` }} />
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>Target: {target} ft</span>
        <span>{cs.mowingHeightGreens}/32" height · {cs.rollingFrequency.replace(/-/g, " ")} rolling</span>
      </div>
    </div>
  );
};

// ── Moisture status ───────────────────────────────────────────────────────────

const MoistureCard = () => {
  const { moistureLogs, navigateTo } = useApp();
  const recent = moistureLogs.slice(0, 4);

  const avgMoisture = recent.length > 0
    ? Math.round(recent.reduce((s, l) => s + l.value, 0) / recent.length)
    : null;

  const alertLevel = avgMoisture != null
    ? avgMoisture < 22 ? "dry" : avgMoisture > 38 ? "wet" : "good"
    : "none";

  const alertColors = { dry: "#b5870c", wet: "#2980b9", good: "#16a34a", none: "var(--muted-foreground)" };
  const alertLabels = { dry: "⚠ Dry — consider irrigation", wet: "💧 Wet — disease risk elevated", good: "✓ Optimal moisture levels", none: "No readings logged" };

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Droplets size={14} style={{ color: "#2980b9" }} />
          <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Soil Moisture</div>
        </div>
        <button onClick={() => navigateTo("notes")} className="text-xs" style={{ color: "var(--primary)" }}>Log →</button>
      </div>
      {avgMoisture != null ? (
        <>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-3xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>{avgMoisture}%</span>
            <span className="text-xs text-muted-foreground">avg · last {recent.length} readings</span>
          </div>
          <div className="text-xs font-medium mb-3" style={{ color: alertColors[alertLevel] }}>
            {alertLabels[alertLevel]}
          </div>
          <div className="space-y-1.5">
            {recent.slice(0, 3).map(log => (
              <div key={log.id} className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{log.area} · {log.date.slice(5)}</span>
                <span className="font-semibold tabular-nums" style={{ color: log.value < 22 ? "#b5870c" : log.value > 38 ? "#2980b9" : "#16a34a" }}>{log.value}%</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="py-4 text-center">
          <Droplets size={24} className="mx-auto mb-2 text-muted-foreground opacity-40" />
          <p className="text-sm text-muted-foreground">No moisture readings yet.</p>
          <p className="text-xs text-muted-foreground mt-1">Use the ✨ button or Smart Notes to log readings.</p>
        </div>
      )}
    </div>
  );
};

// ── Recent Smart Notes ────────────────────────────────────────────────────────

const RecentNotesCard = () => {
  const { smartNotes, navigateTo } = useApp();
  const recent = smartNotes.slice(0, 3);
  const catColors: Record<SmartNote["category"], string> = {
    disease: "#dc2626", spray: "#8e44ad", conditions: "#2980b9", maintenance: "#228B22", general: "#64748b",
  };

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <StickyNote size={14} style={{ color: "#8e44ad" }} />
          <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Smart Notes</div>
        </div>
        <button onClick={() => navigateTo("notes")} className="text-xs" style={{ color: "var(--primary)" }}>View all →</button>
      </div>
      {recent.length === 0
        ? <p className="text-sm text-muted-foreground py-2">No notes yet. Use the ✨ button to add your first observation.</p>
        : <div className="space-y-2">
          {recent.map(note => (
            <div key={note.id} className="p-2.5 rounded-lg border border-border">
              <div className="flex items-center gap-1.5 mb-1">
                <span className="text-xs font-semibold capitalize px-1.5 py-0.5 rounded-full" style={{ background: catColors[note.category] + "15", color: catColors[note.category] }}>{note.category}</span>
                <span className="text-xs text-muted-foreground">{note.date.slice(5)}</span>
              </div>
              <p className="text-xs leading-relaxed line-clamp-2">{note.content}</p>
            </div>
          ))}
        </div>}
    </div>
  );
};

// ── Budget snapshot ───────────────────────────────────────────────────────────

const BudgetCard = () => {
  const { annualBudget, budgetEntries } = useApp();
  const spent = budgetEntries.reduce((s, e) => s + e.amount, 0);
  const pct = annualBudget > 0 ? Math.round((spent / annualBudget) * 100) : 0;
  const remaining = annualBudget - spent;
  const overWarning = pct > 85;

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Budget Snapshot</div>
        <DollarSign size={14} className="text-muted-foreground" />
      </div>
      <div className="flex gap-4 mb-3">
        <div><div className="text-xs text-muted-foreground">Annual</div><div className="text-base font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>${annualBudget.toLocaleString()}</div></div>
        <div><div className="text-xs text-muted-foreground">Spent</div><div className="text-base font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: overWarning ? "#dc2626" : "inherit" }}>${spent.toLocaleString()}</div></div>
        <div><div className="text-xs text-muted-foreground">Left</div><div className="text-base font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: "#16a34a" }}>${remaining.toLocaleString()}</div></div>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--muted)" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: overWarning ? "#dc2626" : "#228B22" }} />
      </div>
      <div className="flex justify-between mt-1">
        <span className="text-xs text-muted-foreground">{pct}% used</span>
        {overWarning && <span className="text-xs font-semibold text-red-600">⚠ Near limit</span>}
      </div>
    </div>
  );
};

// ── Notices ───────────────────────────────────────────────────────────────────

const NoticesCard = () => {
  const { notices, setNotices } = useApp();
  const active = notices.filter(n => n.active);
  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Active Notices</div>
        <Bell size={14} className="text-muted-foreground" />
      </div>
      {active.length === 0 && <p className="text-sm text-muted-foreground">No active notices.</p>}
      <div className="space-y-1.5">
        {active.map(n => (
          <div key={n.id} className="flex items-start gap-2 p-2.5 rounded-lg" style={{ background: "var(--muted)" }}>
            <span className="text-sm">{n.type === "cart" ? "🚗" : n.type === "warning" ? "⚠️" : "📋"}</span>
            <p className="text-sm flex-1 leading-relaxed">{n.text}</p>
            <button onClick={() => setNotices(prev => prev.map(x => x.id === n.id ? { ...x, active: false } : x))}
              className="text-xs text-muted-foreground hover:text-foreground flex-shrink-0">✕</button>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Main export ───────────────────────────────────────────────────────────────

export function DashboardPage() {
  const { navigateTo, accountName, accountCourse } = useApp();
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = accountName?.split(" ")[0] ?? "";

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 pb-28 lg:pb-8">
      <div className="mb-4">
        <h1 className="text-2xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          {greeting}{firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          {now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          {accountCourse ? ` — ${accountCourse}` : ""}
        </p>
      </div>

      <AlertStrip />
      <TodayRecommendedActions />
      <QuickLogs />
      <SmartPlanCTA />

      {/* Top row: Weather + Forecast + Tasks */}
      <div className="mb-4">
        <DelayOutlook />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <WeatherCard />
        <div className="lg:col-span-2 flex flex-col gap-4">
          <ForecastStrip />
          <TasksCard />
        </div>
      </div>

      {/* Middle row: Aerify Advisor + Stimp + Moisture */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
        <div className="md:col-span-2 lg:col-span-1">
          <AerifyAdvisor />
        </div>
        <StimpStatusCard />
        <MoistureCard />
      </div>

      {/* Bottom row: Notes + Budget + Notices */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <RecentNotesCard />
        <BudgetCard />
        <NoticesCard />
      </div>
    </div>
  );
}
