import React, { useEffect, useState } from "react";
import {
  Settings, Leaf, DollarSign, Plus, X, Edit2, Check, Trash2,
  Gauge, Users2, Scissors, RotateCcw, Sparkles, MapPin, Search, Loader2
} from "lucide-react";
import { useApp, GrassConfig, BudgetEntry, CourseSettings } from "../App";
import { isoDate } from "../utils/dates";
import { computeEstimatedStimp, computeRecommendations } from "../utils/recommendations";
import { searchGolfCourses, type CoursePick } from "../lib/golf-courses";

function LocationPanel() {
  const { courseLocation, setCourseLocation } = useApp();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CoursePick[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 && !/^\d{3,}$/.test(trimmed)) {
      setResults([]);
      setStatus("");
      setError("");
      setLoading(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const found = await searchGolfCourses(trimmed);
        if (cancelled) return;
        setResults(found.results);
        setStatus(found.label);
        setError(found.results.length === 0 ? found.label : "");
      } catch {
        if (!cancelled) setError("Search is unavailable right now. Try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const pick = (course: CoursePick) => {
    setCourseLocation({ lat: course.lat, lon: course.lon, label: course.label });
    setResults([]);
    setStatus("");
    setQuery("");
  };

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center gap-2 mb-2">
        <MapPin size={16} style={{ color: "#228B22" }} />
        <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Course Location</h3>
        <span className="ml-auto text-xs text-muted-foreground">used for live weather & NWS alerts</span>
      </div>

      {courseLocation && (
        <div className="flex items-center gap-2 mb-3 p-2.5 rounded-lg text-sm font-medium"
          style={{ background: "#f0fdf4", color: "#166534" }}>
          <Check size={14} />
          <span className="flex-1">{courseLocation.label}</span>
          <span className="text-xs font-mono opacity-60">{courseLocation.lat.toFixed(3)}, {courseLocation.lon.toFixed(3)}</span>
        </div>
      )}

      <p className="text-xs text-muted-foreground mb-3">
        Search by ZIP code, city, or state. Pick a golf course to use its coordinates for live weather.
      </p>

      <div className="flex gap-2 mb-2">
        <input
          value={query}
          onChange={e => { setQuery(e.target.value); setError(""); }}
          placeholder="30517, Braselton, or Georgia"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Search golf courses by ZIP code, city, or state"
          className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        <button type="button" className="px-3 py-2 rounded-lg text-sm font-semibold text-white flex items-center gap-1.5"
          style={{ background: "var(--primary)" }}>
          {loading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
          Find
        </button>
      </div>

      {loading && results.length === 0 && <p className="text-xs text-muted-foreground mb-2">Searching courses…</p>}
      {error && <p className="text-xs mb-2" style={{ color: "#dc2626" }} role="status">{error}</p>}
      {!error && status && results.length > 0 && <p className="text-xs text-muted-foreground mb-2" role="status">{status}</p>}

      {results.length > 0 && (
        <div className="space-y-1 mt-2 max-h-64 overflow-y-auto">
          {results.map((course) => (
            <button key={course.id} type="button" onClick={() => pick(course)}
              className="w-full text-left px-3 py-2 rounded-lg border border-border text-xs hover:bg-muted transition-colors">
              <div className="font-semibold">{course.name}</div>
              <div className="text-muted-foreground">{course.place}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

const GRASS_TYPES = [
  "Pencross Bent Grass", "Penncross Bent Grass", "A-1 Bent Grass", "007 Bent Grass",
  "Tifway 419 Bermuda", "TifEagle Bermuda", "Celebration Bermuda", "Latitude 36 Bermuda",
  "Zoysia — Zenith", "Zoysia — Zeon", "Empire Zoysia",
  "Kentucky Bluegrass", "Perennial Ryegrass", "Tall Fescue — Rebel IV", "Fine Fescue",
  "Paspalum SeaDwarf", "Overseeded Rye",
];

const BUDGET_CATEGORIES = ["Chemicals", "Fertilizer", "Equipment", "Seed & Sod", "Irrigation", "Labor", "Sand & Topdressing", "Fuel", "Repairs", "Other"];

const CATEGORY_COLORS: Record<string, string> = {
  Chemicals: "#c0392b", Fertilizer: "#1c4428", Equipment: "#8e44ad",
  "Seed & Sod": "#16a34a", Irrigation: "#2980b9", Labor: "#b5870c",
  "Sand & Topdressing": "#b08050", Fuel: "#555", Repairs: "#e67e22", Other: "#95a5a6",
};

function GrassConfigPanel() {
  const { grassConfig, setGrassConfig } = useApp();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newConfig, setNewConfig] = useState<GrassConfig>({ area: "", grassType: GRASS_TYPES[0], notes: "" });
  const [editVal, setEditVal] = useState<GrassConfig | null>(null);

  const startEdit = (cfg: GrassConfig) => { setEditingId(cfg.area); setEditVal({ ...cfg }); };

  const saveEdit = () => {
    if (!editVal) return;
    setGrassConfig(prev => prev.map(g => g.area === editingId ? editVal : g));
    setEditingId(null); setEditVal(null);
  };

  const addConfig = () => {
    if (!newConfig.area.trim()) return;
    setGrassConfig(prev => [...prev, newConfig]);
    setNewConfig({ area: "", grassType: GRASS_TYPES[0], notes: "" });
    setShowAdd(false);
  };

  const deleteConfig = (area: string) => setGrassConfig(prev => prev.filter(g => g.area !== area));

  return (
    <div className="bg-card rounded-xl border border-border">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Leaf size={16} style={{ color: "var(--primary)" }} />
          <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Grass Type Configuration</h3>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-primary-foreground"
          style={{ background: "var(--primary)" }}>
          <Plus size={12} /> Add Area
        </button>
      </div>

      <p className="px-4 py-3 text-xs text-muted-foreground border-b border-border">
        Recommendations and chemical applications will be tailored to the grass type set for each area.
      </p>

      <div className="divide-y divide-border">
        {grassConfig.map(cfg => (
          <div key={cfg.area} className="p-4">
            {editingId === cfg.area && editVal ? (
              <div className="space-y-2">
                <div className="font-semibold text-sm">{cfg.area}</div>
                <select value={editVal.grassType} onChange={e => setEditVal(v => v ? { ...v, grassType: e.target.value } : v)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                  {GRASS_TYPES.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
                <input value={editVal.notes} onChange={e => setEditVal(v => v ? { ...v, notes: e.target.value } : v)}
                  placeholder="Notes (optional)"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
                <div className="flex gap-2">
                  <button onClick={saveEdit} className="px-3 py-1.5 rounded-lg text-xs font-medium text-primary-foreground" style={{ background: "var(--primary)" }}>Save</button>
                  <button onClick={() => setEditingId(null)} className="px-3 py-1.5 rounded-lg text-xs border border-border hover:bg-muted">Cancel</button>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <div className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0" style={{ background: "var(--primary)" }} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm">{cfg.area}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full border border-border">{cfg.grassType}</span>
                  </div>
                  {cfg.notes && <p className="text-xs text-muted-foreground mt-0.5">{cfg.notes}</p>}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => startEdit(cfg)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                    <Edit2 size={13} />
                  </button>
                  <button onClick={() => deleteConfig(cfg.area)} className="p-1.5 rounded-lg hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="border-t border-border p-4 space-y-2" style={{ background: "var(--muted)" }}>
          <div className="font-semibold text-sm mb-2">Add New Area</div>
          <input value={newConfig.area} onChange={e => setNewConfig(c => ({ ...c, area: e.target.value }))}
            placeholder="Area name (e.g. Tees — Back 9)"
            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
          <select value={newConfig.grassType} onChange={e => setNewConfig(c => ({ ...c, grassType: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
            {GRASS_TYPES.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
          <input value={newConfig.notes} onChange={e => setNewConfig(c => ({ ...c, notes: e.target.value }))}
            placeholder="Notes (optional)"
            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
          <div className="flex gap-2">
            <button onClick={addConfig} className="px-3 py-1.5 rounded-lg text-xs font-medium text-primary-foreground" style={{ background: "var(--primary)" }}>Add</button>
            <button onClick={() => setShowAdd(false)} className="px-3 py-1.5 rounded-lg text-xs border border-border bg-card hover:bg-muted">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

function BudgetPanel() {
  const { annualBudget, setAnnualBudget, budgetEntries, setBudgetEntries } = useApp();
  const [showAdd, setShowAdd] = useState(false);
  const [newEntry, setNewEntry] = useState<Omit<BudgetEntry, "id">>({ category: "Chemicals", description: "", amount: 0, date: isoDate() });
  const [editBudget, setEditBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState(annualBudget.toString());

  const total = budgetEntries.reduce((s, e) => s + e.amount, 0);
  const remaining = annualBudget - total;
  const pct = annualBudget > 0 ? Math.round((total / annualBudget) * 100) : 0;
  const overBudget = total > annualBudget;

  const byCategory = BUDGET_CATEGORIES.map(cat => ({
    name: cat,
    amount: budgetEntries.filter(e => e.category === cat).reduce((s, e) => s + e.amount, 0),
  })).filter(c => c.amount > 0);

  const addEntry = () => {
    if (!newEntry.description.trim() || newEntry.amount <= 0) return;
    setBudgetEntries(prev => [...prev, { ...newEntry, id: `b${Date.now()}` }]);
    setNewEntry({ category: "Chemicals", description: "", amount: 0, date: isoDate() });
    setShowAdd(false);
  };

  const saveBudget = () => {
    setAnnualBudget(Number(budgetInput) || annualBudget);
    setEditBudget(false);
  };

  return (
    <div className="space-y-4">
      {/* Budget header */}
      <div className="bg-card rounded-xl border border-border p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <DollarSign size={16} style={{ color: "var(--accent)" }} />
            <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Annual Budget</h3>
          </div>
          <button onClick={() => setEditBudget(!editBudget)} className="text-xs text-muted-foreground hover:text-foreground">
            <Edit2 size={13} />
          </button>
        </div>

        {editBudget ? (
          <div className="flex gap-2 mb-4">
            <input type="number" value={budgetInput} onChange={e => setBudgetInput(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
            <button onClick={saveBudget} className="px-3 py-2 rounded-lg text-sm font-medium text-primary-foreground" style={{ background: "var(--primary)" }}>Save</button>
          </div>
        ) : null}

        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="text-center">
            <div className="text-xs text-muted-foreground">Budget</div>
            <div className="text-xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>${annualBudget.toLocaleString()}</div>
          </div>
          <div className="text-center">
            <div className="text-xs text-muted-foreground">Spent</div>
            <div className="text-xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: pct > 85 ? "#c0392b" : "var(--foreground)" }}>${total.toLocaleString()}</div>
          </div>
          <div className="text-center">
            <div className="text-xs text-muted-foreground">Remaining</div>
            <div className="text-xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: remaining < 0 ? "#c0392b" : "#16a34a" }}>${remaining.toLocaleString()}</div>
          </div>
        </div>

        <div className="h-3 rounded-full overflow-hidden" style={{ background: "var(--muted)" }}>
          <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%`, background: pct > 90 ? "#c0392b" : pct > 75 ? "#b5870c" : "var(--primary)" }} />
        </div>
        <div className="flex justify-between mt-1.5 text-xs text-muted-foreground">
          <span>{pct}% used</span>
          {pct > 85 && <span className="font-semibold" style={{ color: "#c0392b" }}>⚠ Approaching budget limit</span>}
          {overBudget && <span className="font-semibold" style={{ color: "#c0392b" }}>⚠ OVER BUDGET by ${Math.abs(remaining).toLocaleString()}</span>}
        </div>
      </div>

      {/* Spending chart */}
      {byCategory.length > 0 && (
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">Spending by Category</div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={byCategory} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
              <XAxis type="number" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={v => `$${v.toLocaleString()}`} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={90} />
              <Tooltip formatter={(v: any) => [`$${v.toLocaleString()}`, "Spent"]} />
              <Bar dataKey="amount" radius={[0, 3, 3, 0]}>
                {byCategory.map((entry) => (
                  <Cell key={entry.name} fill={CATEGORY_COLORS[entry.name] || "var(--primary)"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Expense log */}
      <div className="bg-card rounded-xl border border-border">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Expense Log</h3>
          <button onClick={() => setShowAdd(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-primary-foreground"
            style={{ background: "var(--primary)" }}>
            <Plus size={12} /> Add Expense
          </button>
        </div>

        {showAdd && (
          <div className="border-b border-border p-4 space-y-2" style={{ background: "var(--muted)" }}>
            <div className="grid grid-cols-2 gap-2">
              <select value={newEntry.category} onChange={e => setNewEntry(n => ({ ...n, category: e.target.value }))}
                className="px-2 py-1.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                {BUDGET_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <input type="date" value={newEntry.date} onChange={e => setNewEntry(n => ({ ...n, date: e.target.value }))}
                className="px-2 py-1.5 rounded-lg border border-border bg-background text-sm focus:outline-none" />
            </div>
            <input value={newEntry.description} onChange={e => setNewEntry(n => ({ ...n, description: e.target.value }))}
              placeholder="Description"
              className="w-full px-2 py-1.5 rounded-lg border border-border bg-background text-sm focus:outline-none" />
            <input type="number" value={newEntry.amount || ""} onChange={e => setNewEntry(n => ({ ...n, amount: Number(e.target.value) }))}
              placeholder="Amount ($)"
              className="w-full px-2 py-1.5 rounded-lg border border-border bg-background text-sm focus:outline-none" />
            <div className="flex gap-2">
              <button onClick={addEntry} className="px-3 py-1.5 rounded-lg text-xs font-medium text-primary-foreground" style={{ background: "var(--primary)" }}>Add</button>
              <button onClick={() => setShowAdd(false)} className="px-3 py-1.5 rounded-lg text-xs border border-border bg-card hover:bg-muted">Cancel</button>
            </div>
          </div>
        )}

        <div className="divide-y divide-border max-h-80 overflow-y-auto">
          {[...budgetEntries].reverse().map(entry => (
            <div key={entry.id} className="flex items-center gap-3 px-4 py-2.5">
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: CATEGORY_COLORS[entry.category] || "var(--primary)" }} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{entry.description}</div>
                <div className="text-xs text-muted-foreground">{entry.category} · {entry.date}</div>
              </div>
              <div className="font-semibold tabular-nums text-sm" style={{ fontFamily: "'DM Mono', monospace" }}>${entry.amount.toLocaleString()}</div>
              <button onClick={() => setBudgetEntries(prev => prev.filter(e => e.id !== entry.id))}
                className="text-muted-foreground hover:text-red-500 transition-colors">
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>

        <div className="px-4 py-3 border-t border-border flex justify-between text-sm font-bold">
          <span>Total</span>
          <span style={{ fontFamily: "'DM Mono', monospace" }}>${total.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}

// ── Live Decision Impact Panel ────────────────────────────────────────────────
const URGENCY_PILL: Record<string, { bg: string; color: string; label: string }> = {
  urgent:      { bg: "#fef2f2", color: "#dc2626", label: "Urgent" },
  recommended: { bg: "#fffbeb", color: "#b45309", label: "Recommended" },
  upcoming:    { bg: "#f0fdf4", color: "#166534", label: "Upcoming" },
};

const CATEGORY_ICON: Record<string, string> = {
  cultural: "🌱", chemical: "🧪", irrigation: "💧", mechanical: "⚙️",
};

function LiveDecisionImpactPanel() {
  const { grassConfig, weather, courseSettings, tasks, events, weeklyRounds, navigateTo, smartNotes, moistureLogs, greenSpeedLogs } = useApp();
  const [open, setOpen] = useState(true);

  const recs = React.useMemo(
    () => computeRecommendations(grassConfig, weather, courseSettings, tasks, events, weeklyRounds, { smartNotes, moistureLogs, greenSpeedLogs }),
    [grassConfig, weather, courseSettings, tasks, events, weeklyRounds, smartNotes, moistureLogs, greenSpeedLogs]
  );

  const urgent      = recs.filter(r => r.urgency === "urgent");
  const recommended = recs.filter(r => r.urgency === "recommended");
  const upcoming    = recs.filter(r => r.urgency === "upcoming");

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 p-4 border-b border-border hover:bg-muted/40 transition-colors"
      >
        <Sparkles size={15} style={{ color: "#228B22" }} />
        <h3 className="font-bold text-sm flex-1 text-left" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          Live AI Decision Impact
        </h3>
        <div className="flex items-center gap-2 mr-2">
          {urgent.length > 0 && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: "#fef2f2", color: "#dc2626" }}>
              {urgent.length} urgent
            </span>
          )}
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: "#228B2215", color: "#228B22" }}>
            {recs.length} total
          </span>
        </div>
        <span className="text-muted-foreground text-xs">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="p-4 space-y-4">
          <p className="text-xs text-muted-foreground">
            These are the AI recommendations your current settings, grass types, and live weather are generating right now.
            Changing any setting above updates this list instantly.
          </p>

          {recs.length === 0 && (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <Sparkles size={28} className="mx-auto mb-2 opacity-20" />
              No recommendations at this time — conditions look good!
            </div>
          )}

          {([
            { label: "Urgent Action Required", items: urgent, color: "#dc2626", bg: "#fef2f2" },
            { label: "Recommended This Week", items: recommended, color: "#b45309", bg: "#fffbeb" },
            { label: "Upcoming / Plan Ahead",  items: upcoming,    color: "#166534", bg: "#f0fdf4" },
          ] as const).map(group => group.items.length > 0 && (
            <div key={group.label}>
              <div className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: group.color }}>
                {group.label} ({group.items.length})
              </div>
              <div className="space-y-2">
                {group.items.map(rec => (
                  <div key={rec.id} className="rounded-xl border p-3 text-sm"
                    style={{ borderColor: group.color + "20", background: group.bg }}>
                    <div className="flex items-start gap-2">
                      <span className="text-base leading-none mt-0.5 flex-shrink-0">{CATEGORY_ICON[rec.category]}</span>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold leading-snug" style={{ color: group.color }}>{rec.title}</div>
                        <div className="text-xs mt-1 leading-relaxed opacity-80">{rec.reason}</div>
                        {rec.basedOn.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {rec.basedOn.slice(0, 4).map((b, i) => (
                              <span key={i} className="text-[10px] px-1.5 py-0.5 rounded-md font-medium"
                                style={{ background: group.color + "15", color: group.color }}>
                                {b}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold flex-shrink-0"
                        style={{ background: "white", color: group.color, border: `1px solid ${group.color}30` }}>
                        {rec.area}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          <button
            onClick={() => navigateTo("recommendations")}
            className="w-full mt-2 py-2.5 rounded-xl text-sm font-semibold text-white hover:opacity-90 transition-opacity"
            style={{ background: "#228B22" }}
          >
            Open Full Recommendations Page →
          </button>
        </div>
      )}
    </div>
  );
}

// ── Course Profile Panel ──────────────────────────────────────────────────────
function CourseProfilePanel() {
  const { courseSettings: rawCS, setCourseSettings, weather, tasks, weeklyRounds, setWeeklyRounds, navigateTo } = useApp();
  const cs: CourseSettings = rawCS ?? { targetStimp: 10.5, playVolume: "medium", mowingHeightGreens: 7, rollingFrequency: "every-other" };
  const estimated = computeEstimatedStimp(cs, weather, tasks ?? []);
  const delta = +(cs.targetStimp - estimated).toFixed(1);
  const gaugeColor = Math.abs(delta) < 0.3 ? "#228B22" : Math.abs(delta) < 0.8 ? "#b5870c" : "#c0392b";

  function set<K extends keyof CourseSettings>(k: K, v: CourseSettings[K]) {
    if (setCourseSettings) setCourseSettings(prev => ({ ...(prev ?? cs), [k]: v }));
  }

  return (
    <div className="space-y-4">
      <div className="bg-card rounded-xl border border-border p-5">
        <div className="flex items-center gap-2 mb-4">
          <Leaf size={16} className="text-primary" />
          <h3 className="font-bold text-sm">Growing Environment</h3>
          <span className="ml-auto text-xs text-muted-foreground">used by advice and prescriptions</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Climate Zone</label>
            <select value={cs.climateZone ?? "transition"} onChange={e => set("climateZone", e.target.value as CourseSettings["climateZone"])}
              className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm">
              <option value="cool-humid">Cool / Humid</option>
              <option value="cool-arid">Cool / Arid</option>
              <option value="transition">Transition Zone</option>
              <option value="warm-humid">Warm / Humid</option>
              <option value="warm-arid">Warm / Arid</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Primary Soil Type</label>
            <select value={cs.soilType ?? "sandy-loam"} onChange={e => set("soilType", e.target.value as CourseSettings["soilType"])}
              className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm">
              <option value="sand">Sand</option>
              <option value="sandy-loam">Sandy Loam</option>
              <option value="loam">Loam</option>
              <option value="clay">Clay</option>
            </select>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          Soil changes irrigation timing and compaction risk; climate zone changes disease and seasonal maintenance windows.
        </p>
      </div>

      {/* Stimpmeter target */}
      <div className="bg-card rounded-xl border border-border p-5">
        <div className="flex items-center gap-2 mb-4">
          <Gauge size={16} style={{ color: "#228B22" }} />
          <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Stimpmeter Target</h3>
          <span className="ml-auto text-xs text-muted-foreground">affects recommendations live</span>
        </div>

        {/* Live gauge */}
        <div className="flex items-center gap-4 mb-5 p-4 rounded-xl" style={{ background: "var(--muted)" }}>
          <div className="text-center">
            <div className="text-xs text-muted-foreground mb-0.5">Estimated now</div>
            <div className="text-3xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: gaugeColor }}>{estimated}</div>
          </div>
          <div className="flex-1">
            <div className="flex justify-between text-xs text-muted-foreground mb-1"><span>8.0</span><span>10.0</span><span>12.0</span></div>
            <div className="h-3 rounded-full relative overflow-hidden" style={{ background: "#e2e8f0" }}>
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${((estimated - 8) / 5) * 100}%`, background: gaugeColor }} />
              <div className="absolute top-0 bottom-0 w-0.5" style={{ left: `${((cs.targetStimp - 8) / 5) * 100}%`, background: "#228B22" }} />
            </div>
            <div className="text-xs text-muted-foreground mt-1 text-right">Target marker: <strong style={{ color: "#228B22" }}>{cs.targetStimp}</strong></div>
          </div>
          <div className="text-center">
            <div className="text-xs text-muted-foreground mb-0.5">Target</div>
            <div className="text-3xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: "#228B22" }}>{cs.targetStimp}</div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex gap-3 text-xs text-muted-foreground">
              <span>8.0 — Member</span>
              <span>10.5 — Standard</span>
              <span>13.0 — Tour</span>
            </div>
            <span className="text-sm font-bold tabular-nums px-2 py-0.5 rounded-lg"
              style={{ fontFamily: "'DM Mono', monospace", background: "#228B2215", color: "#228B22" }}>
              {cs.targetStimp}
            </span>
          </div>
          <input
            type="range"
            min="8"
            max="13"
            step="0.5"
            value={cs.targetStimp}
            onChange={e => set("targetStimp", parseFloat(e.target.value))}
            className="w-full h-2 rounded-full appearance-none cursor-pointer"
            style={{ accentColor: "#228B22" }}
          />
          <div className="flex justify-between text-xs text-muted-foreground mt-1">
            <span>8.0</span>
            <span>10.5</span>
            <span>13.0</span>
          </div>
        </div>

        {Math.abs(delta) >= 0.3 && (
          <div className="mt-4 p-3 rounded-lg text-sm flex items-start justify-between gap-2"
            style={{ background: gaugeColor + "12", color: gaugeColor }}>
            <span>
              {delta > 0
                ? `↑ Greens are ${delta} below target — recommendations will suggest faster practices.`
                : `↓ Greens are ${Math.abs(delta)} above target — recommendations will suggest slowing down.`}
            </span>
            <button onClick={() => navigateTo("recommendations")}
              className="underline text-xs whitespace-nowrap font-semibold flex-shrink-0">
              View recs →
            </button>
          </div>
        )}
        {Math.abs(delta) < 0.3 && (
          <div className="mt-4 p-3 rounded-lg text-sm font-medium" style={{ background: "#f0fdf4", color: "#166534" }}>
            ✓ Greens are rolling on target — no Stimp recommendations needed.
          </div>
        )}
      </div>

      {/* Mowing height */}
      <div className="bg-card rounded-xl border border-border p-5">
        <div className="flex items-center gap-2 mb-4">
          <Scissors size={16} style={{ color: "#228B22" }} />
          <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Greens Mowing Height</h3>
        </div>
        <div className="flex items-center gap-4 mb-3">
          <div className="flex-1">
            <input type="range" min={4} max={8} step={1} value={cs.mowingHeightGreens}
              onChange={e => set("mowingHeightGreens", +e.target.value)}
              className="w-full accent-primary" />
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
              <span>4/32" (very fast)</span><span>6/32"</span><span>8/32" (slower)</span>
            </div>
          </div>
          <div className="text-center w-20 p-3 rounded-xl flex-shrink-0" style={{ background: "var(--muted)" }}>
            <div className="text-2xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>{cs.mowingHeightGreens}</div>
            <div className="text-xs text-muted-foreground">/32 inch</div>
          </div>
        </div>
        <div className="text-xs text-muted-foreground p-2 rounded-lg" style={{ background: "var(--muted)" }}>
          Each 1/32" reduction adds approximately <strong>+0.35 Stimp</strong>. Current height contributes <strong style={{ color: "#228B22" }}>{(9.5 + (7 - cs.mowingHeightGreens) * 0.35).toFixed(1)} base Stimp</strong>.
        </div>
      </div>

      {/* Rolling frequency */}
      <div className="bg-card rounded-xl border border-border p-5">
        <div className="flex items-center gap-2 mb-4">
          <RotateCcw size={16} style={{ color: "#228B22" }} />
          <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Rolling Frequency</h3>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {([
            { val: "3x-week", label: "Three Times Weekly", bonus: "+0.25 Stimp" },
            { val: "every-other", label: "Every Other Day", bonus: "+0.5 Stimp" },
            { val: "daily", label: "Daily", bonus: "+1.0 Stimp" },
          ] as const).map(({ val, label, bonus }) => (
            <button key={val} onClick={() => set("rollingFrequency", val)}
              className={`p-3 rounded-xl border text-center transition-all ${cs.rollingFrequency === val ? "border-transparent" : "border-border hover:bg-muted"}`}
              style={cs.rollingFrequency === val ? { background: "#228B22", color: "white" } : {}}>
              <div className="text-xs font-semibold">{label}</div>
              <div className="text-xs mt-0.5 opacity-70">{bonus}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Play volume */}
      <div className="bg-card rounded-xl border border-border p-5">
        <div className="flex items-center gap-2 mb-4">
          <Users2 size={16} style={{ color: "#228B22" }} />
          <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Play Volume / Traffic</h3>
          <span className="ml-auto text-xs text-muted-foreground">affects rec urgency and stimp estimate</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {([
            { val: "low", label: "Low", sub: "< 100 rds/day", effect: "+0.1 Stimp" },
            { val: "medium", label: "Medium", sub: "100–200 rds/day", effect: "baseline" },
            { val: "high", label: "High", sub: "200–350 rds/day", effect: "−0.3 Stimp" },
            { val: "tournament", label: "Tournament", sub: "Event mode", effect: "+0.2 (firm)" },
          ] as const).map(({ val, label, sub, effect }) => (
            <button key={val} onClick={() => set("playVolume", val)}
              className={`p-3 rounded-xl border text-center transition-all ${cs.playVolume === val ? "border-transparent" : "border-border hover:bg-muted"}`}
              style={cs.playVolume === val ? { background: "#228B22", color: "white" } : {}}>
              <div className="text-sm font-bold">{label}</div>
              <div className="text-xs mt-0.5 opacity-70">{sub}</div>
              <div className="text-xs mt-1 font-medium opacity-80">{effect}</div>
            </button>
          ))}
        </div>
        {cs.playVolume === "tournament" && (
          <div className="mt-3 p-3 rounded-lg text-xs font-medium" style={{ background: "#c0392b12", color: "#c0392b" }}>
            ⚡ Tournament mode active — full prep recommendations will appear in the Recommendations page.
          </div>
        )}
      </div>

      {/* Weekly rounds */}
      <div className="bg-card rounded-xl border border-border p-5">
        <div className="flex items-center gap-2 mb-4">
          <Users2 size={16} style={{ color: "#228B22" }} />
          <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Average Weekly Rounds</h3>
          <span className="ml-auto text-xs text-muted-foreground">used for traffic-based recs</span>
        </div>
        <p className="text-xs text-muted-foreground mb-3">Exclude special events — those are tracked separately in the Calendar. This is your typical week without tournaments or outings.</p>
        <div className="flex items-center gap-4">
          <input type="range" min={50} max={2000} step={25} value={weeklyRounds ?? 350}
            onChange={e => setWeeklyRounds?.(+e.target.value)}
            className="flex-1" style={{ accentColor: "#228B22" }} />
          <div className="text-center w-20 p-2 rounded-xl flex-shrink-0" style={{ background: "var(--muted)" }}>
            <div className="text-xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>{weeklyRounds ?? 350}</div>
            <div className="text-xs text-muted-foreground">rds/wk</div>
          </div>
        </div>
        <div className="flex justify-between text-xs text-muted-foreground mt-1">
          <span>50 — light</span><span>500 — moderate</span><span>2000 — very busy</span>
        </div>
      </div>

      {/* Quick summary */}
      <div className="bg-card rounded-xl border border-border p-5">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles size={14} style={{ color: "#228B22" }} />
          <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Current Profile Summary</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Target Stimp", val: cs.targetStimp },
            { label: "Est. Stimp", val: estimated, color: gaugeColor },
            { label: "Mow Height", val: `${cs.mowingHeightGreens}/32"` },
            { label: "Play Volume", val: cs.playVolume.charAt(0).toUpperCase() + cs.playVolume.slice(1) },
          ].map(({ label, val, color }) => (
            <div key={label} className="text-center p-3 rounded-xl" style={{ background: "var(--muted)" }}>
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="font-bold tabular-nums mt-0.5" style={{ color: color ?? "var(--foreground)", fontFamily: "'DM Mono', monospace" }}>{val}</div>
            </div>
          ))}
        </div>
        <button onClick={() => navigateTo("recommendations")}
          className="mt-3 w-full py-2 rounded-lg text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          style={{ background: "#228B22" }}>
          View Updated Recommendations →
        </button>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<"course" | "grass" | "budget">("course");

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-24 lg:pb-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Settings</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Course profile, grass types, and budget</p>
        </div>
        <Settings size={20} className="text-muted-foreground" />
      </div>

      <div className="flex gap-1 mb-5 p-1 rounded-xl border border-border bg-card w-fit flex-wrap">
        {([
          ["course", "⛳ Course Profile"],
          ["grass",  "🌿 Grass Types"],
          ["budget", "💰 Budget"],
        ] as const).map(([id, label]) => (
          <button key={id} onClick={() => setActiveTab(id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === id ? "text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            style={activeTab === id ? { background: "var(--primary)" } : {}}>
            {label}
          </button>
        ))}
      </div>

      {activeTab === "course" && (
        <div className="space-y-4">
          <LocationPanel />
          <CourseProfilePanel />
          <LiveDecisionImpactPanel />
        </div>
      )}
      {activeTab === "grass"  && <GrassConfigPanel />}
      {activeTab === "budget" && <BudgetPanel />}
    </div>
  );
}
