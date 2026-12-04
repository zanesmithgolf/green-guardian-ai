import React, { useState, useMemo } from "react";
import {
  Thermometer, Droplets, Wind, CloudRain, AlertTriangle, Check, X,
  ChevronDown, ChevronUp, Sliders, Calendar, Zap, Leaf,
  Clock, DollarSign, TrendingUp, BarChart2, Wand2, Info,
  Scissors, Sprout, Waves, ShieldCheck, ArrowRight, Trophy,
  RefreshCw, Users, BookOpen, Sparkles,
} from "lucide-react";
import { useApp } from "../App";
import { toast } from "sonner";

// ── Types ─────────────────────────────────────────────────────────────────────

type RecStatus = "pending" | "accepted" | "adjusted" | "skipped";
type Priority  = "urgent" | "high" | "recommended" | "optional";

interface Impact {
  stimp:   string;   // e.g. "+0.3"
  health:  string;   // e.g. "Reduces heat stress"
  labor:   string;   // e.g. "2–3 hrs"
  cost:    string;   // e.g. "$0" | "$120"
}

interface Recommendation {
  id:       string;
  category: "mow" | "groom" | "aerate" | "water" | "chemical" | "topdress" | "prep";
  priority: Priority;
  title:    string;
  subtitle: string;
  why:      string[];          // bullet reasons
  detail:   string;            // full how-to
  impact:   Impact;
  suggestedDays: string;       // e.g. "Mon–Fri, AM"
  status:   RecStatus;
}

interface FacilityProfile {
  greensGrass: string;
  stimpNormal: number;
  stimpEvent:  number;
  budgetLevel: "lean" | "moderate" | "full";
  staffSize:   number;
  eventName:   string;
  eventDays:   number; // days until event
}

// ── Static climate snapshot (July North Georgia) ──────────────────────────────

const CLIMATE = {
  temp:      91,
  feelsLike: 99,
  humidity:  78,
  dewPoint:  65,
  rainChance:45,
  windSpeed: 6,
  soilTemp:  81,
  weekForecast: [
    { day: "Mon", hi: 92, lo: 71, rain: 30 },
    { day: "Tue", hi: 94, lo: 73, rain: 50 },
    { day: "Wed", hi: 89, lo: 69, rain: 70 },
    { day: "Thu", hi: 87, lo: 67, rain: 65 },
    { day: "Fri", hi: 90, lo: 70, rain: 35 },
    { day: "Sat", hi: 93, lo: 72, rain: 20 },
    { day: "Sun", hi: 95, lo: 74, rain: 15 },
  ],
  dollarSpotRisk:  "HIGH",
  brownPatchRisk:  "MODERATE",
  pythiumRisk:     "LOW",
  heatStressRisk:  "HIGH",
};

// ── Initial recommendations (bentgrass, July, Member-Guest 12 days out) ───────

const INITIAL_RECS: Recommendation[] = [
  {
    id: "r1",
    category: "chemical",
    priority: "urgent",
    title: "Apply Preventive Fungicide — Dollar Spot",
    subtitle: "Heritage TL · 0.6 fl oz / 1,000 sqft · Greens + Approaches",
    why: [
      `Dew point ${CLIMATE.dewPoint}°F (threshold: 60°F) — fungal infection window is open`,
      `Night lows 71–74°F all week — ideal Dollar Spot germination range`,
      `Humidity averaging ${CLIMATE.humidity}% — mycelium visible risk by Wed if untreated`,
      "Bentgrass under heat stress = lower disease threshold than usual",
    ],
    detail: "Apply Heritage TL at 0.6 fl oz/1,000 sqft early AM before dew dries. Add 0.5 oz/1,000 sqft of Civitas for additive resistance management. Do not mow greens for 4h after application. Reapply in 14 days unless conditions clear. Add Union Carbonate if Brown Patch pressure escalates mid-week.",
    impact: { stimp: "neutral", health: "Prevents 20–40% turf loss risk", labor: "2–3 hrs", cost: "$220–$280" },
    suggestedDays: "Today or tomorrow AM — do not delay past Wed",
    status: "pending",
  },
  {
    id: "r2",
    category: "mow",
    priority: "high",
    title: "Reduce Mowing Frequency — 5 Days/Week Maximum",
    subtitle: "Height: 4/32\" (0.125\") · Morning only · No afternoon cuts",
    why: [
      `Soil temp ${CLIMATE.soilTemp}°F — bentgrass in active heat stress zone (threshold 78°F)`,
      "Each mow removes carbohydrate reserve; weekly plan calls for 10.5 stimp for Member-Guest",
      "Afternoon mowing in 94°F heat accelerates wilt and crown damage",
      "Light rolling (Mon / Wed / Fri) replaces one mow each cycle without stress",
    ],
    detail: "Mow greens at 0.125\" in early morning only — before 9am when possible. Use a freshly bedknifed triplex; dull blades tear tissue and increase disease entry points in summer. Skip mowing on days with forecast rain > 50% and compensate with an extra roll the following dry morning. Do not double-cut during heat stress weeks.",
    impact: { stimp: "+0.2 vs fewer rolls", health: "Reduces summer decline risk significantly", labor: "3–4 hrs/day", cost: "$0 (routine)" },
    suggestedDays: "Mon / Tue / Thu / Fri / Sat AM",
    status: "pending",
  },
  {
    id: "r3",
    category: "groom",
    priority: "high",
    title: "Daily Light Rolling — Replace One Weekly Mow",
    subtitle: "2-roller greens roller · All 18 greens · AM only",
    why: [
      "Rolling adds 0.5–0.8 stimp without the carbohydrate stress of mowing",
      "Member-Guest target is 10.5–11.0 — rolling is the safest path to that number in July heat",
      "Reduces grain without verticutting (verticut is too stressful pre-event)",
      "Each roll pass firms surface, which also improves ball mark healing",
    ],
    detail: "Roll all greens every morning before mowing. Use a two-roller unit at moderate speed — one direction only per day, alternating N-S and E-W each day. Stop rolling if wilting is observed before 11am. Rolling doubles up on days you skip mowing. Adjust speed to 2–3 mph to avoid excessive moisture loss on dry greens.",
    impact: { stimp: "+0.5–0.8 over the week", health: "Minimal stress — best summer stimp tool", labor: "1.5–2 hrs/day", cost: "$0 (routine)" },
    suggestedDays: "Every AM, Mon–Sat",
    status: "pending",
  },
  {
    id: "r4",
    category: "groom",
    priority: "recommended",
    title: "Light Brush Grooming — Every Other Day",
    subtitle: "Groomer brushes only · No verticut blades this week",
    why: [
      "Grain building on bentgrass in July requires management but verticut is too aggressive pre-event",
      "Brushing lifts grain and cleans up surface without removing carbohydrate-bearing tissue",
      "Member-Guest is 12 days out — 7–10 day recovery needed for any blade grooming",
      "Brush grooming adds 0.2–0.3 stimp with zero recovery time",
    ],
    detail: "Install grooming brushes on your triplex reels and run every other morning pass. No verticut blades this week or next — resume light verticut (1/16\" depth) after the Member-Guest clears and conditions cool. If grain becomes objectionable, run one ultra-light needle-tine grooming pass mid-week on lowest-traffic greens only.",
    impact: { stimp: "+0.2–0.3", health: "Positive — no tissue removal", labor: "Included in mow circuit", cost: "$0" },
    suggestedDays: "Mon / Wed / Fri during mow pass",
    status: "pending",
  },
  {
    id: "r5",
    category: "aerate",
    priority: "recommended",
    title: "Solid Tine Punch (NOT Core Aeration) — This Week Only",
    subtitle: "3/8\" solid tines · 2\" spacing · All greens · One pass",
    why: [
      "Soil temp 81°F = bentgrass roots at shallowest depth of the year; core aerification now would cause 3–4 week visible damage",
      "Member-Guest in 12 days rules out any core aeration",
      "Solid tines relieve compaction and improve gas exchange without surface disruption",
      "Summer compaction from cart traffic on surrounds is elevated this week",
    ],
    detail: "Use solid tines only — 3/8\" diameter, 2\" spacing, 3\" depth. Run one pass on all 18 greens in the early morning on a calm day this week. Syringe immediately after to cool surfaces. No sand topdress needed — this is a venting operation only. Schedule core aerification for September after heat breaks. Note: if forecast shows >70% rain, push punch to next clear window.",
    impact: { stimp: "−0.2 day-of, +0.1 by day 3", health: "Improves root gas exchange significantly", labor: "4–5 hrs", cost: "$0 (in-house)" },
    suggestedDays: "Wednesday AM (lowest rain forecast this week)",
    status: "pending",
  },
  {
    id: "r6",
    category: "water",
    priority: "urgent",
    title: "Precision Irrigation — Nighttime Cycle + AM Syringe",
    subtitle: "Run full cycle 11pm–5am · Syringe greens 11am–2pm as needed",
    why: [
      `Dew point ${CLIMATE.dewPoint}°F at night = disease pressure if surface stays wet past 8am`,
      "Heat index reaching 99°F by midday — localized dry spot risk by Thursday without syringing",
      "Watering in the afternoon cooks roots (soil temp + water temp compounding)",
      "Midnight-finish cycle allows surface to dry before dew deposits — reduces fungal exposure window",
    ],
    detail: "Set main irrigation cycle to finish by 5am daily. Watch localized dry spots (especially southwest-facing greens and those near cart paths). Hand-water or syringe spots by 9am. During peak heat (11am–2pm), use hand syringe or heads for 30–60 second cycles to cool canopy — do not wet to runoff, just reduce temperature. Turn off irrigation if next-day rain forecast exceeds 70%.",
    impact: { stimp: "neutral (firm greens)", health: "Critical — prevents summer patch and heat stress", labor: "1–2 hrs syringe/day", cost: "$0 (routine)" },
    suggestedDays: "Nightly cycle every night this week",
    status: "pending",
  },
  {
    id: "r7",
    category: "topdress",
    priority: "recommended",
    title: "Ultra-Light Topdress — 1/32\" USGA Sand",
    subtitle: "Apply now · 12 days before Member-Guest · Drag & brush in",
    why: [
      "12 days provides full smoothness recovery before the event",
      "Thatch accumulation from June noted — light dilution maintains surface firmness",
      "Sand helps manage moisture at crown level, reducing Dollar Spot micro-environment",
      "Rolling after topdress accelerates incorporation — no extra equipment needed",
    ],
    detail: "Apply 1/32\" USGA-spec sand (no more — this is a light maintenance application, not a heavy post-aeration dress). Drag in immediately with a mat or brush. Roll the following morning to press sand into canopy. Mow normally after rolling. Do not topdress on the same day as fungicide application. Schedule for the calm morning after fungicide (day 2 or 3 this week).",
    impact: { stimp: "−0.3 day-of, recovers in 3–5 days", health: "Improves thatch dilution", labor: "3–4 hrs", cost: "$180–$240 (sand)" },
    suggestedDays: "Thursday AM (day after punch, forecast 65% rain — wait for window)",
    status: "pending",
  },
  {
    id: "r8",
    category: "prep",
    priority: "high",
    title: "Member-Guest Pre-Event Preparation — Begin Day 7",
    subtitle: "Final stimp push · Pin placement · Surrounds trim · Bunker edges",
    why: [
      "Member-Guest in 12 days — begin setup at T−7 to T−5 for smooth transition",
      "Rolling every morning days 7–12 will bring stimp to 11.0+ without stress if started now",
      "Event rounds estimated 120–144 golfers/day — traffic plan needs to be set by day 5",
      "Hole locations should be planned and approved by day 4 to avoid last-minute stress",
    ],
    detail: "Day 7 before event: finalize pin sheet, confirm rental items (ballwashers, tee signs, scoring). Day 5: edge all bunkers, trim cart path edges, raise rough height slightly (reduces visual roughness perception). Day 3: lower mowing to 0.118\" (3/32\") if stimp tracking below 10.5 — only if bentgrass looks healthy. Day 1: final roll AM, set pins, sweep all paths, brief all staff on tournament pace.",
    impact: { stimp: "Target 10.5–11.0 event day", health: "Normal if program followed", labor: "8–12 hrs (prep week)", cost: "$0–$200 (supplies)" },
    suggestedDays: "Begin Day 7 (July 9) — see plan below",
    status: "pending",
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

const PRIORITY_CONFIG: Record<Priority, { label: string; color: string }> = {
  urgent:      { label: "Urgent",      color: "#c0392b" },
  high:        { label: "High",        color: "#d97706" },
  recommended: { label: "Recommended", color: "#228B22" },
  optional:    { label: "Optional",    color: "#64748b" },
};

const CAT_ICONS: Record<string, React.FC<any>> = {
  mow:      Scissors,
  groom:    Sprout,
  aerate:   Zap,
  water:    Waves,
  chemical: ShieldCheck,
  topdress: Leaf,
  prep:     Trophy,
};

const CAT_COLORS: Record<string, string> = {
  mow:      "#228B22",
  groom:    "#2980b9",
  aerate:   "#8e44ad",
  water:    "#0ea5e9",
  chemical: "#c0392b",
  topdress: "#b5870c",
  prep:     "#d97706",
};

// ── Sub-components ────────────────────────────────────────────────────────────

function ClimateBar() {
  const { weather } = useApp();
  const temp      = weather.current?.temp      ?? CLIMATE.temp;
  const humidity  = weather.current?.humidity  ?? CLIMATE.humidity;
  const dewPoint  = weather.current?.dewPoint  ?? CLIMATE.dewPoint;
  const soilTemp  = weather.current?.soilTemp  ?? CLIMATE.soilTemp;
  const todayRain = weather.daily[0]?.rain     ?? CLIMATE.rainChance;

  const dollarSpot  = humidity > 72 && dewPoint > 60;
  const brownPatch  = humidity > 80 && (weather.current?.temp ?? 90) > 80;
  const heatStress  = soilTemp > 78;

  const risks = [
    { label: "Dollar Spot", active: dollarSpot, color: "#c0392b" },
    { label: "Brown Patch", active: brownPatch, color: "#d97706" },
    { label: "Heat Stress",  active: heatStress,  color: "#e67e22" },
  ];

  return (
    <div className="bg-card rounded-2xl border border-border p-5 mb-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "#228B22" }} />
        <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Live Climate Intelligence</span>
        <span className="ml-auto text-xs text-muted-foreground">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</span>
      </div>

      {/* Key readings */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        {[
          { icon: Thermometer, label: "Air Temp",   val: `${temp}°F`,      sub: `Feels ${CLIMATE.feelsLike}°F`, bad: temp > 88 },
          { icon: Droplets,    label: "Humidity",   val: `${humidity}%`,   sub: `Dew pt ${dewPoint}°F`, bad: humidity > 72 },
          { icon: Leaf,        label: "Soil Temp",  val: `${soilTemp}°F`,  sub: "At 2\" depth", bad: soilTemp > 78 },
          { icon: CloudRain,   label: "Rain Today", val: `${todayRain}%`,  sub: "Chance", bad: todayRain > 60 },
        ].map(({ icon: Icon, label, val, sub, bad }) => (
          <div key={label} className="rounded-xl p-3 flex flex-col gap-0.5"
            style={{ background: bad ? "#fef2f2" : "var(--muted)" }}>
            <div className="flex items-center gap-1.5">
              <Icon size={13} style={{ color: bad ? "#c0392b" : "var(--muted-foreground)" }} />
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">{label}</span>
            </div>
            <div className="text-xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: bad ? "#c0392b" : "var(--foreground)" }}>{val}</div>
            <div className="text-[10px] text-muted-foreground">{sub}</div>
          </div>
        ))}
      </div>

      {/* 7-day strip */}
      <div className="flex gap-1.5 mb-4">
        {CLIMATE.weekForecast.map(d => (
          <div key={d.day} className="flex-1 text-center rounded-xl py-2 px-1" style={{ background: "var(--muted)" }}>
            <div className="text-[9px] font-bold text-muted-foreground">{d.day}</div>
            <div className="text-xs font-bold mt-0.5">{d.hi}°</div>
            <div className="text-[9px] text-muted-foreground">{d.lo}°</div>
            <div className="text-[9px] font-semibold mt-0.5"
              style={{ color: d.rain > 55 ? "#2980b9" : d.rain > 35 ? "#d97706" : "#228B22" }}>
              {d.rain}%
            </div>
          </div>
        ))}
      </div>

      {/* Risk flags */}
      <div className="flex flex-wrap gap-2">
        {risks.map(r => (
          <div key={r.label} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border"
            style={r.active
              ? { background: r.color + "15", borderColor: r.color + "40", color: r.color }
              : { background: "#f0fdf4", borderColor: "#228B2230", color: "#228B22" }}>
            {r.active ? <AlertTriangle size={10} /> : <Check size={10} />}
            {r.label}: {r.active ? "RISK" : "Clear"}
          </div>
        ))}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border"
          style={{ background: "#d9770615", borderColor: "#d9770640", color: "#d97706" }}>
          <Trophy size={10} /> Member-Guest in 12 days
        </div>
      </div>
    </div>
  );
}

function FacilityPanel({ profile, setProfile }: {
  profile: FacilityProfile;
  setProfile: (p: FacilityProfile) => void;
}) {
  const [open, setOpen] = useState(false);
  const set = (k: keyof FacilityProfile, v: any) => setProfile({ ...profile, [k]: v });

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden mb-4">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-muted/50 transition-colors">
        <Sliders size={16} style={{ color: "#228B22" }} />
        <div className="flex-1">
          <div className="text-sm font-bold">Facility Profile</div>
          <div className="text-xs text-muted-foreground mt-0.5">
            {profile.greensGrass} · Target Stimp {profile.stimpNormal} (event: {profile.stimpEvent}) · {profile.staffSize} staff · {profile.eventName} in {profile.eventDays}d
          </div>
        </div>
        <span className="text-xs text-muted-foreground mr-1">Adjust</span>
        {open ? <ChevronUp size={15} className="text-muted-foreground" /> : <ChevronDown size={15} className="text-muted-foreground" />}
      </button>

      {open && (
        <div className="border-t border-border p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Greens Grass Type</label>
            <select value={profile.greensGrass} onChange={e => set("greensGrass", e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
              {["Pencross Bent Grass", "A-1 Bent Grass", "007 Bent Grass", "TifEagle Bermuda", "Zoysia — Zenith"].map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Normal Stimp Target</label>
              <input type="number" min={8} max={13} step={0.5} value={profile.stimpNormal}
                onChange={e => set("stimpNormal", +e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Event Stimp Target</label>
              <input type="number" min={8} max={13} step={0.5} value={profile.stimpEvent}
                onChange={e => set("stimpEvent", +e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Budget Level</label>
              <select value={profile.budgetLevel} onChange={e => set("budgetLevel", e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                <option value="lean">Lean — minimize spend</option>
                <option value="moderate">Moderate — balanced</option>
                <option value="full">Full — best outcome</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Maintenance Staff</label>
              <input type="number" min={1} max={20} value={profile.staffSize}
                onChange={e => set("staffSize", +e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Upcoming Event</label>
              <input value={profile.eventName} onChange={e => set("eventName", e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Days Until Event</label>
              <input type="number" min={1} value={profile.eventDays} onChange={e => set("eventDays", +e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RecCard({
  rec, onAccept, onSkip, onAdjust,
}: {
  rec: Recommendation;
  onAccept: () => void;
  onSkip: () => void;
  onAdjust: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const pc = PRIORITY_CONFIG[rec.priority];
  const Icon = CAT_ICONS[rec.category] ?? Leaf;
  const catColor = CAT_COLORS[rec.category];
  const isPending = rec.status === "pending";
  const isAccepted = rec.status === "accepted";
  const isSkipped = rec.status === "skipped";

  return (
    <div className="bg-card rounded-2xl border overflow-hidden transition-opacity"
      style={{
        borderColor: isPending ? pc.color + "30" : isAccepted ? "#228B2240" : "var(--border)",
        opacity: isSkipped ? 0.5 : 1,
      }}>
      {/* Card header */}
      <div className="p-4">
        <div className="flex items-start gap-3">
          {/* Category icon */}
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5"
            style={{ background: catColor + "15" }}>
            <Icon size={18} style={{ color: catColor }} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center flex-wrap gap-1.5 mb-1">
              <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                style={{ background: pc.color + "15", color: pc.color }}>
                {pc.label}
              </span>
              {!isPending && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full capitalize"
                  style={{ background: isAccepted ? "#228B2215" : "var(--muted)", color: isAccepted ? "#228B22" : "var(--muted-foreground)" }}>
                  {rec.status}
                </span>
              )}
            </div>
            <h3 className="font-bold text-sm leading-snug">{rec.title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{rec.subtitle}</p>
          </div>

          <button onClick={() => setExpanded(e => !e)} className="p-1 text-muted-foreground hover:text-foreground flex-shrink-0">
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>

        {/* Quick info row */}
        <div className="flex flex-wrap gap-2 mt-3">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Calendar size={11} /> <span className="font-medium text-foreground">{rec.suggestedDays}</span>
          </div>
          <div className="flex items-center gap-1 text-xs" style={{ color: catColor }}>
            <TrendingUp size={11} /> Stimp: {rec.impact.stimp}
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock size={11} /> {rec.impact.labor}
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <DollarSign size={11} /> {rec.impact.cost}
          </div>
        </div>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-border px-4 pt-4 pb-4 space-y-4">
          {/* Why this? */}
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Info size={13} style={{ color: pc.color }} />
              <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Why this recommendation?</span>
            </div>
            <div className="space-y-1.5">
              {rec.why.map((w, i) => (
                <div key={i} className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
                  <div className="w-1 h-1 rounded-full mt-1.5 flex-shrink-0" style={{ background: pc.color }} />
                  {w}
                </div>
              ))}
            </div>
          </div>

          {/* How to do it */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1.5">Application Instructions</div>
            <p className="text-sm leading-relaxed text-slate-700">{rec.detail}</p>
          </div>

          {/* Impact summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: "Stimp Effect", val: rec.impact.stimp, icon: BarChart2 },
              { label: "Turf Health",  val: rec.impact.health, icon: Leaf },
              { label: "Labor",        val: rec.impact.labor,  icon: Users },
              { label: "Cost Est.",    val: rec.impact.cost,   icon: DollarSign },
            ].map(({ label, val, icon: ImpactIcon }) => (
              <div key={label} className="rounded-xl p-2.5" style={{ background: "var(--muted)" }}>
                <div className="flex items-center gap-1 mb-0.5">
                  <ImpactIcon size={10} className="text-muted-foreground" />
                  <span className="text-[9px] font-semibold text-muted-foreground uppercase tracking-wide">{label}</span>
                </div>
                <div className="text-xs font-semibold">{val}</div>
              </div>
            ))}
          </div>

          {/* Actions */}
          {isPending && (
            <div className="flex gap-2 pt-1">
              <button onClick={onAccept}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
                style={{ background: "#228B22" }}>
                <Check size={14} /> Accept & Schedule
              </button>
              <button onClick={onAdjust}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm border border-border hover:bg-muted transition-colors">
                <Sliders size={13} /> Adjust
              </button>
              <button onClick={onSkip}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm text-muted-foreground hover:text-foreground transition-colors">
                <X size={13} /> Skip
              </button>
            </div>
          )}
          {!isPending && (
            <button onClick={() => onAdjust()}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors">
              ↩ Change decision
            </button>
          )}
        </div>
      )}

      {/* Collapsed action row (pending only) */}
      {!expanded && isPending && (
        <div className="border-t border-border flex">
          <button onClick={onAccept}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold transition-colors hover:bg-green-50"
            style={{ color: "#228B22" }}>
            <Check size={12} /> Accept
          </button>
          <div className="w-px bg-border" />
          <button onClick={onAdjust}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted">
            <Sliders size={12} /> Adjust
          </button>
          <div className="w-px bg-border" />
          <button onClick={onSkip}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted">
            <X size={12} /> Skip
          </button>
        </div>
      )}
    </div>
  );
}

// ── Weekly Plan Modal ─────────────────────────────────────────────────────────

function WeeklyPlanModal({ recs, profile, notesUsed, onClose }: {
  recs: Recommendation[];
  profile: FacilityProfile;
  notesUsed: number;
  onClose: () => void;
}) {
  const { setTasks, navigateTo } = useApp();
  const [added, setAdded] = useState(false);
  const accepted = recs.filter(r => r.status === "accepted");
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // Build ISO dates for this week starting Monday
  const today = new Date();
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7)); // rewind to Mon
  const dayOffsets: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  const dateFor = (day: string) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + (dayOffsets[day] ?? 0));
    return d.toISOString().slice(0, 10);
  };

  // Map accepted recs to days based on suggestedDays hints
  const schedule: Record<string, string[]> = {
    Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [], Sun: [],
  };

  accepted.forEach(r => {
    const d = r.suggestedDays.toLowerCase();
    if (d.includes("every") || d.includes("daily") || d.includes("nightly")) {
      days.forEach(day => schedule[day].push(r.title));
    } else {
      if (d.includes("mon")) schedule["Mon"].push(r.title);
      if (d.includes("tue")) schedule["Tue"].push(r.title);
      if (d.includes("wed")) schedule["Wed"].push(r.title);
      if (d.includes("thu")) schedule["Thu"].push(r.title);
      if (d.includes("fri")) schedule["Fri"].push(r.title);
      if (d.includes("sat")) schedule["Sat"].push(r.title);
      if (d.includes("sun")) schedule["Sun"].push(r.title);
    }
  });

  const addAllToCalendar = () => {
    const CAT_TO_TYPE: Record<string, "daily" | "weekly" | "seasonal" | "chemical" | "special"> = {
      mow: "daily", groom: "daily", aerate: "seasonal",
      water: "daily", chemical: "chemical", topdress: "seasonal", prep: "special",
    };
    const CAT_TO_AREA: Record<string, "greens" | "fairways" | "rough" | "tees" | "bunkers" | "all"> = {
      mow: "greens", groom: "greens", aerate: "greens",
      water: "all", chemical: "greens", topdress: "greens", prep: "all",
    };

    const newTasks: any[] = [];

    accepted.forEach(rec => {
      const d = rec.suggestedDays.toLowerCase();
      const isDaily = d.includes("every") || d.includes("daily") || d.includes("nightly");

      const targetDays = isDaily
        ? days
        : days.filter(day => d.includes(day.toLowerCase()));

      if (targetDays.length === 0) targetDays.push("Mon"); // fallback

      targetDays.forEach(day => {
        newTasks.push({
          id: `wp-${rec.id}-${day}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: rec.title,
          date: dateFor(day),
          type: CAT_TO_TYPE[rec.category] ?? "weekly",
          area: CAT_TO_AREA[rec.category] ?? "greens",
          assignedTo: [],
          status: "pending",
          notes: rec.detail,
          priority: rec.priority === "urgent" ? "high" : rec.priority === "high" ? "high" : "medium",
        });
      });
    });

    setTasks(prev => {
      const existingIds = new Set(prev.map(t => t.id));
      return [...prev, ...newTasks.filter(t => !existingIds.has(t.id))];
    });
    setAdded(true);
    toast.success(`Weekly plan applied — ${newTasks.length} tasks added to calendar`, {
      description: `${accepted.length} recommendations scheduled for this week`,
    });
    setTimeout(() => { onClose(); navigateTo("calendar"); }, 800);
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-3xl my-8">
        {/* Header */}
        <div className="p-6 border-b border-border flex items-start justify-between" style={{ background: "var(--primary)" }}>
          <div>
            <div className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "rgba(255,255,255,0.6)" }}>Generated Weekly Plan</div>
            <h2 className="text-xl font-bold text-white" style={{ fontFamily: "'Libre Baskerville', serif" }}>
              {profile.greensGrass} · {new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </h2>
            <p className="text-sm mt-0.5" style={{ color: "rgba(255,255,255,0.7)" }}>
              {accepted.length} accepted recommendations · Event in {profile.eventDays} days · Target Stimp {profile.stimpEvent}
            </p>
            {notesUsed > 0 && (
              <div className="flex items-center gap-1.5 mt-2 px-2 py-1 rounded-full w-fit text-xs font-semibold"
                style={{ background: "rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.9)" }}>
                <BookOpen size={10} />
                AI learned from {notesUsed} Smart Note{notesUsed !== 1 ? "s" : ""}
              </div>
            )}
          </div>
          <button onClick={onClose} className="text-white/60 hover:text-white transition-colors"><X size={20} /></button>
        </div>

        {/* Schedule grid */}
        <div className="p-6">
          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-4">Week at a Glance</div>
          <div className="grid grid-cols-7 gap-1.5">
            {days.map(day => (
              <div key={day}>
                <div className="text-xs font-bold text-center mb-1.5 py-1 rounded-lg" style={{ background: "var(--primary)", color: "white" }}>{day}</div>
                <div className="space-y-1">
                  {schedule[day].length === 0
                    ? <div className="text-center text-[9px] text-muted-foreground py-2">—</div>
                    : schedule[day].map((t, i) => (
                        <div key={i} className="text-[9px] px-1.5 py-1 rounded text-white leading-tight"
                          style={{ background: "#228B22cc" }}>{t}</div>
                      ))}
                </div>
              </div>
            ))}
          </div>

          {/* Accepted list */}
          <div className="mt-6 border-t border-border pt-5">
            <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-3">Scheduled Tasks ({accepted.length})</div>
            <div className="space-y-2">
              {accepted.map(r => {
                const Icon = CAT_ICONS[r.category] ?? Leaf;
                return (
                  <div key={r.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                    <div className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: CAT_COLORS[r.category] + "20" }}>
                      <Icon size={12} style={{ color: CAT_COLORS[r.category] }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{r.title}</div>
                      <div className="text-xs text-muted-foreground">{r.suggestedDays}</div>
                    </div>
                    <div className="text-xs text-muted-foreground">{r.impact.labor}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {accepted.length === 0 && (
            <p className="text-center text-muted-foreground text-sm py-8">
              No recommendations accepted yet. Accept at least one to generate your plan.
            </p>
          )}
        </div>

        <div className="px-6 pb-6 flex gap-3">
          <button
            onClick={addAllToCalendar}
            disabled={added || accepted.length === 0}
            className="flex-1 py-3 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 disabled:opacity-50"
            style={{ background: added ? "#16a34a" : "#228B22" }}>
            <Check size={14} className="inline mr-1.5" />
            {added ? "Added! Opening Calendar…" : `Add ${accepted.length} Task${accepted.length !== 1 ? "s" : ""} to Calendar`}
          </button>
          <button onClick={onClose} className="px-5 py-3 rounded-xl text-sm border border-border hover:bg-muted transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export function WeeklyPlanPage() {
  const { navigateTo, grassConfig, courseSettings, weather, smartNotes } = useApp();

  const greensGrass = grassConfig?.find(g => g.area === "Greens")?.grassType ?? "Pencross Bent Grass";

  const [profile, setProfile] = useState<FacilityProfile>({
    greensGrass,
    stimpNormal: courseSettings?.targetStimp ?? 10.5,
    stimpEvent:  11.0,
    budgetLevel: "moderate",
    staffSize:   5,
    eventName:   "Member-Guest",
    eventDays:   12,
  });

  // Sync profile when courseSettings change
  const targetStimp = courseSettings?.targetStimp ?? 10.5;
  React.useEffect(() => {
    setProfile(p => ({ ...p, stimpNormal: targetStimp, greensGrass }));
  }, [targetStimp, greensGrass]);

  // Smart notes that influence recommendations
  const influencingNotes = useMemo(() =>
    smartNotes.filter(n => n.influencesRecs), [smartNotes]);

  // Dynamically build recommendations from INITIAL_RECS, tweaking based on live weather + notes
  const buildDynamicRecs = (): Recommendation[] => {
    const base = INITIAL_RECS.map(r => ({ ...r, status: "pending" as RecStatus }));
    const current = weather.current;
    if (!current) return base;

    return base.map(r => {
      // Upgrade Dollar Spot to urgent if weather confirms high risk
      if (r.id === "r1" && current.humidity > 78 && current.dewPoint > 58) {
        const notesMention = influencingNotes.some(n => n.tags.some(t => t.includes("dollar spot") || t.includes("fungicide")));
        return {
          ...r,
          priority: "urgent" as Priority,
          why: [
            ...r.why,
            ...(notesMention ? [`📝 Your Smart Notes confirm active dollar spot observed on greens`] : []),
          ],
        };
      }
      // Upgrade irrigation rec if heat stress detected
      if (r.id === "r6" && (current.temp > 90 || (current.soilTemp ?? 78) > 80)) {
        return {
          ...r,
          priority: "urgent" as Priority,
          subtitle: `${r.subtitle} · Heat stress risk active — ${current.temp}°F air temp`,
        };
      }
      // Adjust mowing note based on actual soil temp
      if (r.id === "r2" && current.soilTemp) {
        return {
          ...r,
          why: r.why.map(w => w.startsWith("Soil temp") ? `Soil temp ${current.soilTemp}°F — bentgrass in active heat stress zone (threshold 78°F)` : w),
        };
      }
      // Add note influence badge to relevant recs
      const noteMatch = influencingNotes.find(n =>
        (r.category === "groom" && n.tags.some(t => t.includes("verticut") || t.includes("grain"))) ||
        (r.category === "chemical" && n.tags.some(t => t.includes("fungicide") || t.includes("disease"))) ||
        (r.category === "aerate" && n.tags.some(t => t.includes("aerat") || t.includes("compaction")))
      );
      if (noteMatch) {
        return { ...r, why: [...r.why, `📝 Smart Note (${noteMatch.date.slice(5)}): ${noteMatch.content.slice(0, 80)}…`] };
      }
      return r;
    });
  };

  const [recs, setRecs] = useState<Recommendation[]>(INITIAL_RECS);
  const [filterCat, setFilterCat] = useState<string>("all");
  const [showPlan, setShowPlan] = useState(false);
  const [generating, setGenerating] = useState(false);

  const update = (id: string, status: RecStatus) =>
    setRecs(prev => prev.map(r => r.id === id ? { ...r, status } : r));

  const generatePlan = () => {
    setGenerating(true);
    setTimeout(() => {
      const dynamic = buildDynamicRecs();
      setRecs(dynamic);
      setGenerating(false);
      setShowPlan(true);
    }, 900);
  };

  const acceptedCount = recs.filter(r => r.status === "accepted").length;
  const pendingCount  = recs.filter(r => r.status === "pending").length;

  const cats = [
    { id: "all",      label: "All" },
    { id: "mow",      label: "Mowing" },
    { id: "groom",    label: "Grooming" },
    { id: "aerate",   label: "Aeration" },
    { id: "water",    label: "Irrigation" },
    { id: "chemical", label: "Chemical" },
    { id: "topdress", label: "Topdress" },
    { id: "prep",     label: "Event Prep" },
  ];

  const visible = recs.filter(r => filterCat === "all" || r.category === filterCat);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-28 lg:pb-8">
      {/* Page header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            Weekly Maintenance Plan
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Climate-driven recommendations for {profile.greensGrass} · {profile.eventName} in {profile.eventDays} days
          </p>
        </div>
        <button onClick={() => setRecs(INITIAL_RECS)}
          className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Reset">
          <RefreshCw size={15} />
        </button>
      </div>

      {/* Climate intelligence */}
      <ClimateBar />

      {/* Facility profile */}
      <FacilityPanel profile={profile} setProfile={setProfile} />

      {/* Category filter */}
      <div className="flex gap-1 flex-wrap mb-4">
        {cats.map(c => (
          <button key={c.id} onClick={() => setFilterCat(c.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${filterCat === c.id ? "text-primary-foreground border-transparent" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
            style={filterCat === c.id ? { background: "var(--primary)" } : {}}>
            {c.label}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground self-center">
          <span className="font-semibold" style={{ color: "#228B22" }}>{acceptedCount} accepted</span>
          · {pendingCount} pending
        </div>
      </div>

      {/* Recommendation cards */}
      <div className="space-y-3 mb-6">
        {visible.map(rec => (
          <RecCard
            key={rec.id}
            rec={rec}
            onAccept={() => update(rec.id, "accepted")}
            onSkip={() => update(rec.id, "skipped")}
            onAdjust={() => update(rec.id, rec.status === "adjusted" ? "pending" : "adjusted")}
          />
        ))}
      </div>

      {/* Smart notes influence banner */}
      {influencingNotes.length > 0 && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border mb-4 text-xs font-medium"
          style={{ background: "#f5f0ff", borderColor: "#8e44ad30", color: "#8e44ad" }}>
          <Sparkles size={13} />
          AI is using {influencingNotes.length} Smart Note{influencingNotes.length !== 1 ? "s" : ""} to personalize these recommendations
          <BookOpen size={12} className="ml-1 opacity-60" />
        </div>
      )}

      {/* Generate plan CTA */}
      <div className="bg-card rounded-2xl border border-border p-5">
        <div className="flex flex-col sm:flex-row items-center gap-4 mb-4">
          <div className="flex-1 text-center sm:text-left">
            <div className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>
              Ready to apply your plan?
            </div>
            <div className="text-sm text-muted-foreground mt-0.5">
              {acceptedCount > 0
                ? `${acceptedCount} recommendation${acceptedCount !== 1 ? "s" : ""} accepted — click to review and add to your calendar`
                : "Accept recommendations above, then generate your weekly plan"}
            </div>
          </div>
          <button
            onClick={generatePlan}
            disabled={generating}
            className="flex items-center gap-2 px-6 py-3.5 rounded-xl text-base font-bold text-white transition-all hover:opacity-90 disabled:opacity-40 whitespace-nowrap"
            style={{ background: generating ? "#228B22aa" : "#228B22" }}>
            {generating
              ? <><RefreshCw size={16} className="animate-spin" /> Generating…</>
              : <><Wand2 size={16} /> Generate Smart Weekly Plan <ArrowRight size={15} /></>}
          </button>
        </div>

        {/* Accept-all shortcut */}
        {pendingCount > 0 && (
          <div className="flex gap-2 pt-3 border-t border-border">
            <button
              onClick={() => setRecs(prev => prev.map(r => r.status === "pending" ? { ...r, status: "accepted" } : r))}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border text-green-700 bg-green-50 border-green-200 hover:bg-green-100 transition-colors">
              <Check size={12} /> Accept All {pendingCount} Pending
            </button>
            <button
              onClick={() => setRecs(prev => prev.map(r => r.status === "pending" ? { ...r, status: "skipped" } : r))}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-border text-muted-foreground hover:bg-muted transition-colors">
              <X size={12} /> Skip Pending
            </button>
          </div>
        )}
      </div>

      {/* Weekly plan modal */}
      {showPlan && (
        <WeeklyPlanModal recs={recs} profile={profile} notesUsed={influencingNotes.length} onClose={() => setShowPlan(false)} />
      )}
    </div>
  );
}
