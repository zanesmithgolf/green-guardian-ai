import React, { useState, useEffect } from "react";
import {
  CloudSun, Droplets, Thermometer, AlertTriangle, Check, ChevronRight,
  ChevronLeft, ChevronDown, ChevronUp, Calendar, Sparkles, Leaf, Wand2, Zap,
  ArrowRight, Clock, Trophy, ShieldCheck, MessageSquarePlus,
  TrendingUp, CheckCircle2, BarChart2, Scissors
} from "lucide-react";
import { useApp, Task } from "../App";

// ── Step types & config ───────────────────────────────────────────────────────
type Step = 0 | 1 | 2 | 3 | 4;

const STEPS = [
  { label: "Monday Brief",     icon: CloudSun },
  { label: "Top Priorities",   icon: Sparkles },
  { label: "Accept & Schedule",icon: Calendar },
  { label: "Log a Note",       icon: MessageSquarePlus },
  { label: "Plan is Set",      icon: CheckCircle2 },
];

// ── Realistic demo data ───────────────────────────────────────────────────────
const DEMO_DATE     = "Monday, July 7, 2026";
const DEMO_COURSE   = "The Legends at Chateau Elan";
const DEMO_SUPER    = "Hal";
const DAYS_TO_EVENT = 6;
const EVENT_NAME    = "Member-Guest Championship";

const CLIMATE = {
  temp: 91, feelsLike: 99, humidity: 78, dewPoint: 65,
  soilTemp: 81, rain: 40, windSpeed: 6,
};

interface DemoRec {
  id: string;
  urgency: "urgent" | "high" | "recommended";
  category: string;
  title: string;
  timing: string;
  reason: string;           // one tight sentence
  whyBullets: string[];     // 3 bullets linking data
  detail: string;
  stimpEffect: string;
  laborHrs: string;
  turf: string;
  cost: string;
  accepted: boolean;
}

const DEMO_RECS: DemoRec[] = [
  {
    id: "d1",
    urgency: "urgent",
    category: "chemical",
    title: "Apply Fungicide — Dollar Spot Prevention",
    timing: "Today AM — do not delay",
    reason: "Dew point 65°F and night lows 71°F all week create ideal Dollar Spot conditions for bentgrass.",
    whyBullets: [
      "Dew point 65°F (threshold: 60°F) — infection window is open right now",
      "Night temps 71–74°F all week — Dollar Spot mycelium germinates in this range",
      "Soil temp 81°F = bentgrass under heat stress, reducing natural disease resistance",
    ],
    detail: "Heritage TL at 0.6 fl oz/1,000 sqft. Apply early AM before dew dries. Add Civitas 0.5 oz/1,000 sqft for resistance management. No mowing for 4h after. Reapply in 14 days.",
    stimpEffect: "Neutral", laborHrs: "2–3 hrs", turf: "Prevents 20–40% turf loss", cost: "$240–$290",
    accepted: false,
  },
  {
    id: "d2",
    urgency: "high",
    category: "mechanical",
    title: "Mowing: 5x/Week + Morning Only + Daily Rolling",
    timing: "Mon–Sat AM · Mow before 9am",
    reason: "Soil temp 81°F puts bentgrass in peak heat stress. Rolling replaces two mowing passes per week without the carbohydrate cost.",
    whyBullets: [
      "Soil temp 81°F exceeds bentgrass stress threshold (78°F) — each afternoon mow accelerates decline",
      "Member-Guest in 6 days requires 10.5–11.0 stimp — rolling is the safest way to get there",
      "Est. stimp currently 10.1 — daily rolling adds 0.5–0.8 without tissue removal",
    ],
    detail: "Set mowing height to 0.125\" (4/32\"). Mow 5 days/week, all before 9am. Add a greens roller every AM — alternate N-S and E-W. Skip mowing on any day with >50% rain and add an extra roll the following dry morning.",
    stimpEffect: "+0.5–0.8", laborHrs: "3–4 hrs/day", turf: "Reduces summer decline risk", cost: "$0 (routine)",
    accepted: false,
  },
  {
    id: "d3",
    urgency: "recommended",
    category: "aerate",
    title: "Solid-Tine Venting — Wednesday AM",
    timing: "Wednesday AM (lowest rain forecast this week)",
    reason: "Pre-event solid-tine punching relieves compaction without surface disruption — 3/8\" solid tines leave no visible holes.",
    whyBullets: [
      "12 days to Member-Guest: core aerification would cause 3–4 weeks visible damage — ruled out",
      "Solid tines (3/8\", 2\" spacing, 3\" depth) vent compaction invisibly — fully healed in 2 days",
      "Wednesday has the lowest rain chance (45%) — best spray/maintenance window this week",
    ],
    detail: "Use solid tines only — 3/8\" diameter, 2\" spacing, 3\" depth. Run one pass, all 18 greens. Syringe immediately after to cool surfaces. No sand needed — this is a gas exchange operation only.",
    stimpEffect: "−0.2 day-of, back to normal day 2", laborHrs: "4–5 hrs", turf: "Improves root gas exchange", cost: "$0 (in-house)",
    accepted: false,
  },
];

const DEMO_NOTE_SUGGESTION = "Observed early Dollar Spot symptoms on #14 green, SE corner. Approximately 12–15 spots, 2–3\" diameter. Flagged for AM check tomorrow.";

// ── Urgency config ────────────────────────────────────────────────────────────
const UC: Record<string, { color: string; bg: string; border: string }> = {
  urgent:      { color: "#dc2626", bg: "#fef2f2", border: "#dc262630" },
  high:        { color: "#d97706", bg: "#fffbeb", border: "#d9770630" },
  recommended: { color: "#228B22", bg: "#f0fdf4", border: "#228B2230" },
};

// ── Step components ───────────────────────────────────────────────────────────

function StepMondayBrief({ onNext }: { onNext: () => void }) {
  const forecast = [
    { day: "Mon", hi: 91, lo: 71, rain: 40 },
    { day: "Tue", hi: 94, lo: 73, rain: 50 },
    { day: "Wed", hi: 89, lo: 69, rain: 45 },
    { day: "Thu", hi: 87, lo: 67, rain: 65 },
    { day: "Fri", hi: 90, lo: 70, rain: 35 },
    { day: "Sat", hi: 93, lo: 72, rain: 20 },
    { day: "Sun", hi: 95, lo: 74, rain: 15 },
  ];

  return (
    <div className="space-y-5">
      {/* Greeting */}
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">{DEMO_DATE}</p>
        <h2 className="text-2xl font-bold text-slate-900 leading-tight" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          Good morning, {DEMO_SUPER}.
        </h2>
        <p className="text-muted-foreground mt-1">{DEMO_COURSE}</p>
      </div>

      {/* Event alert */}
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl border" style={{ background: "#fffbeb", borderColor: "#d9770640" }}>
        <Trophy size={18} style={{ color: "#d97706" }} />
        <div className="flex-1">
          <div className="font-bold text-sm" style={{ color: "#92400e" }}>{EVENT_NAME} in {DAYS_TO_EVENT} days</div>
          <div className="text-xs" style={{ color: "#b45309" }}>Target stimp: 10.5–11.0 · All prep decisions are being factored in</div>
        </div>
      </div>

      {/* Current conditions */}
      <div className="bg-card rounded-2xl border border-border p-5">
        <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Today's Conditions</div>
        <div className="flex items-end gap-4 mb-4">
          <div>
            <div className="text-5xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>{CLIMATE.temp}°</div>
            <div className="text-sm text-muted-foreground mt-0.5">Feels like {CLIMATE.feelsLike}°F</div>
          </div>
          <div className="grid grid-cols-3 gap-3 flex-1">
            {[
              { icon: Droplets, label: "Humidity", val: `${CLIMATE.humidity}%`, warn: true },
              { icon: Thermometer, label: "Dew Point", val: `${CLIMATE.dewPoint}°F`, warn: true },
              { icon: Leaf, label: "Soil Temp", val: `${CLIMATE.soilTemp}°F`, warn: true },
            ].map(({ icon: Icon, label, val, warn }) => (
              <div key={label} className="text-center p-2 rounded-xl" style={{ background: warn ? "#fef2f220" : "var(--muted)" }}>
                <Icon size={13} className="mx-auto mb-0.5" style={{ color: warn ? "#dc2626" : "var(--muted-foreground)" }} />
                <div className="text-[10px] text-muted-foreground">{label}</div>
                <div className="text-sm font-bold" style={{ color: warn ? "#dc2626" : "var(--foreground)", fontFamily: "'DM Mono', monospace" }}>{val}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Risk flags */}
        <div className="flex flex-wrap gap-2 mb-4">
          {[
            { label: "Dollar Spot Risk: HIGH", color: "#dc2626" },
            { label: "Heat Stress Risk: HIGH", color: "#d97706" },
            { label: "Brown Patch: MODERATE", color: "#f59e0b" },
          ].map(({ label, color }) => (
            <div key={label} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
              style={{ background: color + "15", color }}>
              <AlertTriangle size={10} /> {label}
            </div>
          ))}
        </div>

        {/* 7-day forecast */}
        <div className="flex gap-1.5">
          {forecast.map(d => (
            <div key={d.day} className="flex-1 text-center rounded-xl py-2" style={{ background: "var(--muted)" }}>
              <div className="text-[9px] font-bold text-muted-foreground">{d.day}</div>
              <div className="text-xs font-bold mt-0.5">{d.hi}°</div>
              <div className="text-[9px] text-muted-foreground">{d.lo}°</div>
              <div className="text-[9px] font-semibold mt-0.5"
                style={{ color: d.rain > 55 ? "#2563eb" : d.rain > 35 ? "#d97706" : "#228B22" }}>{d.rain}%</div>
            </div>
          ))}
        </div>
      </div>

      {/* Summary */}
      <div className="bg-card rounded-2xl border border-border p-5">
        <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Green Guardian has analyzed:</div>
        <div className="grid grid-cols-3 gap-3">
          {[
            { val: "8", label: "Recommendations ready", color: "#228B22" },
            { val: "3", label: "Urgent or high priority", color: "#dc2626" },
            { val: `${DAYS_TO_EVENT}d`, label: `Until ${EVENT_NAME}`, color: "#d97706" },
          ].map(({ val, label, color }) => (
            <div key={label} className="text-center p-3 rounded-xl" style={{ background: color + "08", border: `1px solid ${color}20` }}>
              <div className="text-2xl font-bold" style={{ color, fontFamily: "'Libre Baskerville', serif" }}>{val}</div>
              <div className="text-[10px] text-muted-foreground mt-0.5 leading-snug">{label}</div>
            </div>
          ))}
        </div>
      </div>

      <button onClick={onNext}
        className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl text-base font-bold text-white hover:opacity-90 transition-opacity"
        style={{ background: "#228B22" }}>
        Review Today's Top Priorities <ChevronRight size={18} />
      </button>
    </div>
  );
}

function StepTopPriorities({
  recs, onToggle, onNext, onBack,
}: {
  recs: DemoRec[];
  onToggle: (id: string) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const [expanded, setExpanded] = useState<string | null>("d1");
  const acceptedCount = recs.filter(r => r.accepted).length;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Your top 3 priorities</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Each linked to today's climate data, your stimp target, and the upcoming {EVENT_NAME}.
        </p>
      </div>

      <div className="space-y-3">
        {recs.map((rec, idx) => {
          const uc = UC[rec.urgency];
          const isOpen = expanded === rec.id;
          const CatIcon = rec.category === "chemical" ? ShieldCheck : rec.category === "aerate" ? Zap : Scissors;

          return (
            <div key={rec.id} className="bg-card rounded-2xl border overflow-hidden transition-all"
              style={{ borderColor: rec.accepted ? "#228B2250" : uc.border }}>
              {/* Priority stripe */}
              <div className="h-1" style={{ background: rec.accepted ? "#228B22" : uc.color }} />

              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: rec.accepted ? "#228B2215" : uc.bg }}>
                    <CatIcon size={16} style={{ color: rec.accepted ? "#228B22" : uc.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide"
                        style={{ background: uc.bg, color: uc.color }}>
                        {rec.urgency === "recommended" ? "Recommended" : rec.urgency.charAt(0).toUpperCase() + rec.urgency.slice(1)}
                      </span>
                      {rec.accepted && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#f0fdf4", color: "#228B22" }}>✓ Accepted</span>}
                    </div>
                    <h3 className="font-bold text-sm leading-snug">{rec.title}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                      <Clock size={10} /> {rec.timing}
                    </p>
                  </div>
                  <button onClick={() => setExpanded(isOpen ? null : rec.id)}
                    className="p-1 text-muted-foreground flex-shrink-0">
                    {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>
                </div>

                {/* Always-visible reason */}
                <p className="text-xs text-slate-600 mt-2.5 leading-relaxed pl-12">{rec.reason}</p>

                {isOpen && (
                  <div className="mt-3 pt-3 border-t border-border space-y-3">
                    {/* Why bullets */}
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Why this, why now</div>
                      <div className="space-y-1.5">
                        {rec.whyBullets.map((b, i) => (
                          <div key={i} className="flex items-start gap-2 text-xs">
                            <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1" style={{ background: uc.color }} />
                            <span className="text-slate-600 leading-relaxed">{b}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Impact chips */}
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { icon: TrendingUp, label: "Stimp effect", val: rec.stimpEffect },
                        { icon: Clock, label: "Labor", val: rec.laborHrs },
                        { icon: Leaf, label: "Turf health", val: rec.turf },
                        { icon: BarChart2, label: "Cost est.", val: rec.cost },
                      ].map(({ icon: IIcon, label, val }) => (
                        <div key={label} className="rounded-xl p-2.5" style={{ background: "var(--muted)" }}>
                          <div className="flex items-center gap-1 mb-0.5">
                            <IIcon size={10} className="text-muted-foreground" />
                            <span className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</span>
                          </div>
                          <div className="text-xs font-semibold">{val}</div>
                        </div>
                      ))}
                    </div>

                    {/* Detail */}
                    <p className="text-xs leading-relaxed text-slate-600">{rec.detail}</p>
                  </div>
                )}

                {/* Action row */}
                <div className="flex gap-2 mt-3 pl-12">
                  <button onClick={() => onToggle(rec.id)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all"
                    style={rec.accepted
                      ? { background: "#f0fdf4", color: "#228B22", border: "1px solid #228B2230" }
                      : { background: "#228B22", color: "white" }}>
                    <Check size={13} />
                    {rec.accepted ? "Accepted" : "Accept & Schedule"}
                  </button>
                  {!rec.accepted && (
                    <button className="px-3 py-2 rounded-xl text-sm border border-border text-muted-foreground hover:bg-muted transition-colors">
                      Adjust
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex gap-2">
        <button onClick={onBack} className="px-4 py-3 rounded-xl border border-border text-sm hover:bg-muted transition-colors">
          <ChevronLeft size={14} className="inline mr-1" /> Back
        </button>
        <button onClick={onNext} disabled={acceptedCount === 0}
          className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold text-white transition-all hover:opacity-90 disabled:opacity-40"
          style={{ background: "#228B22" }}>
          {acceptedCount === 0 ? "Accept at least one to continue" : `Continue with ${acceptedCount} accepted`}
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

function StepCalendar({ recs, onNext, onBack }: { recs: DemoRec[]; onNext: () => void; onBack: () => void }) {
  const accepted = recs.filter(r => r.accepted);
  const { setTasks } = useApp();
  const [added, setAdded] = useState(false);

  // Week days with dates
  const monday = new Date("2026-07-06");
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday); d.setDate(monday.getDate() + i);
    return { day: ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i], date: d.toISOString().slice(0, 10), iso: d };
  });

  const recToDay: Record<string, string[]> = {
    Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [], Sun: [],
  };

  accepted.forEach(r => {
    if (r.id === "d1") recToDay["Mon"].push("Fungicide AM");
    if (r.id === "d2") { ["Mon","Tue","Thu","Fri","Sat"].forEach(d => recToDay[d]?.push("Mow + Roll")); }
    if (r.id === "d3") recToDay["Wed"].push("Solid-Tine Punch");
  });

  const addToCalendar = () => {
    const newTasks: Task[] = [];
    accepted.forEach(r => {
      if (r.id === "d1") newTasks.push({ id: `demo-d1-${Date.now()}`, title: r.title, date: "2026-07-06", type: "chemical", area: "greens", assignedTo: [], status: "pending", notes: r.detail, priority: "high" });
      if (r.id === "d2") ["2026-07-06","2026-07-07","2026-07-09","2026-07-10","2026-07-11"].forEach((date, i) =>
        newTasks.push({ id: `demo-d2-${date}`, title: "Mow & Roll Greens — AM Only", date, type: "daily", area: "greens", assignedTo: [], status: "pending", notes: r.detail, priority: "medium" }));
      if (r.id === "d3") newTasks.push({ id: `demo-d3-${Date.now()}`, title: r.title, date: "2026-07-08", type: "seasonal", area: "greens", assignedTo: [], status: "pending", notes: r.detail, priority: "medium" });
    });
    setTasks(prev => [...prev.filter(t => !t.id.startsWith("demo-")), ...newTasks]);
    setAdded(true);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          {added ? "Tasks added to your calendar ✓" : "Here's how it maps to your week"}
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          {accepted.length} accepted recommendation{accepted.length !== 1 ? "s" : ""} · July 7–13 · {EVENT_NAME} on July 13
        </p>
      </div>

      {/* Week grid */}
      <div className="bg-card rounded-2xl border border-border p-4">
        <div className="grid grid-cols-7 gap-1">
          {week.map(({ day, date, iso }) => {
            const tasks = recToDay[day] ?? [];
            const isEventDay = day === "Sun";
            return (
              <div key={day}>
                <div className="text-center mb-1.5 py-1.5 rounded-lg text-[10px] font-bold"
                  style={{ background: isEventDay ? "#d97706" : "var(--primary)", color: "white" }}>
                  {day}
                  <div className="font-normal opacity-70">{iso.getDate()}</div>
                </div>
                <div className="space-y-1 min-h-[60px]">
                  {isEventDay && (
                    <div className="text-[8px] px-1.5 py-1 rounded text-white text-center font-bold" style={{ background: "#d97706" }}>
                      🏆 Event
                    </div>
                  )}
                  {tasks.map((t, i) => (
                    <div key={i} className="text-[8px] px-1.5 py-1 rounded text-white leading-tight"
                      style={{ background: t.includes("Fungicide") ? "#dc2626cc" : t.includes("Punch") ? "#7c3aedcc" : "#228B22cc" }}>
                      {t}
                    </div>
                  ))}
                  {tasks.length === 0 && !isEventDay && (
                    <div className="text-center text-[9px] text-muted-foreground py-2">—</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Accepted list */}
      <div className="space-y-2">
        {accepted.map(r => {
          const Icon = r.category === "chemical" ? ShieldCheck : r.category === "aerate" ? Zap : Scissors;
          return (
            <div key={r.id} className="flex items-center gap-3 p-3 bg-card rounded-xl border"
              style={{ borderColor: added ? "#228B2240" : "var(--border)" }}>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: "#228B2215" }}>
                {added ? <Check size={14} style={{ color: "#228B22" }} /> : <Icon size={14} style={{ color: "#228B22" }} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{r.title}</div>
                <div className="text-xs text-muted-foreground">{r.timing}</div>
              </div>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: "#f0fdf4", color: "#228B22" }}>
                {added ? "Scheduled" : "Ready"}
              </span>
            </div>
          );
        })}
      </div>

      {!added ? (
        <button onClick={addToCalendar}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl text-base font-bold text-white hover:opacity-90 transition-opacity"
          style={{ background: "#228B22" }}>
          <Calendar size={18} /> Add {accepted.length} Task{accepted.length !== 1 ? "s" : ""} to Calendar
        </button>
      ) : (
        <button onClick={onNext}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl text-base font-bold text-white hover:opacity-90 transition-opacity"
          style={{ background: "#228B22" }}>
          Continue — Log a Smart Note <ChevronRight size={18} />
        </button>
      )}

      {!added && (
        <button onClick={onBack} className="w-full py-2 rounded-xl border border-border text-sm hover:bg-muted transition-colors text-muted-foreground">
          <ChevronLeft size={13} className="inline mr-1" /> Back
        </button>
      )}
    </div>
  );
}

function StepLogNote({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const submit = () => {
    if (!note.trim()) return;
    setSubmitted(true);
  };

  const tags = ["#dollar-spot", "#greens", "#hole-14", "#disease-pressure"];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Log a smart note</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Observations you log today train Green Guardian's recommendations for tomorrow.
        </p>
      </div>

      {!submitted ? (
        <>
          <div className="bg-card rounded-2xl border border-border p-5">
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">
              What did you observe today?
            </div>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              rows={4}
              placeholder={DEMO_NOTE_SUGGESTION}
              className="w-full px-0 text-sm resize-none focus:outline-none bg-transparent text-slate-700 placeholder-slate-300 leading-relaxed"
            />
            <div className="border-t border-border pt-3 mt-2 flex items-center justify-between">
              <div className="text-xs text-muted-foreground">Tags will be auto-generated from your note</div>
              <button onClick={submit}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white"
                style={{ background: note.trim() ? "#228B22" : "#94a3b8" }}
                disabled={!note.trim()}>
                <Check size={13} /> Save Note
              </button>
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-border p-4">
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Example note</div>
            <p className="text-sm text-slate-600 italic leading-relaxed mb-3">"{DEMO_NOTE_SUGGESTION}"</p>
            <button onClick={() => setNote(DEMO_NOTE_SUGGESTION)} className="text-xs font-semibold" style={{ color: "#228B22" }}>
              Use this example →
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="bg-card rounded-2xl border p-5 space-y-4" style={{ borderColor: "#228B2240" }}>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={18} style={{ color: "#228B22" }} />
              <div className="font-bold text-sm">Note saved and analyzed</div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed italic">"{note}"</p>

            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">Auto-detected tags</div>
              <div className="flex flex-wrap gap-1.5">
                {tags.map(t => (
                  <span key={t} className="px-2.5 py-1 rounded-full text-xs font-semibold border"
                    style={{ background: "#228B2210", borderColor: "#228B2230", color: "#228B22" }}>{t}</span>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl" style={{ background: "#fffbeb", border: "1px solid #d9770630" }}>
              <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#92400e" }}>How this affects recommendations</div>
              <div className="space-y-1.5">
                {[
                  "Dollar Spot urgency weight increased for greens program",
                  "Hole #14 flagged for targeted hand-watering review",
                  "Fungicide reapplication window shortened to 10 days (from 14)",
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs" style={{ color: "#78350f" }}>
                    <ArrowRight size={10} className="flex-shrink-0 mt-0.5" />
                    {item}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button onClick={onNext}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl text-base font-bold text-white hover:opacity-90 transition-opacity"
            style={{ background: "#228B22" }}>
            See your complete plan <ChevronRight size={18} />
          </button>
        </>
      )}

      {!submitted && (
        <div className="flex gap-2">
          <button onClick={onBack} className="flex-1 py-3 rounded-xl border border-border text-sm hover:bg-muted transition-colors text-muted-foreground">
            <ChevronLeft size={13} className="inline mr-1" /> Back
          </button>
          <button onClick={onNext} className="flex-1 py-3 rounded-xl border border-border text-sm hover:bg-muted transition-colors text-muted-foreground">
            Skip this step
          </button>
        </div>
      )}
    </div>
  );
}

function StepPlanSet({ recs, navigateTo }: { recs: DemoRec[]; navigateTo: (p: any) => void }) {
  const accepted = recs.filter(r => r.accepted);

  return (
    <div className="space-y-5">
      <div className="text-center py-4">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{ background: "#f0fdf4" }}>
          <CheckCircle2 size={34} style={{ color: "#228B22" }} />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          Your week is planned.
        </h2>
        <p className="text-muted-foreground">
          Green Guardian handled your Monday morning planning in under 4 minutes.
        </p>
      </div>

      {/* What happened summary */}
      <div className="bg-card rounded-2xl border border-border p-5">
        <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-4">What was done for you</div>
        <div className="space-y-3">
          {[
            {
              icon: Sparkles, color: "#228B22",
              title: `${accepted.length} task${accepted.length !== 1 ? "s" : ""} scheduled to calendar`,
              sub: "Based on weather, stimp targets, and upcoming event",
            },
            {
              icon: AlertTriangle, color: "#dc2626",
              title: "Dollar Spot risk flagged and actioned",
              sub: "Heritage TL scheduled for this AM before conditions worsen",
            },
            {
              icon: TrendingUp, color: "#d97706",
              title: `Stimp plan set for ${EVENT_NAME}`,
              sub: "Daily rolling + 5x/week mowing targets 10.5–11.0 by July 13",
            },
            {
              icon: MessageSquarePlus, color: "#7c3aed",
              title: "Smart note logged and analyzed",
              sub: "Hole #14 flagged, fungicide interval shortened, disease weight updated",
            },
          ].map(({ icon: Icon, color, title, sub }) => (
            <div key={title} className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: color + "15" }}>
                <Icon size={15} style={{ color }} />
              </div>
              <div>
                <div className="text-sm font-semibold">{title}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Time saved */}
      <div className="p-4 rounded-2xl text-center" style={{ background: "#228B2210", border: "1px solid #228B2225" }}>
        <div className="text-3xl font-bold" style={{ color: "#228B22", fontFamily: "'Libre Baskerville', serif" }}>
          ~45–60 min
        </div>
        <div className="text-sm font-medium mt-0.5" style={{ color: "#166534" }}>
          of planning time saved this Monday morning
        </div>
        <div className="text-xs text-muted-foreground mt-1">
          vs. manual weather check + disease lookup + calendar scheduling + note-taking
        </div>
      </div>

      {/* Navigation CTAs */}
      <div className="space-y-2">
        <button onClick={() => navigateTo("weeklyplan")}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-bold text-white hover:opacity-90 transition-opacity"
          style={{ background: "#228B22" }}>
          <Wand2 size={16} /> Generate Full Weekly Plan
        </button>
        <button onClick={() => navigateTo("calendar")}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-semibold border border-border hover:bg-muted transition-colors">
          <Calendar size={15} /> View Calendar
        </button>
        <button onClick={() => navigateTo("recommendations")}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm text-muted-foreground hover:text-foreground transition-colors">
          <Sparkles size={14} /> View All Recommendations
        </button>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function DemoPage() {
  const { navigateTo } = useApp();
  const [step, setStep] = useState<Step>(0);
  const [recs, setRecs] = useState<DemoRec[]>(DEMO_RECS);

  const toggleRec = (id: string) =>
    setRecs(prev => prev.map(r => r.id === id ? { ...r, accepted: !r.accepted } : r));

  const next = () => setStep(s => Math.min(s + 1, 4) as Step);
  const back = () => setStep(s => Math.max(s - 1, 0) as Step);

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 pb-24 lg:pb-8">
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "#228B22" }} />
            <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Monday Morning Demo</span>
          </div>
          <h1 className="text-xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            A Day in the Life — {DEMO_COURSE}
          </h1>
        </div>
        <button onClick={() => setStep(0)}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-lg border border-border">
          Restart
        </button>
      </div>

      {/* Step progress */}
      <div className="flex gap-1 mb-6">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const isDone = i < step;
          const isActive = i === step;
          return (
            <button key={i} onClick={() => setStep(i as Step)}
              className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl transition-all"
              style={{ background: isActive ? "#228B22" : isDone ? "#f0fdf4" : "var(--muted)", border: `1px solid ${isActive ? "#228B22" : isDone ? "#228B2230" : "transparent"}` }}>
              <Icon size={14} style={{ color: isActive ? "white" : isDone ? "#228B22" : "var(--muted-foreground)" }} />
              <span className="text-[9px] font-semibold text-center leading-tight hidden sm:block"
                style={{ color: isActive ? "white" : isDone ? "#228B22" : "var(--muted-foreground)" }}>
                {s.label}
              </span>
              {isDone && !isActive && <Check size={8} style={{ color: "#228B22" }} />}
            </button>
          );
        })}
      </div>

      {/* Step content */}
      <div className="transition-all">
        {step === 0 && <StepMondayBrief onNext={next} />}
        {step === 1 && <StepTopPriorities recs={recs} onToggle={toggleRec} onNext={next} onBack={back} />}
        {step === 2 && <StepCalendar recs={recs} onNext={next} onBack={back} />}
        {step === 3 && <StepLogNote onNext={next} onBack={back} />}
        {step === 4 && <StepPlanSet recs={recs} navigateTo={navigateTo} />}
      </div>
    </div>
  );
}
