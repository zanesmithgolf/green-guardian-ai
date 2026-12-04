import React, { useState, useEffect } from "react";
import {
  CloudSun, Droplets, Thermometer, AlertTriangle, Check, ChevronRight,
  ChevronLeft, X, Trophy, ShieldCheck, Scissors, Zap, Gauge,
  TrendingUp, Clock, DollarSign, Leaf, BarChart2, BookOpen, Sparkles,
  CheckCircle2, Calendar, ArrowRight, Play, Users, StickyNote,
  Wind, CloudRain,
} from "lucide-react";

// ── Self-contained demo data (never touches AppContext or localStorage) ─────────

const DEMO = {
  course: "The Legends at Chateau Elan",
  super: "Hal Gray",
  date: "Monday, July 7, 2026",
  event: "Member-Guest Championship",
  daysToEvent: 6,
  weather: { temp: 91, feelsLike: 99, humidity: 78, dewPoint: 65, soilTemp: 81, wind: 6, rainToday: 40 },
  forecast: [
    { day: "Mon", hi: 91, lo: 71, rain: 40 },
    { day: "Tue", hi: 94, lo: 73, rain: 50 },
    { day: "Wed", hi: 89, lo: 69, rain: 45 },
    { day: "Thu", hi: 87, lo: 67, rain: 65 },
    { day: "Fri", hi: 90, lo: 70, rain: 35 },
    { day: "Sat", hi: 93, lo: 72, rain: 20 },
    { day: "Sun", hi: 95, lo: 74, rain: 15 },
  ],
  grass: "Pencross Bent Grass",
  targetStimp: 10.5,
  estimatedStimp: 10.1,
};

const DEMO_RECS = [
  {
    id: "r1", urgency: "urgent" as const,
    title: "Apply Fungicide — Dollar Spot Prevention",
    timing: "Today AM — do not delay",
    icon: ShieldCheck, color: "#dc2626",
    reason: "Dew point 65°F + night lows 71°F all week = ideal Dollar Spot infection window for Pencross Bent Grass.",
    bullets: [
      "Dew point 65°F exceeds the 60°F threshold — infection window is OPEN right now",
      "Night temps 71–74°F all week — Dollar Spot mycelium germinates in this exact range",
      `Soil temp 81°F = bentgrass under heat stress, reducing natural disease resistance`,
    ],
    product: "Heritage TL", rate: "0.6 fl oz / 1,000 sqft",
    stimpEffect: "Neutral — prevents turf loss", labor: "2–3 hrs", cost: "$240–$290",
  },
  {
    id: "r2", urgency: "high" as const,
    title: "Mowing: 5×/Week + Morning Only + Daily Rolling",
    timing: "Mon–Sat before 9am",
    icon: Scissors, color: "#d97706",
    reason: "Soil temp 81°F = peak heat stress. Rolling adds 0.5–0.8 Stimp without carbohydrate cost of extra mowing.",
    bullets: [
      "Soil temp 81°F exceeds 78°F bentgrass stress threshold — afternoon mowing accelerates summer decline",
      "Member-Guest in 6 days requires 10.5–11.0 Stimp — daily rolling is the safest path",
      `Estimated Stimp ${DEMO.estimatedStimp} vs target ${DEMO.targetStimp} — rolling bridges the gap`,
    ],
    product: "Greens roller, 2-roller unit", rate: "Every AM, alternating N-S / E-W",
    stimpEffect: "+0.5–0.8 over the week", labor: "3–4 hrs/day", cost: "$0 (routine)",
  },
  {
    id: "r3", urgency: "recommended" as const,
    title: "Solid-Tine Venting — Wednesday AM",
    timing: "Wednesday (lowest rain chance this week)",
    icon: Zap, color: "#228B22",
    reason: "Pre-event compaction relief using solid tines — no surface disruption, fully healed in 2 days.",
    bullets: [
      "Core aerification 6 days pre-event would cause visible damage for 3–4 weeks — ruled out",
      "Solid tines (3/8\", 2\" spacing) vent gas exchange invisibly — no sand needed",
      "Wednesday has 45% rain chance — lowest maintenance window this week",
    ],
    product: "3/8\" solid tines", rate: "2\" spacing, 3\" depth, one pass",
    stimpEffect: "−0.2 day-of, recovers day 2", labor: "4–5 hrs", cost: "$0 (in-house)",
  },
];

const DEMO_NOTE = `Observed early Dollar Spot symptoms on #14 green, SE corner. Approximately 12–15 spots, 2–3" diameter. White mycelium visible at 6am in dew. Flagged for AM check tomorrow. Conditions have been ideal — humidity 78%, dew point 65°F all week.`;

const DEMO_TAGS = ["dollar spot", "fungicide", "greens", "disease"];

// ── Step configuration ──────────────────────────────────────────────────────────

const STEPS = [
  { id: "welcome",      label: "Welcome",       emoji: "👋" },
  { id: "conditions",   label: "Morning Brief",  emoji: "🌤" },
  { id: "decisions",    label: "AI Decisions",   emoji: "🧠" },
  { id: "calendar",     label: "Schedule",       emoji: "📅" },
  { id: "notes",        label: "Smart Notes",    emoji: "📝" },
  { id: "done",         label: "You're Set",     emoji: "✅" },
];

// ── Pulsing spotlight animation (CSS injection) ─────────────────────────────────

const PULSE_STYLE = `
@keyframes gg-pulse-ring {
  0%   { box-shadow: 0 0 0 0 rgba(34,139,34,0.5), 0 0 0 4px rgba(34,139,34,0.15); }
  70%  { box-shadow: 0 0 0 12px rgba(34,139,34,0), 0 0 0 16px rgba(34,139,34,0); }
  100% { box-shadow: 0 0 0 0 rgba(34,139,34,0), 0 0 0 4px rgba(34,139,34,0.15); }
}
@keyframes gg-pulse-urgent {
  0%   { box-shadow: 0 0 0 0 rgba(220,38,38,0.5), 0 0 0 4px rgba(220,38,38,0.15); }
  70%  { box-shadow: 0 0 0 12px rgba(220,38,38,0), 0 0 0 16px rgba(220,38,38,0); }
  100% { box-shadow: 0 0 0 0 rgba(220,38,38,0), 0 0 0 4px rgba(220,38,38,0.15); }
}
.gg-pulse { animation: gg-pulse-ring 1.8s ease-in-out infinite; }
.gg-pulse-urgent { animation: gg-pulse-urgent 1.2s ease-in-out infinite; }
@keyframes gg-arrow-bounce {
  0%, 100% { transform: translateY(0); }
  50%       { transform: translateY(6px); }
}
.gg-arrow { animation: gg-arrow-bounce 1.2s ease-in-out infinite; }
@keyframes gg-fade-in {
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0); }
}
.gg-fade { animation: gg-fade-in 0.4s ease-out forwards; }
`;

// ── Guide callout bubble ─────────────────────────────────────────────────────────

function GuideBubble({ text, action }: { text: string; action?: string }) {
  return (
    <div className="flex items-start gap-2.5 px-4 py-3 rounded-2xl border mb-4 gg-fade"
      style={{ background: "rgba(34,139,34,0.06)", borderColor: "#228B2230" }}>
      <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
        style={{ background: "#228B22", color: "white", fontSize: "13px" }}>✦</div>
      <div>
        <p className="text-sm leading-relaxed text-slate-700">{text}</p>
        {action && (
          <p className="text-xs font-semibold mt-1.5 flex items-center gap-1" style={{ color: "#228B22" }}>
            <span className="gg-arrow inline-block">↓</span> {action}
          </p>
        )}
      </div>
    </div>
  );
}

// ── Step 1: Welcome ──────────────────────────────────────────────────────────────

function StepWelcome({ onNext }: { onNext: () => void }) {
  return (
    <div className="space-y-5 gg-fade">
      <div className="text-center pb-2">
        <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, #1c4428, #228B22)" }}>
          <Leaf size={28} className="text-white" />
        </div>
        <h1 className="text-3xl font-bold mb-2" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          Welcome to Green Guardian AI
        </h1>
        <p className="text-muted-foreground max-w-md mx-auto leading-relaxed">
          This is a guided demo of how Green Guardian works for a real course superintendent.
          You'll see live AI decisions made for <strong>Hal Gray</strong> at The Legends at Chateau Elan.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { icon: CloudSun, label: "Live Weather", desc: "Pulls real conditions from Open-Meteo — no manual input" },
          { icon: Sparkles, label: "AI Decisions", desc: "Recommendations update automatically as conditions change" },
          { icon: Calendar, label: "One-Tap Plan", desc: "Accept decisions → they appear on your calendar instantly" },
        ].map(({ icon: Icon, label, desc }) => (
          <div key={label} className="p-4 rounded-2xl border border-border bg-card text-center">
            <div className="w-10 h-10 rounded-xl mx-auto mb-2 flex items-center justify-center" style={{ background: "#228B2210" }}>
              <Icon size={18} style={{ color: "#228B22" }} />
            </div>
            <div className="font-semibold text-sm mb-1">{label}</div>
            <div className="text-xs text-muted-foreground leading-snug">{desc}</div>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-2xl border" style={{ background: "#fffbeb", borderColor: "#d9770640" }}>
        <div className="flex items-center gap-3">
          <Trophy size={18} style={{ color: "#d97706" }} />
          <div>
            <div className="font-semibold text-sm" style={{ color: "#92400e" }}>
              Demo Scenario: {DEMO.event} in {DEMO.daysToEvent} days
            </div>
            <div className="text-xs" style={{ color: "#b45309" }}>
              Pencross Bent Grass · Target Stimp 10.5 · Braselton, GA · July heat & humidity
            </div>
          </div>
        </div>
      </div>

      <button onClick={onNext}
        className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl text-base font-bold text-white gg-pulse"
        style={{ background: "#228B22" }}>
        Start the Demo <ChevronRight size={18} />
      </button>
    </div>
  );
}

// ── Step 2: Morning Conditions Brief ────────────────────────────────────────────

function StepConditions({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const w = DEMO.weather;

  return (
    <div className="space-y-4 gg-fade">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{DEMO.date}</p>
        <h2 className="text-2xl font-bold mt-0.5" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          Good morning, {DEMO.super}.
        </h2>
        <p className="text-sm text-muted-foreground">{DEMO.course}</p>
      </div>

      <GuideBubble
        text="Every morning, Green Guardian pulls live conditions for your course location. Here's what's happening right now at The Legends."
        action="Review today's conditions, then click Continue"
      />

      <div className="bg-card rounded-2xl border border-border p-4">
        <div className="flex items-end gap-4 mb-4">
          <div>
            <div className="text-5xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>{w.temp}°</div>
            <div className="text-sm text-muted-foreground">Feels like {w.feelsLike}°F</div>
          </div>
          <div className="grid grid-cols-3 gap-2 flex-1">
            {[
              { icon: Droplets, label: "Humidity", val: `${w.humidity}%`, warn: true },
              { icon: Thermometer, label: "Dew Point", val: `${w.dewPoint}°F`, warn: true },
              { icon: Leaf, label: "Soil Temp", val: `${w.soilTemp}°F`, warn: true },
            ].map(({ icon: Icon, label, val, warn }) => (
              <div key={label} className="text-center p-2.5 rounded-xl" style={{ background: warn ? "#fef2f210" : "var(--muted)", border: warn ? "1px solid #dc262620" : undefined }}>
                <Icon size={12} className="mx-auto mb-0.5" style={{ color: warn ? "#dc2626" : "var(--muted-foreground)" }} />
                <div className="text-[10px] text-muted-foreground">{label}</div>
                <div className="text-sm font-bold tabular-nums" style={{ color: warn ? "#dc2626" : "var(--foreground)", fontFamily: "'DM Mono', monospace" }}>{val}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          {[
            { label: "Dollar Spot: HIGH RISK", color: "#dc2626" },
            { label: "Heat Stress: HIGH", color: "#d97706" },
            { label: "Brown Patch: MODERATE", color: "#f59e0b" },
          ].map(({ label, color }) => (
            <div key={label} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
              style={{ background: color + "15", color }}>
              <AlertTriangle size={9} /> {label}
            </div>
          ))}
        </div>

        <div className="flex gap-1">
          {DEMO.forecast.map(d => (
            <div key={d.day} className="flex-1 text-center rounded-xl py-2" style={{ background: "var(--muted)" }}>
              <div className="text-[9px] font-bold text-muted-foreground">{d.day}</div>
              <div className="text-xs font-bold mt-0.5">{d.hi}°</div>
              <div className="text-[9px] text-muted-foreground">{d.lo}°</div>
              <div className="text-[9px] font-semibold mt-0.5"
                style={{ color: d.rain > 55 ? "#2563eb" : d.rain > 35 ? "#d97706" : "#228B22" }}>
                {d.rain}%
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[
          { val: "3", label: "Urgent actions", color: "#dc2626" },
          { val: "10.1", label: "Est. Stimp (target 10.5)", color: "#d97706" },
          { val: `${DEMO.daysToEvent}d`, label: "Until Member-Guest", color: "#228B22" },
        ].map(({ val, label, color }) => (
          <div key={label} className="text-center p-3 rounded-xl border"
            style={{ background: color + "08", borderColor: color + "25" }}>
            <div className="text-xl font-bold" style={{ color, fontFamily: "'Libre Baskerville', serif" }}>{val}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5 leading-snug">{label}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <button onClick={onBack} className="px-4 py-3 rounded-xl border border-border text-sm hover:bg-muted">
          <ChevronLeft size={14} className="inline mr-1" /> Back
        </button>
        <button onClick={onNext}
          className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-white gg-pulse"
          style={{ background: "#228B22" }}>
          See AI Decisions <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

// ── Step 3: AI Recommendations with Accept flow ──────────────────────────────────

function StepDecisions({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<string>("r1");
  const hasAccepted = accepted.size > 0;

  const toggle = (id: string) => {
    setAccepted(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-4 gg-fade">
      <div>
        <h2 className="text-xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          Your top priorities for this week
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          AI-generated from your live weather, grass type ({DEMO.grass}), and the upcoming {DEMO.event}.
        </p>
      </div>

      <GuideBubble
        text="These recommendations are generated by the AI engine — each one shows exactly WHY it was flagged, linked to real weather readings and your course profile."
        action="Click each card to expand, then click 'Accept & Schedule' to add it to your plan"
      />

      <div className="space-y-3">
        {DEMO_RECS.map(rec => {
          const isAcc = accepted.has(rec.id);
          const isOpen = expanded === rec.id;
          const Icon = rec.icon;
          const urgColors = {
            urgent: { bg: "#fef2f2", border: "#dc262630", label: "#dc2626" },
            high: { bg: "#fffbeb", border: "#d9770630", label: "#d97706" },
            recommended: { bg: "#f0fdf4", border: "#228B2230", label: "#228B22" },
          };
          const uc = urgColors[rec.urgency];

          return (
            <div key={rec.id} className="rounded-2xl border overflow-hidden transition-all"
              style={{ borderColor: isAcc ? "#228B2250" : uc.border }}>
              <div className="h-1" style={{ background: isAcc ? "#228B22" : rec.color }} />
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: isAcc ? "#228B2215" : uc.bg }}>
                    <Icon size={16} style={{ color: isAcc ? "#228B22" : rec.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full capitalize"
                        style={{ background: uc.bg, color: uc.label }}>
                        {rec.urgency}
                      </span>
                      {isAcc && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#f0fdf4", color: "#228B22" }}>✓ Accepted</span>}
                    </div>
                    <h3 className="font-bold text-sm leading-snug">{rec.title}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                      <Clock size={9} /> {rec.timing}
                    </p>
                  </div>
                  <button onClick={() => setExpanded(isOpen ? "" : rec.id)} className="p-1 text-muted-foreground flex-shrink-0 text-sm">{isOpen ? "▲" : "▼"}</button>
                </div>

                <p className="text-xs text-slate-600 mt-2.5 leading-relaxed pl-12">{rec.reason}</p>

                {isOpen && (
                  <div className="mt-3 pt-3 border-t border-border space-y-3 pl-12">
                    <div className="space-y-1.5">
                      {rec.bullets.map((b, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs">
                          <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: rec.color }} />
                          <span className="text-slate-600 leading-relaxed">{b}</span>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { icon: TrendingUp, l: "Stimp effect", v: rec.stimpEffect },
                        { icon: Clock, l: "Labor",         v: rec.labor },
                        { icon: Leaf, l: "Turf health",   v: rec.stimpEffect.includes("Prevents") ? rec.stimpEffect : "Positive" },
                        { icon: DollarSign, l: "Cost est.", v: rec.cost },
                      ].map(({ icon: IIcon, l, v }) => (
                        <div key={l} className="rounded-xl p-2.5" style={{ background: "var(--muted)" }}>
                          <div className="flex items-center gap-1 mb-0.5"><IIcon size={9} className="text-muted-foreground" /><span className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{l}</span></div>
                          <div className="text-xs font-semibold">{v}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-3 pl-12">
                  <button onClick={() => toggle(rec.id)}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${rec.id === "r1" && !isAcc ? "gg-pulse-urgent" : isAcc ? "" : "gg-pulse"}`}
                    style={isAcc
                      ? { background: "#f0fdf4", color: "#228B22", border: "1px solid #228B2230" }
                      : { background: rec.id === "r1" ? "#dc2626" : "#228B22", color: "white" }}>
                    <Check size={13} />
                    {isAcc ? "Accepted ✓" : "Accept & Schedule"}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex gap-2">
        <button onClick={onBack} className="px-4 py-3 rounded-xl border border-border text-sm hover:bg-muted">
          <ChevronLeft size={14} className="inline" /> Back
        </button>
        <button onClick={onNext} disabled={!hasAccepted}
          className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-white transition-all ${hasAccepted ? "gg-pulse" : "opacity-40 cursor-not-allowed"}`}
          style={{ background: "#228B22" }}>
          {!hasAccepted ? "Accept at least one to continue" : `Continue with ${accepted.size} accepted →`}
        </button>
      </div>
    </div>
  );
}

// ── Step 4: Calendar / Plan scheduling ──────────────────────────────────────────

function StepCalendar({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const [applied, setApplied] = useState(false);

  const weekDays = [
    { day: "Mon Jul 6",  tasks: ["Apply Fungicide AM", "Mow + Roll"] },
    { day: "Tue Jul 7",  tasks: ["Mow + Roll"] },
    { day: "Wed Jul 8",  tasks: ["Solid-Tine Punch", "Mow + Roll"] },
    { day: "Thu Jul 9",  tasks: ["Mow + Roll"] },
    { day: "Fri Jul 10", tasks: ["Mow + Roll", "Pre-Event Setup"] },
    { day: "Sat Jul 11", tasks: ["Mow + Roll", "Set Pins", "Event Day"] },
    { day: "Sun Jul 12", tasks: ["🏆 Member-Guest Championship"] },
  ];

  return (
    <div className="space-y-4 gg-fade">
      <div>
        <h2 className="text-xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          Accepted tasks auto-schedule into your calendar
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Green Guardian places each accepted decision on the optimal day based on weather, workload, and event timing.
        </p>
      </div>

      <GuideBubble
        text="Every accepted recommendation knows when it should happen — fungicide before rain, solid-tine venting on the calmest day, rolling every morning to hit your Stimp target."
        action="Click 'Apply Full Plan to Calendar' to see it in action"
      />

      {/* Week grid */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden">
        <div className="p-3 border-b border-border flex items-center gap-2">
          <Calendar size={14} style={{ color: "#228B22" }} />
          <span className="text-xs font-bold uppercase tracking-wide">Week of July 6–12, 2026</span>
          <span className="ml-auto text-xs text-muted-foreground">Member-Guest in {DEMO.daysToEvent}d</span>
        </div>
        <div className="grid grid-cols-7 divide-x divide-border text-[10px]">
          {weekDays.map((wd, i) => (
            <div key={wd.day} className={`p-2 ${i === 6 ? "bg-amber-50" : ""}`}>
              <div className="font-bold text-center mb-1.5 text-muted-foreground">{wd.day.split(" ")[0]}</div>
              <div className="font-medium text-center mb-1 text-[9px]">{wd.day.split(" ")[1]}</div>
              <div className="space-y-1">
                {wd.tasks.map(t => (
                  <div key={t} className={`px-1 py-0.5 rounded text-center leading-tight ${t.includes("Championship") ? "font-bold text-amber-700 bg-amber-100" : applied ? "text-white" : "text-white/80"}`}
                    style={!t.includes("Championship") ? { background: applied ? "#228B22cc" : "#228B2280" } : {}}>
                    {t}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={() => { setApplied(true); setTimeout(onNext, 1200); }}
        disabled={applied}
        className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl text-base font-bold text-white transition-all ${!applied ? "gg-pulse" : ""}`}
        style={{ background: applied ? "#16a34a" : "#228B22" }}>
        {applied
          ? <><CheckCircle2 size={18} /> Plan Applied! Opening next step…</>
          : <><Calendar size={16} /> Apply Full Plan to Calendar <ArrowRight size={15} /></>}
      </button>

      <button onClick={onBack} className="w-full py-2 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft size={13} className="inline mr-1" /> Back
      </button>
    </div>
  );
}

// ── Step 5: Smart Notes with AI tagging ──────────────────────────────────────────

function StepNotes({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const [noteText, setNoteText] = useState("");
  const [saved, setSaved] = useState(false);
  const [useSuggested, setUseSuggested] = useState(false);

  const detectedTags = noteText.toLowerCase().includes("dollar spot") || noteText.toLowerCase().includes("fungus")
    ? DEMO_TAGS
    : noteText.toLowerCase().includes("verticut") || noteText.toLowerCase().includes("grain")
      ? ["verticut", "fairways", "maintenance"]
      : noteText.length > 20
        ? ["general"]
        : [];

  const fillSuggested = () => { setNoteText(DEMO_NOTE); setUseSuggested(true); };
  const saveNote = () => { if (!noteText.trim()) return; setSaved(true); setTimeout(onNext, 1200); };

  return (
    <div className="space-y-4 gg-fade">
      <div>
        <h2 className="text-xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          Smart Notes teach the AI your course
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Notes you write are analyzed for keywords. Disease observations, spray records, and conditions directly influence future recommendations.
        </p>
      </div>

      <GuideBubble
        text="When you log a note mentioning 'Dollar Spot on #14 green', Green Guardian upgrades the urgency of your fungicide recommendation and pre-populates your next Chemical Prescription."
        action="Try typing a note, or use the suggested observation below"
      />

      <div className="bg-card rounded-2xl border border-border p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Field Observation Note</span>
          <span className="text-xs text-muted-foreground">{DEMO.date}</span>
        </div>

        <textarea
          value={noteText}
          onChange={e => { setNoteText(e.target.value); setSaved(false); }}
          placeholder="e.g. Noticed early dollar spot on #14 green, SE corner…"
          rows={4}
          className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
        />

        {/* Suggested note button */}
        {!useSuggested && (
          <button onClick={fillSuggested}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg border text-xs font-medium gg-pulse"
            style={{ borderColor: "#228B2240", color: "#228B22", background: "#f0fdf4" }}>
            <StickyNote size={12} /> Use suggested observation →
          </button>
        )}

        {/* AI tag detection */}
        {detectedTags.length > 0 && (
          <div className="flex items-start gap-2 p-3 rounded-xl border" style={{ background: "#f5f0ff", borderColor: "#8e44ad30" }}>
            <Sparkles size={13} style={{ color: "#8e44ad" }} className="flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold mb-1.5" style={{ color: "#8e44ad" }}>AI detected tags — this note will influence recommendations:</div>
              <div className="flex flex-wrap gap-1.5">
                {detectedTags.map(t => (
                  <span key={t} className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: "#8e44ad15", color: "#8e44ad" }}>{t}</span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <button
        onClick={saveNote}
        disabled={!noteText.trim() || saved}
        className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-bold text-white transition-all ${noteText.trim() && !saved ? "gg-pulse" : ""}`}
        style={{ background: saved ? "#16a34a" : "#228B22", opacity: !noteText.trim() ? 0.5 : 1 }}>
        {saved
          ? <><CheckCircle2 size={18} /> Note Saved — AI Learning Updated!</>
          : <><BookOpen size={16} /> Save Note & Update AI <ArrowRight size={15} /></>}
      </button>

      <button onClick={onBack} className="w-full py-2 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft size={13} className="inline mr-1" /> Back
      </button>
    </div>
  );
}

// ── Step 6: Done ────────────────────────────────────────────────────────────────

function StepDone({ onSignUp, onSignIn }: { onSignUp: () => void; onSignIn: () => void }) {
  return (
    <div className="space-y-5 gg-fade text-center">
      <div>
        <div className="w-20 h-20 rounded-full mx-auto mb-4 flex items-center justify-center"
          style={{ background: "#228B22" }}>
          <CheckCircle2 size={36} className="text-white" />
        </div>
        <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          That's Green Guardian in a nutshell.
        </h2>
        <p className="text-muted-foreground max-w-md mx-auto leading-relaxed">
          From morning weather briefing to AI-prioritized decisions to scheduled calendar tasks — all in under 2 minutes a day.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 text-left">
        {[
          { icon: CloudSun,   label: "Live Weather", desc: "Open-Meteo API — real data, always fresh" },
          { icon: Sparkles,   label: "AI Decisions",  desc: "Tuned to your grass, climate, and events" },
          { icon: Calendar,   label: "Smart Calendar", desc: "One-tap scheduling from accepted recs" },
          { icon: BookOpen,   label: "Notes Learning", desc: "Your observations train the AI over time" },
          { icon: ShieldCheck, label: "Disease Library", desc: "8 diseases with course-specific prescriptions" },
          { icon: Users,       label: "Staff Scheduling", desc: "Assign tasks and send weekly schedules" },
        ].map(({ icon: Icon, label, desc }) => (
          <div key={label} className="flex items-start gap-2.5 p-3 rounded-xl border border-border bg-card">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "#228B2212" }}>
              <Icon size={13} style={{ color: "#228B22" }} />
            </div>
            <div>
              <div className="text-xs font-bold">{label}</div>
              <div className="text-[11px] text-muted-foreground leading-snug mt-0.5">{desc}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2 pt-2">
        <button onClick={onSignUp}
          className="w-full py-4 rounded-2xl text-base font-bold text-white gg-pulse"
          style={{ background: "#228B22" }}>
          Start Your Free 30-Day Trial →
        </button>
        <button onClick={onSignIn}
          className="w-full py-3 rounded-2xl text-sm font-semibold border border-border hover:bg-muted">
          Already have an account? Sign In
        </button>
      </div>
    </div>
  );
}

// ── Main GuidedDemoPage ──────────────────────────────────────────────────────────

interface GuidedDemoPageProps {
  onSignUp: () => void;
  onSignIn: () => void;
  onBack: () => void;
}

export function GuidedDemoPage({ onSignUp, onSignIn, onBack }: GuidedDemoPageProps) {
  const [step, setStep] = useState(0);

  // Inject pulse animations
  useEffect(() => {
    const el = document.getElementById("gg-demo-styles");
    if (!el) {
      const style = document.createElement("style");
      style.id = "gg-demo-styles";
      style.textContent = PULSE_STYLE;
      document.head.appendChild(style);
    }
    return () => {
      const el = document.getElementById("gg-demo-styles");
      if (el) el.remove();
    };
  }, []);

  const goNext = () => setStep(s => Math.min(s + 1, STEPS.length - 1));
  const goBack = () => {
    if (step === 0) { onBack(); return; }
    setStep(s => Math.max(s - 1, 0));
  };

  return (
    <div className="min-h-screen bg-background" style={{ fontFamily: "'Inter', sans-serif" }}>
      {/* Header */}
      <div className="sticky top-0 z-20 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={onBack} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <X size={16} />
          </button>
          <div className="flex-1 flex items-center justify-center gap-1.5">
            {STEPS.map((s, i) => (
              <div key={s.id} className="flex items-center gap-1.5">
                <div className={`w-2 h-2 rounded-full transition-all duration-300 ${i <= step ? "bg-primary scale-125" : "bg-border"}`} />
                {i < STEPS.length - 1 && (
                  <div className={`w-6 h-px transition-all duration-300 ${i < step ? "bg-primary" : "bg-border"}`} />
                )}
              </div>
            ))}
          </div>
          <div className="text-xs font-semibold text-muted-foreground w-16 text-right">
            {step + 1} / {STEPS.length}
          </div>
        </div>
        {/* Step label */}
        <div className="max-w-lg mx-auto px-4 pb-2 flex items-center gap-2">
          <span className="text-lg">{STEPS[step].emoji}</span>
          <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{STEPS[step].label}</span>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-lg mx-auto px-4 py-6 pb-16">
        {step === 0 && <StepWelcome onNext={goNext} />}
        {step === 1 && <StepConditions onNext={goNext} onBack={goBack} />}
        {step === 2 && <StepDecisions onNext={goNext} onBack={goBack} />}
        {step === 3 && <StepCalendar onNext={goNext} onBack={goBack} />}
        {step === 4 && <StepNotes onNext={goNext} onBack={goBack} />}
        {step === 5 && <StepDone onSignUp={onSignUp} onSignIn={onSignIn} />}
      </div>
    </div>
  );
}
