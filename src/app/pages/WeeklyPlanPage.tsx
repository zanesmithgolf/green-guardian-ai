import React, { useState, useMemo, useEffect } from "react";
import {
  Thermometer, Droplets, CloudRain, AlertTriangle, Check, X,
  ChevronDown, ChevronUp, Sliders, Calendar, Zap, Leaf,
  Clock, DollarSign, TrendingUp, BarChart2, Wand2, Info,
  Scissors, Sprout, Waves, ShieldCheck, ArrowRight, Trophy,
  RefreshCw, Users, BookOpen, Sparkles,
} from "lucide-react";
import { useApp, type Task } from "../App";
import { toast } from "sonner";
import { computeRecommendations, type ComputedRecommendation } from "../utils/recommendations";
import { daysUntil, isoDate } from "../utils/dates";
import { GrassTypeCombobox } from "../components/GrassTypeCombobox";
import { activeStand, standGrowthPotential, turfLabel, turfProfile, turfSusceptible } from "../lib/turfgrass";
import { fiveDayMean, forecastFromWeather, smithKernsProbability, DOLLAR_SPOT_ACTION } from "../lib/agronomy";
import { DelayOutlook } from "../components/DelayOutlook";
import { courseLocalStamp } from "../lib/weather-parse";
import { predictFrostMornings, predictRainDelay } from "../lib/delays";

// ── Types ─────────────────────────────────────────────────────────────────────

type RecStatus = "pending" | "accepted" | "adjusted" | "skipped";
type Priority  = "urgent" | "high" | "recommended" | "optional";
type RecCategory = "mow" | "groom" | "aerate" | "water" | "chemical" | "topdress" | "prep";

interface Impact {
  stimp:   string;
  health:  string;
  labor:   string;
  cost:    string;
}

interface Recommendation {
  id:       string;
  category: RecCategory;
  priority: Priority;
  title:    string;
  subtitle: string;
  why:      string[];
  detail:   string;
  impact:   Impact;
  suggestedDays: string;
  status:   RecStatus;
}

interface FacilityProfile {
  greensGrass: string;
  stimpNormal: number;
  stimpEvent:  number;
  budgetLevel: "lean" | "moderate" | "full";
  staffSize:   number;
  eventName:   string;
  eventDays:   number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const PRIORITY_CONFIG: Record<Priority, { label: string; color: string }> = {
  urgent:      { label: "Urgent",      color: "#c0392b" },
  high:        { label: "High",        color: "#d97706" },
  recommended: { label: "Recommended", color: "#228B22" },
  optional:    { label: "Optional",    color: "#64748b" },
};

const CAT_ICONS: Record<string, React.FC<{ size?: number; style?: React.CSSProperties }>> = {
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

function cardCategory(rec: ComputedRecommendation): RecCategory {
  const blob = `${rec.id} ${rec.title}`.toLowerCase();
  if (blob.includes("cold-season") || blob.includes("frost")) return "water";
  if (blob.includes("event") || blob.includes("tournament") || blob.includes("prep")) return "prep";
  if (blob.includes("topdress")) return "topdress";
  if (blob.includes("aerif") || blob.includes("tine")) return "aerate";
  if (blob.includes("mow")) return "mow";
  if (blob.includes("roll") || blob.includes("verticut") || blob.includes("groom") || blob.includes("brush")) return "groom";
  if (rec.category === "irrigation" || blob.includes("irrig") || blob.includes("syringe") || blob.includes("water")) return "water";
  if (rec.category === "chemical") return "chemical";
  return "groom";
}

function scheduleLabel(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  const weekday = date.toLocaleDateString("en-US", { weekday: "short" });
  const pretty = date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  return `${pretty} · ${iso} · ${weekday}`;
}

function toCard(rec: ComputedRecommendation, status: RecStatus = "pending"): Recommendation {
  const category = cardCategory(rec);
  const priority: Priority = rec.urgency === "urgent" ? "urgent" : rec.urgency === "recommended" ? "recommended" : "optional";
  const chemical = rec.category === "chemical";
  return {
    id: rec.id,
    category,
    priority,
    title: rec.title,
    subtitle: `${rec.area} · ${rec.category}`,
    why: [rec.reason, ...rec.basedOn.filter(Boolean)].slice(0, 5),
    detail: rec.detail,
    impact: {
      stimp: /stimp|mow|roll/i.test(rec.title) ? "See instructions" : "neutral",
      health: rec.urgency === "urgent" ? "Addresses an active risk" : "Matches current conditions",
      labor: rec.taskType === "daily" ? "Daily crew task" : "One scheduled visit",
      cost: chemical ? "Product cost" : "$0 (routine)",
    },
    suggestedDays: scheduleLabel(rec.suggestedDate),
    status,
  };
}

function mondayOfThisWeek(): Date {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  return monday;
}

function isoInRange(iso: string, start: Date, end: Date): boolean {
  const date = new Date(`${iso}T12:00:00`);
  return date >= start && date <= end;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function ClimateBar({ eventName, eventDays, greensGrass }: { eventName: string; eventDays: number; greensGrass: string }) {
  const { weather } = useApp();
  const current = weather.current;
  const temp = current?.temp ?? null;
  const feelsLike = current?.feelsLike ?? null;
  const humidity = current?.humidity ?? null;
  const dewPoint = current?.dewPoint ?? null;
  const soilTemp = current?.soilTemp ?? null;
  const todayRain = weather.daily[0]?.rain ?? null;
  const forecast = forecastFromWeather(weather);
  const model = fiveDayMean(forecast.history);
  const month = new Date().getMonth();
  const turf = turfProfile(greensGrass);
  const mean = model?.tempF ?? temp;
  const stand = activeStand(turf, mean, month);
  const gp = standGrowthPotential(turf, mean, month);
  const dollarProbability = model && turfSusceptible(turf, "dollar-spot", stand) && model.tempF >= 55 && model.tempF <= 86
    ? smithKernsProbability(model.tempF, model.relativeHumidity)
    : null;
  const nightLow = [weather.daily[0]?.lo, weather.daily[1]?.lo].filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const low = nightLow.length ? Math.min(...nightLow) : null;
  const dollarSpot = dollarProbability != null && dollarProbability >= DOLLAR_SPOT_ACTION && (gp ?? 0) >= 0.3;
  const brownPatch = stand === "cool" && turfSusceptible(turf, "brown-patch", stand) && low != null && humidity != null && low >= 68 && humidity >= 90;
  const heatStress = stand === "cool" && turf.heatStressSoilF != null && soilTemp != null && soilTemp > turf.heatStressSoilF;
  const nowLocal = weather.utcOffsetSeconds == null ? "" : courseLocalStamp(new Date(), weather.utcOffsetSeconds).slice(0, 16);
  const frostMorning = predictFrostMornings({
    hours: weather.delayHours ?? [],
    sunrises: weather.sunrises ?? [],
    nowLocal,
  })[0];
  const rainDelay = predictRainDelay({ hours: weather.delayHours ?? [], nowLocal });
  const frost = frostMorning?.likelihood === "likely" || frostMorning?.likelihood === "possible";

  const risks = [
    { label: dollarProbability == null ? "Dollar Spot n/a" : `Dollar Spot ${Math.round(dollarProbability * 100)}%`, active: dollarSpot, color: "#c0392b" },
    { label: low == null || humidity == null ? "Brown Patch n/a" : "Brown Patch", active: brownPatch, color: "#d97706" },
    { label: gp == null ? "Growth n/a" : `Growth ${Math.round(gp * 100)}%`, active: heatStress, color: "#e67e22" },
    { label: !frostMorning || frostMorning.likelihood === "unknown" ? "Frost n/a" : `Frost ${frostMorning.likelihood}`, active: frost, color: "#2563eb" },
    { label: rainDelay.status === "unknown" ? "Rain delay n/a" : rainDelay.status === "play" ? "Rain play on" : rainDelay.status === "cart-path" ? "Cart path only" : rainDelay.status === "closure" ? "Rain closure" : "Lightning hold", active: rainDelay.status === "closure" || rainDelay.status === "lightning" || rainDelay.status === "cart-path", color: "#1d4ed8" },
  ];

  const readings = [
    { icon: Thermometer, label: "Air Temp", val: temp == null ? "—" : `${temp}°F`, sub: feelsLike == null ? "Live forecast" : `Feels ${feelsLike}°F`, bad: (temp ?? 0) > 88 || (temp ?? 99) <= 40 },
    { icon: Droplets, label: "Humidity", val: humidity == null ? "—" : `${humidity}%`, sub: dewPoint == null ? "Dew point" : `Dew pt ${dewPoint}°F`, bad: (humidity ?? 0) > 72 },
    { icon: Leaf, label: "Soil Temp", val: soilTemp == null ? "—" : `${soilTemp}°F`, sub: "At surface", bad: (soilTemp ?? 0) > 78 },
    { icon: CloudRain, label: "Rain Today", val: todayRain == null ? "—" : `${todayRain}%`, sub: "Chance", bad: (todayRain ?? 0) > 60 },
  ];

  return (
    <div className="bg-card rounded-2xl border border-border p-5 mb-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "#228B22" }} />
        <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Live Climate Intelligence</span>
        <span className="ml-auto text-xs text-muted-foreground">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</span>
      </div>

      {weather.loading && !current && (
        <p className="text-sm text-muted-foreground mb-3">Loading the live forecast…</p>
      )}
      {weather.error && <p className="text-sm text-red-600 mb-3">{weather.error}</p>}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        {readings.map(({ icon: Icon, label, val, sub, bad }) => (
          <div key={label} className="rounded-xl p-3 flex flex-col gap-0.5"
            style={{ background: bad && current ? "#fef2f2" : "var(--muted)" }}>
            <div className="flex items-center gap-1.5">
              <Icon size={13} style={{ color: bad && current ? "#c0392b" : "var(--muted-foreground)" }} />
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">{label}</span>
            </div>
            <div className="text-xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: bad && current ? "#c0392b" : "var(--foreground)" }}>{val}</div>
            <div className="text-[10px] text-muted-foreground">{sub}</div>
          </div>
        ))}
      </div>

      {weather.daily.length > 0 && (
        <div className="flex gap-1.5 mb-4">
          {weather.daily.slice(0, 7).map(d => (
            <div key={`${d.day}-${d.hi}`} className="flex-1 text-center rounded-xl py-2 px-1" style={{ background: "var(--muted)" }}>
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
      )}

      <div className="flex flex-wrap gap-2">
        {risks.map(r => (
          <div key={r.label} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border"
            style={r.active
              ? { background: r.color + "15", borderColor: r.color + "40", color: r.color }
              : { background: "#f0fdf4", borderColor: "#228B2230", color: "#228B22" }}>
            {r.active ? <AlertTriangle size={10} /> : <Check size={10} />}
            {r.label}{r.label.includes("%") || r.label.endsWith("n/a") || r.label.startsWith("Frost") || r.label.startsWith("Rain") || r.label.startsWith("Cart") || r.label.startsWith("Lightning") ? "" : r.active ? ": RISK" : ": Low"}
          </div>
        ))}
        {eventName && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border"
            style={{ background: "#d9770615", borderColor: "#d9770640", color: "#d97706" }}>
            <Trophy size={10} /> {eventName} in {eventDays} day{eventDays === 1 ? "" : "s"}
          </div>
        )}
      </div>
    </div>
  );
}

function FacilityPanel({ profile, setProfile }: {
  profile: FacilityProfile;
  setProfile: (p: FacilityProfile) => void;
}) {
  const [open, setOpen] = useState(false);
  const set = (k: keyof FacilityProfile, v: FacilityProfile[keyof FacilityProfile]) => setProfile({ ...profile, [k]: v });
  const summary = [
    turfLabel(profile.greensGrass),
    `Target Stimp ${profile.stimpNormal}`,
    `${profile.staffSize} staff`,
    profile.eventName ? `${profile.eventName} in ${profile.eventDays}d` : null,
  ].filter(Boolean).join(" · ");

  return (
    <div className="bg-card rounded-2xl border border-border mb-4">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-muted/50 transition-colors">
        <Sliders size={16} style={{ color: "#228B22" }} />
        <div className="flex-1">
          <div className="text-sm font-bold">Facility Profile</div>
          <div className="text-xs text-muted-foreground mt-0.5">{summary}</div>
        </div>
        <span className="text-xs text-muted-foreground mr-1">Adjust</span>
        {open ? <ChevronUp size={15} className="text-muted-foreground" /> : <ChevronDown size={15} className="text-muted-foreground" />}
      </button>

      {open && (
        <div className="border-t border-border p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Greens Grass Type</label>
            <GrassTypeCombobox ariaLabel="Greens grass type" value={profile.greensGrass} onChange={grass => set("greensGrass", grass)} />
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
              <select value={profile.budgetLevel} onChange={e => set("budgetLevel", e.target.value as FacilityProfile["budgetLevel"])}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                <option value="lean">Lean — minimize spend</option>
                <option value="moderate">Moderate — balanced</option>
                <option value="full">Full — best outcome</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Maintenance Staff</label>
              <input type="number" min={0} max={40} value={profile.staffSize}
                onChange={e => set("staffSize", +e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Upcoming Event</label>
              <input value={profile.eventName} placeholder="None scheduled"
                onChange={e => set("eventName", e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Days Until Event</label>
              <input type="number" min={0} value={profile.eventDays} disabled={!profile.eventName}
                onChange={e => set("eventDays", +e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none disabled:opacity-50" />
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
      <div className="p-4">
        <div className="flex items-start gap-3">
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

        <div className="flex flex-wrap gap-2 mt-3">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Calendar size={11} /> <span className="font-medium text-foreground">{rec.suggestedDays.split(" · ")[0]}</span>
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

      {expanded && (
        <div className="border-t border-border px-4 pt-4 pb-4 space-y-4">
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

          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1.5">Application Instructions</div>
            <p className="text-sm leading-relaxed text-slate-700">{rec.detail}</p>
          </div>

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
  const monday = mondayOfThisWeek();
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const dateForWeekday = (day: string) => {
    const offsets: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
    const date = new Date(monday);
    date.setDate(monday.getDate() + (offsets[day] ?? 0));
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const schedule: Record<string, string[]> = { Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [], Sun: [] };

  const taskDates = (rec: Recommendation): string[] => {
    const iso = rec.suggestedDays.match(/\d{4}-\d{2}-\d{2}/)?.[0];
    if (iso) return [iso];
    const text = rec.suggestedDays.toLowerCase();
    if (text.includes("every") || text.includes("daily") || text.includes("nightly")) return days.map(dateForWeekday);
    const matched = days.filter(day => text.includes(day.toLowerCase()));
    return (matched.length ? matched : ["Mon"]).map(dateForWeekday);
  };

  accepted.forEach(rec => {
    taskDates(rec).forEach(iso => {
      if (!isoInRange(iso, monday, sunday)) return;
      const label = new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" });
      if (schedule[label]) schedule[label].push(rec.title);
    });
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

    const newTasks: Task[] = [];
    accepted.forEach(rec => {
      const dates = taskDates(rec);
      dates.forEach(date => {
        newTasks.push({
          id: `wp-${rec.id}-${date}-${Math.random().toString(36).slice(2, 8)}`,
          title: rec.title,
          date,
          type: CAT_TO_TYPE[rec.category] ?? "weekly",
          area: CAT_TO_AREA[rec.category] ?? "greens",
          assignedTo: [],
          status: "pending",
          notes: rec.detail,
          priority: rec.priority === "urgent" || rec.priority === "high" ? "high" : "medium",
        });
      });
    });

    setTasks(prev => [...prev, ...newTasks]);
    setAdded(true);
    toast.success(`Weekly plan applied — ${newTasks.length} tasks added to calendar`, {
      description: `${accepted.length} recommendations scheduled`,
    });
    setTimeout(() => { onClose(); navigateTo("calendar"); }, 800);
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-3xl my-8">
        <div className="p-6 border-b border-border flex items-start justify-between" style={{ background: "var(--primary)" }}>
          <div>
            <div className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "rgba(255,255,255,0.6)" }}>Generated Weekly Plan</div>
            <h2 className="text-xl font-bold text-white" style={{ fontFamily: "'Libre Baskerville', serif" }}>
              {turfLabel(profile.greensGrass)} · {new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </h2>
            <p className="text-sm mt-0.5" style={{ color: "rgba(255,255,255,0.7)" }}>
              {accepted.length} accepted recommendation{accepted.length === 1 ? "" : "s"}
              {profile.eventName ? ` · ${profile.eventName} in ${profile.eventDays} days` : ""}
              {` · Target Stimp ${profile.eventName ? profile.stimpEvent : profile.stimpNormal}`}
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
                      <div className="text-xs text-muted-foreground">{r.suggestedDays.split(" · ")[0]}</div>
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
  const {
    grassConfig, courseSettings, weather, smartNotes, staff, events,
    tasks, weeklyRounds, moistureLogs, greenSpeedLogs, annualBudget, budgetEntries,
  } = useApp();

  const greensGrass = grassConfig?.find(g => g.area === "Greens")?.grassType ?? "creeping-bent-penncross";
  const targetStimp = courseSettings?.targetStimp ?? 10.5;
  const todayIso = isoDate();
  const upcoming = useMemo(() => {
    return [...events]
      .filter(event => (event?.date ?? "") >= todayIso)
      .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "") || (a.title ?? "").localeCompare(b.title ?? ""))[0];
  }, [events, todayIso]);

  const [profile, setProfile] = useState<FacilityProfile>({
    greensGrass,
    stimpNormal: targetStimp,
    stimpEvent: targetStimp,
    budgetLevel: "moderate",
    staffSize: staff.length,
    eventName: upcoming?.title ?? "",
    eventDays: upcoming ? Math.max(0, daysUntil(upcoming.date)) : 0,
  });

  useEffect(() => {
    setProfile(prev => ({
      ...prev,
      greensGrass,
      stimpNormal: targetStimp,
      staffSize: staff.length,
      eventName: upcoming?.title ?? "",
      eventDays: upcoming ? Math.max(0, daysUntil(upcoming.date)) : 0,
      stimpEvent: upcoming ? prev.stimpEvent : targetStimp,
    }));
  }, [greensGrass, targetStimp, staff.length, upcoming]);

  const influencingNotes = useMemo(() => smartNotes.filter(n => n.influencesRecs), [smartNotes]);

  const effectiveGrass = useMemo(
    () => grassConfig.map(g => g.area === "Greens" ? { ...g, grassType: profile.greensGrass } : g),
    [grassConfig, profile.greensGrass],
  );

  const engineRecs = useMemo(() => {
    if (weather.loading && !weather.current) return [];
    return computeRecommendations(
      effectiveGrass,
      weather,
      { ...courseSettings, targetStimp: profile.stimpNormal },
      tasks,
      events,
      weeklyRounds,
      {
        smartNotes, moistureLogs, greenSpeedLogs, staffCount: staff.length, annualBudget,
        budgetSpent: budgetEntries.reduce((sum, entry) => sum + (typeof entry?.amount === "number" && Number.isFinite(entry.amount) ? entry.amount : 0), 0),
      },
    );
  }, [effectiveGrass, weather, courseSettings, profile.stimpNormal, tasks, events, weeklyRounds, smartNotes, moistureLogs, greenSpeedLogs, staff.length, annualBudget, budgetEntries]);

  const [statusById, setStatusById] = useState<Record<string, RecStatus>>({});
  const [filterCat, setFilterCat] = useState<string>("all");
  const [showPlan, setShowPlan] = useState(false);
  const [generating, setGenerating] = useState(false);

  const recs = useMemo(() => {
    const cards = engineRecs.map(rec => {
      const card = toCard(rec, statusById[rec.id] ?? "pending");
      if (profile.budgetLevel === "lean" && card.category === "chemical" && rec.urgency !== "urgent") {
        card.why = [...card.why, "Budget level is lean. Confirm this preventive spray is worth the spend before ordering."];
      }
      return card;
    });
    if (profile.eventName && profile.eventDays >= 0 && profile.eventDays <= 45 && upcoming) {
      const when = scheduleLabel(upcoming.date);
      cards.unshift({
        id: `event-prep-${upcoming.id}`,
        category: "prep",
        priority: profile.eventDays <= 7 ? "urgent" : "high",
        title: `${profile.eventName} preparation`,
        subtitle: `${profile.eventDays} day${profile.eventDays === 1 ? "" : "s"} out · ${upcoming.golferCount ? `${upcoming.golferCount} golfers` : "Course event"}`,
        why: [
          `${profile.eventName} is on ${when.split(" · ")[0]}.`,
          `${profile.staffSize} staff ${profile.staffSize === 1 ? "is" : "are"} on the roster for setup.`,
          "Hold stressful cultural work that will not recover before the event.",
        ],
        detail: `Plan pins, bunker edges, and traffic flow around the live forecast. Brief the crew and keep mowing and rolling inside what the current temperatures allow. Target stimp ${profile.stimpEvent} only if the turf can take it.`,
        impact: { stimp: `Target ${profile.stimpEvent}`, health: "Keep the course playable", labor: "Prep across the week", cost: "$0–$200 (supplies)" },
        suggestedDays: when,
        status: statusById[`event-prep-${upcoming.id}`] ?? "pending",
      });
    }
    return cards;
  }, [engineRecs, statusById, profile.eventName, profile.eventDays, profile.staffSize, profile.stimpEvent, profile.budgetLevel, upcoming]);

  const update = (id: string, status: RecStatus) =>
    setStatusById(prev => ({ ...prev, [id]: status }));

  const generatePlan = () => {
    setGenerating(true);
    window.setTimeout(() => {
      setGenerating(false);
      setShowPlan(true);
    }, 400);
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
  const subtitle = profile.eventName
    ? `Climate-driven recommendations for ${turfLabel(profile.greensGrass)} · ${profile.eventName} in ${profile.eventDays} days`
    : `Climate-driven recommendations for ${turfLabel(profile.greensGrass)}`;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-28 lg:pb-8">
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            Weekly Maintenance Plan
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">{subtitle}</p>
        </div>
        <button onClick={() => setStatusById({})}
          className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Reset">
          <RefreshCw size={15} />
        </button>
      </div>

      <ClimateBar eventName={profile.eventName} eventDays={profile.eventDays} greensGrass={profile.greensGrass} />
      <div className="mb-4">
        <DelayOutlook />
      </div>
      <FacilityPanel profile={profile} setProfile={setProfile} />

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

      <div className="space-y-3 mb-6">
        {visible.length === 0 && (
          <div className="bg-card rounded-2xl border border-border p-6 text-sm text-muted-foreground text-center">
            {weather.loading && !weather.current
              ? "Waiting for the live forecast before building this week’s plan."
              : "Nothing in this category conflicts with the current forecast."}
          </div>
        )}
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

      {influencingNotes.length > 0 && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border mb-4 text-xs font-medium"
          style={{ background: "#f5f0ff", borderColor: "#8e44ad30", color: "#8e44ad" }}>
          <Sparkles size={13} />
          AI is using {influencingNotes.length} Smart Note{influencingNotes.length !== 1 ? "s" : ""} to personalize these recommendations
          <BookOpen size={12} className="ml-1 opacity-60" />
        </div>
      )}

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

        {pendingCount > 0 && (
          <div className="flex gap-2 pt-3 border-t border-border">
            <button
              onClick={() => setStatusById(prev => {
                const next = { ...prev };
                recs.forEach(rec => { if ((next[rec.id] ?? "pending") === "pending") next[rec.id] = "accepted"; });
                return next;
              })}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border text-green-700 bg-green-50 border-green-200 hover:bg-green-100 transition-colors">
              <Check size={12} /> Accept All {pendingCount} Pending
            </button>
            <button
              onClick={() => setStatusById(prev => {
                const next = { ...prev };
                recs.forEach(rec => { if ((next[rec.id] ?? "pending") === "pending") next[rec.id] = "skipped"; });
                return next;
              })}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-border text-muted-foreground hover:bg-muted transition-colors">
              <X size={12} /> Skip Pending
            </button>
          </div>
        )}
      </div>

      {showPlan && (
        <WeeklyPlanModal recs={recs} profile={profile} notesUsed={influencingNotes.length} onClose={() => setShowPlan(false)} />
      )}
    </div>
  );
}
