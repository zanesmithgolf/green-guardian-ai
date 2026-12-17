import React, { useState, useMemo } from "react";
import {
  BookOpen, Plus, X, Sparkles, Gauge, Droplets, TrendingUp, TrendingDown,
  Minus, Tag, Filter, Trash2, BarChart2, StickyNote, ChevronDown, ChevronUp,
} from "lucide-react";
import { useApp, SmartNote, GreenSpeedLog, MoistureLog, extractNoteTags } from "../App";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { toast } from "sonner";

// ── Category config ───────────────────────────────────────────────────────────

const CAT_CONFIG: Record<SmartNote["category"], { color: string; label: string; emoji: string }> = {
  disease:     { color: "#dc2626", label: "Disease/Pest", emoji: "🦠" },
  spray:       { color: "#8e44ad", label: "Spray Applied", emoji: "💨" },
  conditions:  { color: "#2980b9", label: "Conditions",   emoji: "🌤" },
  maintenance: { color: "#228B22", label: "Maintenance",  emoji: "🔧" },
  general:     { color: "#64748b", label: "General",      emoji: "📝" },
};

// ── AI Insights engine ────────────────────────────────────────────────────────

function noteTags(note: { tags?: string[] | null }): string[] {
  return Array.isArray(note?.tags) ? note.tags : [];
}

function noteDate(note: { date?: string | null }): string {
  return typeof note?.date === "string" ? note.date : "";
}

function readingText(value: unknown): string {
  return typeof value === "number" && Number.isFinite(value) ? value.toFixed(1) : "—";
}

function deriveInsights(notes: SmartNote[], speedLogs: GreenSpeedLog[], moistureLogs: MoistureLog[], targetStimp: number): {
  id: string; title: string; detail: string; icon: string; color: string;
}[] {
  const insights: { id: string; title: string; detail: string; icon: string; color: string }[] = [];

  // Disease notes → chemical recommendation
  const diseaseNotes = notes.filter(n => n.category === "disease" && n.influencesRecs);
  if (diseaseNotes.length > 0) {
    const latest = diseaseNotes[0];
    const tags = noteTags(latest);
    if (tags.includes("dollar spot")) {
      insights.push({
        id: "ds-insight", icon: "🦠", color: "#b5870c",
        title: "Dollar Spot noted — fungicide recommended",
        detail: `Your note from ${noteDate(latest).slice(5)} mentions dollar spot. The recommendations page uses that note plus the Smith-Kerns model (5-day mean temperature and humidity, action level 20%). A humidity reading by itself is not the model.`,
      });
    }
    if (tags.includes("brown patch")) {
      insights.push({
        id: "bp-insight", icon: "🦠", color: "#8e44ad",
        title: "Brown Patch risk flagged in your notes",
        detail: `Noted on ${noteDate(latest).slice(5)}. Brown patch pressure on cool-season turf is judged from night lows at or above about 68°F with humidity near 90%, not from the afternoon temperature. Ease off nitrogen until the night-temperature window closes.`,
      });
    }
    if (diseaseNotes.length > 0 && !insights.find(i => i.id.includes("insight"))) {
      insights.push({
        id: "disease-general", icon: "💊", color: "#dc2626",
        title: `${diseaseNotes.length} disease observation${diseaseNotes.length > 1 ? "s" : ""} influencing recommendations`,
        detail: `Notes logged on ${diseaseNotes.map(n => noteDate(n).slice(5)).join(", ")} are factored into your chemical prescription timing and urgency ratings.`,
      });
    }
  }

  // Verticut notes → recommendation boost
  const verticutNotes = notes.filter(n => noteTags(n).includes("verticut") && n.influencesRecs);
  if (verticutNotes.length > 0) {
    insights.push({
      id: "vc-insight", icon: "✂️", color: "#228B22",
      title: "Verticut overdue — flagged from your notes",
      detail: `Your note from ${noteDate(verticutNotes[0]).slice(5)} mentions grain or verticutting. The recommendations page raises verticutting only when that grass is growing hard enough to recover. Heat stress and dormancy still block the pass.`,
    });
  }

  // Stimp notes → green speed insight
  const stimpNotes = notes.filter(n => noteTags(n).includes("stimpmeter") || noteTags(n).includes("green speed"));
  if (stimpNotes.length > 0 || speedLogs.length > 1) {
    const trend = speedLogs.length > 1
      ? speedLogs[0].value - speedLogs[speedLogs.length - 1].value
      : 0;
    insights.push({
      id: "stimp-insight", icon: "📏", color: "#1c4428",
      title: `Green speed ${trend > 0.3 ? "trending faster" : trend < -0.3 ? "trending slower" : "stable"}`,
      detail: speedLogs.length > 1
        ? `Last ${speedLogs.length} readings: ${speedLogs.slice(0, 3).map(l => readingText(l.value)).join(" → ")} ft (target: ${targetStimp} ft). ${trend > 0.3 ? "Continue current program." : trend < -0.3 ? "Consider lowering mow height or increasing rolling frequency." : "Holding steady — good."}`
        : `Your notes mention green speed targets. Log Stimpmeter readings with the ✨ button for trend tracking.`,
    });
  }

  // Moisture notes → irrigation insight
  const moistureNotes = notes.filter(n => n.category === "conditions" && (noteTags(n).includes("moisture") || noteTags(n).includes("dry") || noteTags(n).includes("wet")));
  if (moistureNotes.length > 0 || moistureLogs.length > 0) {
    const recentMoist = moistureLogs.slice(0, 3);
    const avg = recentMoist.length > 0 ? recentMoist.reduce((s, l) => s + (typeof l.value === "number" && Number.isFinite(l.value) ? l.value : 0), 0) / recentMoist.length : null;
    if (avg !== null) {
      insights.push({
        id: "moist-insight", icon: "💧", color: "#2980b9",
        title: avg < 22 ? "Soil trending dry — irrigation check recommended" : avg > 38 ? "Soil trending wet — disease risk window open" : "Soil moisture in good range",
        detail: `Average of last ${recentMoist.length} readings: ${avg.toFixed(0)}%. ${avg < 22 ? "Consider scheduling hand-watering of dry spots before next hot day." : avg > 38 ? "Elevated disease pressure likely. Favor morning mowing to reduce surface wetness duration." : "Maintain current irrigation program."}`,
      });
    }
  }

  // Spray notes → reapplication reminder
  const sprayNotes = notes.filter(n => n.category === "spray" && n.influencesRecs);
  if (sprayNotes.length > 0) {
    const latest = sprayNotes[0];
    const daysSince = Math.floor((Date.now() - new Date(`${noteDate(latest)}T12:00:00`).getTime()) / 86400000);
    if (Number.isFinite(daysSince) && daysSince >= 12 && noteTags(latest).includes("fungicide")) {
      insights.push({
        id: "spray-insight", icon: "⏰", color: "#8e44ad",
        title: `${daysSince}d since last fungicide — reapplication window approaching`,
        detail: `Your spray log from ${noteDate(latest).slice(5)} noted a fungicide application. Most systemic fungicides require reapplication every 14–21 days. Review your active prescriptions.`,
      });
    }
  }

  return insights;
}

// ── Sparkline chart ───────────────────────────────────────────────────────────

function MiniSpeedChart({ logs, target }: { logs: GreenSpeedLog[]; target: number }) {
  if (logs.length < 2) return null;
  const data = [...logs].reverse().map(l => ({ date: (l.date ?? "").slice(5), value: typeof l.value === "number" && Number.isFinite(l.value) ? l.value : 0 }));
  return (
    <div className="h-28">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="speedGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#228B22" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#228B22" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis dataKey="date" tick={{ fontSize: 9 }} />
          <YAxis domain={[Math.min(target - 1.5, Math.min(...data.map(d => d.value)) - 0.5), Math.max(target + 1.5, Math.max(...data.map(d => d.value)) + 0.5)]} tick={{ fontSize: 9 }} />
          <Tooltip contentStyle={{ fontSize: 11 }} formatter={(v: any) => [`${v} ft`, "Speed"]} />
          <ReferenceLine y={target} stroke="#228B22" strokeDasharray="4 2" strokeWidth={1.5} label={{ value: `Target ${target}`, fontSize: 9, fill: "#228B22" }} />
          <Area type="monotone" dataKey="value" stroke="#228B22" strokeWidth={2} fill="url(#speedGrad)" dot={{ r: 3, fill: "#228B22" }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function MiniMoistureChart({ logs }: { logs: MoistureLog[] }) {
  if (logs.length < 2) return null;
  const data = [...logs].reverse().map(l => ({ date: (l.date ?? "").slice(5), value: typeof l.value === "number" && Number.isFinite(l.value) ? l.value : 0, area: l.area }));
  return (
    <div className="h-28">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="moistGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2980b9" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#2980b9" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis dataKey="date" tick={{ fontSize: 9 }} />
          <YAxis domain={[0, 60]} tick={{ fontSize: 9 }} />
          <Tooltip contentStyle={{ fontSize: 11 }} formatter={(v: any, _: any, { payload }: any) => [`${v}% (${payload?.area})`, "Moisture"]} />
          <ReferenceLine y={22} stroke="#b5870c" strokeDasharray="3 2" strokeWidth={1} />
          <ReferenceLine y={38} stroke="#2980b9" strokeDasharray="3 2" strokeWidth={1} />
          <Area type="monotone" dataKey="value" stroke="#2980b9" strokeWidth={2} fill="url(#moistGrad)" dot={{ r: 3, fill: "#2980b9" }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function NotesPage() {
  const { smartNotes, setSmartNotes, greenSpeedLogs, setGreenSpeedLogs, moistureLogs, setMoistureLogs, courseSettings } = useApp();
  const target = courseSettings?.targetStimp ?? 10.5;

  const [activeTab, setActiveTab] = useState<"notes" | "greenspeed" | "moisture">("notes");
  const [filterCategory, setFilterCategory] = useState<SmartNote["category"] | "all">("all");
  const [showAddNote, setShowAddNote] = useState(false);
  const [noteContent, setNoteContent] = useState("");
  const [noteCategory, setNoteCategory] = useState<SmartNote["category"]>("general");
  const [noteArea, setNoteArea] = useState("greens");
  const [expandedNote, setExpandedNote] = useState<string | null>(null);

  const [showSpeedLog, setShowSpeedLog] = useState(false);
  const [speedVal, setSpeedVal] = useState("");
  const [speedDate, setSpeedDate] = useState(new Date().toISOString().slice(0, 10));
  const [speedArea, setSpeedArea] = useState("All Greens");
  const [speedDir, setSpeedDir] = useState<"am" | "pm">("am");
  const [speedNotes, setSpeedNotes] = useState("");

  const [showMoistLog, setShowMoistLog] = useState(false);
  const [moistVal, setMoistVal] = useState("");
  const [moistDate, setMoistDate] = useState(new Date().toISOString().slice(0, 10));
  const [humidityVal, setHumidityVal] = useState("");
  const [moistArea, setMoistArea] = useState("Greens");
  const [moistMethod, setMoistMethod] = useState<MoistureLog["method"]>("TDR");
  const [moistNotes, setMoistNotes] = useState("");

  const today = new Date().toISOString().slice(0, 10);

  const filteredNotes = useMemo(() =>
    filterCategory === "all" ? smartNotes : smartNotes.filter(n => n.category === filterCategory),
    [smartNotes, filterCategory]
  );

  const insights = useMemo(() =>
    deriveInsights(smartNotes, greenSpeedLogs, moistureLogs, target),
    [smartNotes, greenSpeedLogs, moistureLogs, target]
  );

  const saveNote = () => {
    if (!noteContent.trim()) return;
    const tags = extractNoteTags(noteContent);
    setSmartNotes(prev => [{
      id: `sn${Date.now()}`, content: noteContent, date: today,
      category: noteCategory, tags, area: noteArea, influencesRecs: tags.length > 0,
    }, ...prev]);
    setNoteContent(""); setShowAddNote(false);
    if (tags.length > 0) {
      toast.success("Note saved — AI learning updated", {
        description: `Detected: ${tags.slice(0, 3).join(", ")} · Influences recommendations`,
      });
    } else {
      toast.success("Note saved");
    }
  };

  const saveSpeedLog = () => {
    if (!speedVal) return;
    setGreenSpeedLogs(prev => [{
      id: `gs${Date.now()}`, date: speedDate, value: parseFloat(speedVal),
      area: speedArea, notes: speedNotes, direction: speedDir,
    }, ...prev]);
    setSpeedVal(""); setSpeedNotes(""); setShowSpeedLog(false);
    toast.success(`Green speed logged — ${speedVal} ft`, { description: `${speedArea} · ${speedDir.toUpperCase()} reading` });
  };

  const saveMoistLog = () => {
    if (!moistVal) return;
    setMoistureLogs(prev => [{
      id: `ml${Date.now()}`, date: moistDate, value: parseFloat(moistVal),
      area: moistArea, method: moistMethod, notes: moistNotes,
      humidity: humidityVal ? parseFloat(humidityVal) : undefined,
    }, ...prev]);
    setMoistVal(""); setHumidityVal(""); setMoistNotes(""); setShowMoistLog(false);
    toast.success(`Moisture logged — ${moistVal}%`, { description: `${moistArea} · ${humidityVal ? `${humidityVal}% humidity · ` : ""}${moistMethod}` });
  };

  const deleteNote = (id: string) => setSmartNotes(prev => prev.filter(n => n.id !== id));
  const deleteSpeedLog = (id: string) => setGreenSpeedLogs(prev => prev.filter(l => l.id !== id));
  const deleteMoistLog = (id: string) => setMoistureLogs(prev => prev.filter(l => l.id !== id));

  const latestSpeed = greenSpeedLogs[0];
  const latestMoist = moistureLogs[0];

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-28 lg:pb-8">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Smart Notes & Logs</h1>
          <p className="text-muted-foreground text-sm mt-0.5">AI-powered observations, green speed, and moisture tracking</p>
        </div>
        <BookOpen size={20} className="text-muted-foreground" />
      </div>

      {/* Quick stats bar */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <button onClick={() => setActiveTab("notes")}
          className={`rounded-xl border p-3 text-center transition-all ${activeTab === "notes" ? "border-primary bg-green-50" : "border-border bg-card hover:bg-muted/50"}`}>
          <div className="text-xl font-bold tabular-nums" style={{ color: activeTab === "notes" ? "var(--primary)" : "inherit" }}>{smartNotes.length}</div>
          <div className="text-xs text-muted-foreground">Smart Notes</div>
        </button>
        <button onClick={() => setActiveTab("greenspeed")}
          className={`rounded-xl border p-3 text-center transition-all ${activeTab === "greenspeed" ? "border-primary bg-green-50" : "border-border bg-card hover:bg-muted/50"}`}>
          <div className="text-xl font-bold tabular-nums" style={{ color: activeTab === "greenspeed" ? "var(--primary)" : "inherit" }}>
            {latestSpeed ? `${readingText(latestSpeed.value)} ft` : "—"}
          </div>
          <div className="text-xs text-muted-foreground">Last Speed</div>
        </button>
        <button onClick={() => setActiveTab("moisture")}
          className={`rounded-xl border p-3 text-center transition-all ${activeTab === "moisture" ? "border-primary bg-green-50" : "border-border bg-card hover:bg-muted/50"}`}>
          <div className="text-xl font-bold tabular-nums" style={{ color: activeTab === "moisture" ? "var(--primary)" : "inherit" }}>
            {latestMoist ? `${latestMoist.value}%` : "—"}
          </div>
          <div className="text-xs text-muted-foreground">Last Moisture</div>
        </button>
      </div>

      {/* AI Insights panel */}
      {insights.length > 0 && (
        <div className="bg-card border border-border rounded-2xl p-4 mb-5">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles size={16} style={{ color: "#228B22" }} />
            <h2 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>AI Insights from Your Notes</h2>
          </div>
          <div className="space-y-3">
            {insights.map(insight => (
              <div key={insight.id} className="flex items-start gap-3 p-3 rounded-xl border"
                style={{ borderColor: insight.color + "30", background: insight.color + "06" }}>
                <span className="text-lg flex-shrink-0">{insight.icon}</span>
                <div>
                  <div className="text-sm font-semibold" style={{ color: insight.color }}>{insight.title}</div>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{insight.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* NOTES TAB */}
      {activeTab === "notes" && (
        <div>
          {/* Add note */}
          {!showAddNote ? (
            <button onClick={() => setShowAddNote(true)}
              className="w-full flex items-center gap-3 p-4 rounded-xl border border-dashed border-border bg-card hover:bg-muted/50 transition-colors mb-4 text-muted-foreground">
              <Plus size={18} />
              <span className="text-sm font-medium">Add observation note…</span>
            </button>
          ) : (
            <div className="bg-card rounded-xl border border-border p-4 mb-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold">New Smart Note</span>
                <button onClick={() => setShowAddNote(false)}><X size={16} /></button>
              </div>
              <textarea value={noteContent} onChange={e => setNoteContent(e.target.value)} rows={3}
                placeholder="What did you observe? Disease? Spray application? Conditions? Green speed?"
                autoFocus
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 mb-2" />
              {noteContent && (() => {
                const tags = extractNoteTags(noteContent);
                return tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1 mb-2">
                    <span className="text-xs text-muted-foreground">Auto-tagged:</span>
                    {tags.map(t => <span key={t} className="text-xs px-1.5 py-0.5 rounded-full" style={{ background: "#228B2215", color: "#228B22" }}>{t}</span>)}
                  </div>
                ) : <p className="text-xs text-muted-foreground mb-2">Tip: mention disease names, products, or conditions for AI matching</p>;
              })()}
              <div className="flex gap-2 mb-3">
                <select value={noteCategory} onChange={e => setNoteCategory(e.target.value as SmartNote["category"])}
                  className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                  {Object.entries(CAT_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}
                </select>
                <select value={noteArea} onChange={e => setNoteArea(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                  {["greens", "fairways", "tees", "rough", "bunkers", "all"].map(a => (
                    <option key={a} value={a}>{a.charAt(0).toUpperCase() + a.slice(1)}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowAddNote(false)} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted">Cancel</button>
                <button onClick={saveNote} disabled={!noteContent.trim()}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
                  style={{ background: "var(--primary)" }}>Save Note</button>
              </div>
            </div>
          )}

          {/* Category filters */}
          <div className="flex gap-1.5 flex-wrap mb-4">
            <button onClick={() => setFilterCategory("all")}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${filterCategory === "all" ? "bg-foreground text-background border-transparent" : "border-border bg-card text-muted-foreground hover:bg-muted"}`}>
              All ({smartNotes.length})
            </button>
            {Object.entries(CAT_CONFIG).map(([k, v]) => {
              const count = smartNotes.filter(n => n.category === k).length;
              if (count === 0) return null;
              return (
                <button key={k} onClick={() => setFilterCategory(k as SmartNote["category"])}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${filterCategory === k ? "text-white border-transparent" : "border-border bg-card text-muted-foreground hover:bg-muted"}`}
                  style={filterCategory === k ? { background: v.color } : {}}>
                  {v.emoji} {v.label} ({count})
                </button>
              );
            })}
          </div>

          {/* Notes list */}
          {filteredNotes.length === 0
            ? <div className="text-center py-12 text-muted-foreground">
              <StickyNote size={32} className="mx-auto mb-3 opacity-30" />
              <p>No notes yet. Add observations about disease, spray applications, and course conditions.</p>
              <p className="text-xs mt-1">The AI uses your notes to personalize recommendations.</p>
            </div>
            : <div className="space-y-2">
              {filteredNotes.map(note => {
                const cat = CAT_CONFIG[note.category];
                const isExpanded = expandedNote === note.id;
                return (
                  <div key={note.id} className="bg-card rounded-xl border border-border overflow-hidden">
                    <button className="w-full flex items-start gap-3 p-4 text-left hover:bg-muted/30 transition-colors"
                      onClick={() => setExpandedNote(isExpanded ? null : note.id)}>
                      <span className="text-base flex-shrink-0 mt-0.5">{cat.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full" style={{ background: cat.color + "15", color: cat.color }}>{cat.label}</span>
                          <span className="text-xs text-muted-foreground">{note.date} · {note.area}</span>
                          {note.influencesRecs && (
                            <span className="text-xs px-1.5 py-0.5 rounded-full flex items-center gap-0.5" style={{ background: "#228B2215", color: "#228B22" }}>
                              <Sparkles size={9} /> influences AI
                            </span>
                          )}
                        </div>
                        <p className={`text-sm leading-relaxed ${isExpanded ? "" : "line-clamp-2"}`}>{note.content}</p>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button onClick={e => { e.stopPropagation(); deleteNote(note.id); }}
                          className="p-1 rounded hover:bg-red-50 hover:text-red-500 text-muted-foreground transition-colors">
                          <Trash2 size={12} />
                        </button>
                        {isExpanded ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
                      </div>
                    </button>
                    {isExpanded && noteTags(note).length > 0 && (
                      <div className="px-4 pb-3 flex flex-wrap gap-1">
                        {noteTags(note).map(t => (
                          <span key={t} className="text-xs px-1.5 py-0.5 rounded-full border border-border bg-muted">{t}</span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>}
        </div>
      )}

      {/* GREEN SPEED TAB */}
      {activeTab === "greenspeed" && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Green Speed Log</h2>
            <button onClick={() => setShowSpeedLog(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-white"
              style={{ background: "var(--primary)" }}>
              <Plus size={14} /> Log Reading
            </button>
          </div>

          {/* Target + trend summary */}
          <div className="bg-card rounded-xl border border-border p-4 mb-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">Stimpmeter Target</div>
                <div className="text-3xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>{target} ft</div>
              </div>
              {latestSpeed && (
                <div className="text-right">
                  <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">Last Reading</div>
                  <div className="text-3xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: Math.abs(latestSpeed.value - target) <= 0.2 ? "#16a34a" : latestSpeed.value < target ? "#b5870c" : "#2980b9" }}>
                    {readingText(latestSpeed?.value)} ft
                  </div>
                  <div className="text-xs text-muted-foreground">{latestSpeed.date} · {latestSpeed.direction.toUpperCase()}</div>
                </div>
              )}
            </div>
            <MiniSpeedChart logs={greenSpeedLogs} target={target} />
          </div>

          {showSpeedLog && (
            <div className="bg-card rounded-xl border border-border p-4 mb-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold">Log Green Speed</span>
                <button onClick={() => setShowSpeedLog(false)}><X size={16} /></button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Stimpmeter Reading (ft)</label>
                  <input type="number" step="0.1" min="4" max="15" value={speedVal} onChange={e => setSpeedVal(e.target.value)}
                    placeholder={`Target: ${target}`}
                    autoFocus
                    className="w-full mt-1 px-3 py-3 rounded-lg border border-border bg-background text-xl font-bold focus:outline-none focus:ring-2 focus:ring-primary/30 tabular-nums" />
                  {speedVal && (
                    <div className={`text-xs mt-1 font-medium ${Math.abs(parseFloat(speedVal) - target) <= 0.2 ? "text-green-600" : parseFloat(speedVal) < target ? "text-amber-600" : "text-blue-600"}`}>
                      {Math.abs(parseFloat(speedVal) - target) <= 0.2 ? "✓ On target" : parseFloat(speedVal) < target ? `↑ ${(target - parseFloat(speedVal)).toFixed(1)} ft below target` : `↓ ${(parseFloat(speedVal) - target).toFixed(1)} ft above target`}
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Date</label>
                    <input type="date" value={speedDate} onChange={e => setSpeedDate(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Green / Area</label>
                    <select value={speedArea} onChange={e => setSpeedArea(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                      {["All Greens", "Front 9", "Back 9", "Practice Green"].map(a => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Time</label>
                    <select value={speedDir} onChange={e => setSpeedDir(e.target.value as "am" | "pm")}
                      className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                      <option value="am">AM (before play)</option><option value="pm">PM (after play)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Notes</label>
                  <input value={speedNotes} onChange={e => setSpeedNotes(e.target.value)}
                    placeholder="e.g. After morning dew, post-roll"
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none" />
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={() => setShowSpeedLog(false)} className="flex-1 py-2.5 rounded-lg border border-border text-sm hover:bg-muted">Cancel</button>
                <button onClick={saveSpeedLog} disabled={!speedVal}
                  className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
                  style={{ background: "var(--primary)" }}>Save Reading</button>
              </div>
            </div>
          )}

          {greenSpeedLogs.length === 0
            ? <div className="text-center py-12 text-muted-foreground">
              <Gauge size={32} className="mx-auto mb-3 opacity-30" />
              <p>No speed readings logged. Track daily Stimpmeter readings to see trends.</p>
            </div>
            : <div className="space-y-2">
              {greenSpeedLogs.map(log => {
                const diff = log.value - target;
                const color = Math.abs(diff) <= 0.2 ? "#16a34a" : diff < 0 ? "#b5870c" : "#2980b9";
                return (
                  <div key={log.id} className="flex items-center gap-3 p-3 bg-card rounded-xl border border-border">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color }}>
                          {readingText(log.value)} ft
                        </span>
                        <span className="text-xs font-semibold" style={{ color }}>
                          {Math.abs(diff) <= 0.2 ? "✓ On target" : diff > 0 ? `+${diff.toFixed(1)} over` : `${diff.toFixed(1)} under`}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground">{log.date} · {log.direction.toUpperCase()} · {log.area}</div>
                      {log.notes && <div className="text-xs text-muted-foreground italic mt-0.5">{log.notes}</div>}
                    </div>
                    <button onClick={() => deleteSpeedLog(log.id)} className="p-1.5 rounded hover:bg-red-50 hover:text-red-500 text-muted-foreground">
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>}
        </div>
      )}

      {/* MOISTURE TAB */}
      {activeTab === "moisture" && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Moisture Log</h2>
            <button onClick={() => setShowMoistLog(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-white"
              style={{ background: "#2980b9" }}>
              <Plus size={14} /> Log Reading
            </button>
          </div>

          <div className="bg-card rounded-xl border border-border p-4 mb-4">
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Optimal Range: 22–38%</div>
              {latestMoist && (
                <span className="text-xs font-semibold" style={{ color: latestMoist.value < 22 ? "#b5870c" : latestMoist.value > 38 ? "#2980b9" : "#16a34a" }}>
                  {latestMoist.value < 22 ? "⚠ Dry" : latestMoist.value > 38 ? "💧 Wet" : "✓ Good"}
                </span>
              )}
            </div>
            <MiniMoistureChart logs={moistureLogs} />
            <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
              <span style={{ color: "#b5870c" }}>--- Dry threshold (22%)</span>
              <span style={{ color: "#2980b9" }}>--- Wet threshold (38%)</span>
            </div>
          </div>

          {showMoistLog && (
            <div className="bg-card rounded-xl border border-border p-4 mb-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold">Log Soil Moisture</span>
                <button onClick={() => setShowMoistLog(false)}><X size={16} /></button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Moisture (%)</label>
                  <input type="number" step="1" min="0" max="100" value={moistVal} onChange={e => setMoistVal(e.target.value)}
                    placeholder="e.g. 28" autoFocus
                    className="w-full mt-1 px-3 py-3 rounded-lg border border-border bg-background text-xl font-bold focus:outline-none focus:ring-2 focus:ring-primary/30 tabular-nums" />
                  {moistVal && (
                    <div className={`text-xs mt-1 font-medium ${parseFloat(moistVal) < 22 ? "text-amber-600" : parseFloat(moistVal) > 38 ? "text-blue-600" : "text-green-600"}`}>
                      {parseFloat(moistVal) < 22 ? "⚠ Dry — consider irrigation" : parseFloat(moistVal) > 38 ? "💧 Wet — watch for disease" : "✓ Optimal range"}
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Area</label>
                    <select value={moistArea} onChange={e => setMoistArea(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                      {["Greens", "Tees", "Fairways", "Rough", "All Areas"].map(a => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Method</label>
                    <select value={moistMethod} onChange={e => setMoistMethod(e.target.value as MoistureLog["method"])}
                      className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                      <option value="TDR">TDR Probe</option>
                      <option value="capacitance">Capacitance</option>
                      <option value="visual">Visual</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Humidity (%)</label>
                    <input type="number" min="0" max="100" value={humidityVal} onChange={e => setHumidityVal(e.target.value)}
                      placeholder="Optional"
                      className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Date</label>
                    <input type="date" value={moistDate} onChange={e => setMoistDate(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm" />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Notes</label>
                  <input value={moistNotes} onChange={e => setMoistNotes(e.target.value)}
                    placeholder="e.g. Dry spots on 7, 12 collars"
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none" />
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={() => setShowMoistLog(false)} className="flex-1 py-2.5 rounded-lg border border-border text-sm hover:bg-muted">Cancel</button>
                <button onClick={saveMoistLog} disabled={!moistVal}
                  className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
                  style={{ background: "#2980b9" }}>Save Reading</button>
              </div>
            </div>
          )}

          {moistureLogs.length === 0
            ? <div className="text-center py-12 text-muted-foreground">
              <Droplets size={32} className="mx-auto mb-3 opacity-30" />
              <p>No moisture readings logged. Track daily soil moisture to identify trends and irrigation needs.</p>
            </div>
            : <div className="space-y-2">
              {moistureLogs.map(log => {
                const color = log.value < 22 ? "#b5870c" : log.value > 38 ? "#2980b9" : "#16a34a";
                const label = log.value < 22 ? "Dry" : log.value > 38 ? "Wet" : "Good";
                return (
                  <div key={log.id} className="flex items-center gap-3 p-3 bg-card rounded-xl border border-border">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color }}>
                          {log.value}%
                        </span>
                        <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full" style={{ background: color + "15", color }}>{label}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">{log.date} · {log.area} · {log.method}{log.humidity != null ? ` · Humidity ${log.humidity}%` : ""}</div>
                      {log.notes && <div className="text-xs text-muted-foreground italic mt-0.5">{log.notes}</div>}
                    </div>
                    <button onClick={() => deleteMoistLog(log.id)} className="p-1.5 rounded hover:bg-red-50 hover:text-red-500 text-muted-foreground">
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>}
        </div>
      )}
    </div>
  );
}
