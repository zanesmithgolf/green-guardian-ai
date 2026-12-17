import React, { useState, useMemo } from "react";
import {
  FlaskConical, Plus, X, Search, CheckCircle2, BookOpen,
  ChevronDown, ChevronUp, Calendar, Clock, AlertTriangle,
  Wind, Droplets, CloudRain, Thermometer, Sparkles, Info, Play,
} from "lucide-react";
import { useApp, Prescription, Task, GrassConfig } from "../App";
import { toast } from "sonner";
import { findRelatedNotes } from "../utils/smartNotes";
import { turfLabel, turfProfile, turfSusceptible, activeStand, type DiseaseKey } from "../lib/turfgrass";
import { forecastFromWeather, fiveDayMean, smithKernsProbability, sprayBlockers, DOLLAR_SPOT_ACTION, SPRAY_WIND_LIMIT_MPH } from "../lib/agronomy";

interface Disease {
  id: string; name: string; type: "fungus" | "disease" | "pest" | "weed";
  diseaseKey?: DiseaseKey;
  affectedGrass: string[]; symptoms: string; conditions: string;
  treatment: string; product: string; rate: string; timing: string;
  intervalDays: number; color: string;
  whyThisProduct: string;
}

const DISEASES: Disease[] = [
  {
    id: "d1", name: "Dollar Spot", type: "fungus", color: "#b5870c", diseaseKey: "dollar-spot",
    affectedGrass: ["Bentgrass", "Poa annua", "Bermuda", "Zoysia", "Ryegrass", "Fescue"],
    symptoms: "Silver dollar-sized tan spots on greens and fairways. White mycelium visible in early morning dew. Bleached, straw-colored lesions crossing leaf blades.",
    conditions: "Smith-Kerns model at or above 20% from a 5-day mean temperature and humidity, while the stand is growing. Most active roughly 55–86°F.",
    treatment: "Apply systemic fungicide at first sign. Increase nitrogen slightly. Improve air circulation. Avoid drought stress.",
    product: "Heritage TL", rate: "0.6 fl oz / 1,000 sqft", timing: "Every 14–21 days preventively", intervalDays: 14,
    whyThisProduct: "Heritage TL (Azoxystrobin + Tebuconazole) provides both contact and systemic activity, giving 14–21 days protection. Best-in-class for Dollar Spot on bentgrass and bermuda. Dual mode of action reduces resistance buildup.",
  },
  {
    id: "d2", name: "Brown Patch", type: "fungus", color: "#8e44ad", diseaseKey: "brown-patch",
    affectedGrass: ["Ryegrass", "Tall fescue", "Bentgrass", "Poa annua", "Kentucky bluegrass"],
    symptoms: "Large circular patches 1–3 feet diameter with brown outer ring. Center may recover giving a 'frog eye' appearance.",
    conditions: "Cool-season turf when night lows stay at or above about 68°F and relative humidity is near 90% or higher. Not the large patch disease of bermudagrass or zoysiagrass.",
    treatment: "Reduce nitrogen. Improve drainage and circulation. Apply fungicide preventively when conditions align.",
    product: "Headway G", rate: "3.0 lb / 1,000 sqft", timing: "Every 14–28 days; preventive best", intervalDays: 21,
    whyThisProduct: "Headway G (Azoxystrobin + Propiconazole) is granular for easy application and provides systemic Brown Patch control on ryegrass and fescue. Lower resistance risk vs. older DMI-only fungicides.",
  },
  {
    id: "d3", name: "Annual Bluegrass Weevil", type: "pest", color: "#c0392b",
    affectedGrass: ["Bentgrass", "Poa Annua"],
    symptoms: "Irregular yellowing and thinning. Larvae visible in soil at root zone. Adult weevils near collar edges.",
    conditions: "Spring emergence when forsythia blooms. Larvae present May–July.",
    treatment: "Apply contact insecticide for adults, systemic for larvae. Timing critical — at adult emergence.",
    product: "Acelepryn SC", rate: "6.0 fl oz / acre", timing: "Single application spring; reapply if pressure continues", intervalDays: 60,
    whyThisProduct: "Acelepryn (Chlorantraniliprole) is the gold standard for ABW — no bee toxicity, long residual, and effective against both adults and larvae in a single application.",
  },
  {
    id: "d4", name: "Pythium Blight", type: "fungus", color: "#c0392b", diseaseKey: "pythium-blight",
    affectedGrass: ["Bentgrass", "Poa annua", "Ryegrass"],
    symptoms: "Greasy, water-soaked spots. Cottony white mycelium visible in morning. Rapid spread along drainage patterns. Entire stand can collapse in 24h.",
    conditions: "Daytime air at or above about 86°F, nights staying at or above about 68°F, and humidity at or above 90%.",
    treatment: "URGENT: Apply contact fungicide immediately. Stop irrigating. Improve drainage. Do not mow until dry.",
    product: "Subdue MAXX", rate: "1.0 fl oz / 1,000 sqft", timing: "Immediately — repeat in 7 days", intervalDays: 7,
    whyThisProduct: "Subdue MAXX (Mefenoxam) is a dedicated Oomycete fungicide — the only reliable option for Pythium. Works within hours. No alternatives provide the same speed of knockdown.",
  },
  {
    id: "d5", name: "Fairy Ring", type: "fungus", color: "#16a34a",
    affectedGrass: ["All grass types"],
    symptoms: "Rings of dark green grass or mushrooms. May cause dead zones. Hydrophobic soil inside ring.",
    conditions: "Organic matter decomposition. Any turf type. Common in summer.",
    treatment: "Aerate affected area, apply wetting agent, drench with fungicide. Remove mushrooms before spore release.",
    product: "Tourney 50WDG", rate: "0.55 oz / 1,000 sqft", timing: "Curative — repeat monthly", intervalDays: 30,
    whyThisProduct: "Tourney (Metconazole) penetrates the hydrophobic soil layer created by fairy ring fungi. Pair with a wetting agent (e.g. Primer) for best results. Soil injection may be needed for severe rings.",
  },
  {
    id: "d6", name: "Crabgrass", type: "weed", color: "#b5870c",
    affectedGrass: ["All cool-season grasses"],
    symptoms: "Coarse, spreading annual grass. Flat prostrate growth. Germinates when soil reaches 55–60°F.",
    conditions: "Summer annual. Germinates spring, dies after frost. Thrives in thin, stressed turf.",
    treatment: "Pre-emergent before soil warms to 55°F. Post-emergent on young plants only.",
    product: "Dimension 0.15G", rate: "1.5 lb / 1,000 sqft", timing: "Pre-emergent — before soil temp reaches 55°F", intervalDays: 90,
    whyThisProduct: "Dimension (Dithiopyr) provides both pre- and early post-emergent crabgrass control. The granular formulation gives even distribution without calibration challenges of liquid. 60–90 day residual.",
  },
  {
    id: "d7", name: "White Grubs", type: "pest", color: "#8e44ad",
    affectedGrass: ["All grass types"],
    symptoms: "Turf pulls back like carpet, exposing C-shaped larvae. Spongy feel underfoot. Birds and skunks digging.",
    conditions: "Beetle larvae in soil June–October. Damage peaks late summer.",
    treatment: "Preventive insecticide in early summer. Curative when 10+ grubs per sq ft. Water in thoroughly.",
    product: "Acelepryn SC", rate: "6.0–13.5 fl oz / acre", timing: "June–July preventive; curative ASAP if found", intervalDays: 60,
    whyThisProduct: "Acelepryn at higher rate controls a broad spectrum of white grub species. Low mammalian toxicity, safe around course users. Apply before eggs hatch for best preventive results.",
  },
  {
    id: "d8", name: "Anthracnose", type: "fungus", color: "#2980b9", diseaseKey: "anthracnose",
    affectedGrass: ["Bentgrass", "Poa annua"],
    symptoms: "Yellow to orange leaf lesions. Black acervuli on crown and stems. Turf thins in stressed areas.",
    conditions: "Heat stress, low mowing height, compaction, drought, low nitrogen. Common on Poa annua in summer.",
    treatment: "Reduce stress factors — raise cut height, avoid drought, improve drainage. Fungicide provides partial control.",
    product: "Daconil Ultrex", rate: "4.6 oz / 1,000 sqft", timing: "Every 7–14 days during peak risk", intervalDays: 10,
    whyThisProduct: "Daconil (Chlorothalonil) is a broad-spectrum contact fungicide with excellent Anthracnose activity. Rotate with systemic fungicides to reduce resistance pressure.",
  },
  {
    id: "d9", name: "Large Patch", type: "fungus", color: "#8e44ad", diseaseKey: "large-patch",
    affectedGrass: ["Bermudagrass", "Zoysiagrass", "Centipedegrass", "St. Augustinegrass"],
    symptoms: "Large circular patches in warm-season turf in spring and fall, often with an orange or smoke-ring margin.",
    conditions: "Soil about 50–70°F in spring and fall. This is not brown patch of ryegrass or tall fescue.",
    treatment: "Time a preventive fungicide to the soil-temperature window and avoid heavy nitrogen while patches are active.",
    product: "Headway G", rate: "2–4 lb / 1,000 sqft", timing: "Spring and fall while soil is 50–70°F", intervalDays: 28,
    whyThisProduct: "A QoI plus DMI premix is a common preventive for large patch. Confirm the patch is large patch before treating warm-season turf as if it were brown patch.",
  },
  {
    id: "d10", name: "Spring Dead Spot", type: "fungus", color: "#c0392b", diseaseKey: "spring-dead-spot",
    affectedGrass: ["Bermudagrass"],
    symptoms: "Circular dead patches that appear as bermudagrass breaks dormancy. Roots are black and rotted.",
    conditions: "Infection occurs in fall while soil a few inches deep is about 55–75°F. Symptoms show the following spring.",
    treatment: "Preventive fungicide in the fall window. A spring spray does not replace the missed fall applications.",
    product: "Torque", rate: "Labeled rate", timing: "Fall, two applications about 21–28 days apart", intervalDays: 28,
    whyThisProduct: "DMI fungicides are the standard fall preventive for spring dead spot on bermudagrass. Zoysiagrass is not the primary host.",
  },
];

const TYPE_COLORS = { fungus: "#8e44ad", disease: "#c0392b", pest: "#b5870c", weed: "#16a34a" };

// ── Weather application window checker ────────────────────────────────────────

function AppWindow({ weather }: { weather: ReturnType<typeof useApp>["weather"] }) {
  const { current, daily } = weather;
  if (!current) return null;
  const wind = current.windSpeed;
  const rainToday = daily[0]?.rain ?? 0;
  const rainTomorrow = daily[1]?.rain ?? 0;
  const temp = current.temp;

  const blockers = sprayBlockers(wind, Math.max(rainToday, rainTomorrow));
  const issues = blockers.map(label => ({ label, bad: true }));
  const goodWindow = issues.length === 0 && temp > 45 && temp < 90;

  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border ${goodWindow ? "border-green-200 bg-green-50 text-green-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>
      {goodWindow ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
      {goodWindow
        ? `Good spray window — wind ${wind} mph (limit ${SPRAY_WIND_LIMIT_MPH}), rain today ${rainToday}%, ${temp}°F`
        : `Delay spray: ${issues.map(i => i.label).join(" · ")}`}
    </div>
  );
}

// ── Days since calculation ────────────────────────────────────────────────────

function daysSince(dateStr: string): number {
  const d = new Date(dateStr + "T12:00:00");
  return Math.floor((Date.now() - d.getTime()) / 86400000);
}

function nextApplicationDate(createdAt: string, intervalDays: number): string {
  const d = new Date(createdAt + "T12:00:00");
  d.setDate(d.getDate() + intervalDays);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ── Course-context reasoning ──────────────────────────────────────────────────

function turfMatches(grassType: string, disease: Disease): boolean {
  if (disease.affectedGrass.includes("All grass types")) return true;
  const turf = turfProfile(grassType);
  if (disease.affectedGrass.some(name => name.toLowerCase().includes("cool-season"))) {
    return turf.physiology === "cool" || turf.physiology === "bent-poa" || turf.physiology === "overseed-bermuda";
  }
  if (!disease.diseaseKey) {
    const type = `${grassType} ${turf.label} ${turf.scientificName}`.toLowerCase();
    return disease.affectedGrass.some(name => {
      const stem = name.toLowerCase().split(" ")[0].replace(/grass$/, "");
      return stem.length >= 3 && type.includes(stem);
    });
  }
  if (!turf.resolved) return false;
  const stand = activeStand(turf, null, new Date().getMonth());
  if (disease.diseaseKey === "spring-dead-spot") return turf.sdsHost;
  const cool = turfSusceptible(turf, disease.diseaseKey, "cool");
  const warm = turfSusceptible(turf, disease.diseaseKey, "warm");
  if (stand === "unknown") return cool || warm;
  return turfSusceptible(turf, disease.diseaseKey, stand);
}

function getCourseReasoning(disease: Disease, grassConfig: GrassConfig[], weather: ReturnType<typeof useApp>["weather"]): string {
  const current = weather.current;
  const matched = grassConfig.filter(g => turfMatches(g.grassType, disease));
  const affectedAreas = [...new Set(matched.map(g => g.area))];
  const grassNames = [...new Set(matched.map(g => turfLabel(g.grassType)))];

  const weatherNote = current
    ? ` Live air ${current.temp}°F, humidity ${current.humidity}%.`
    : "";

  if (affectedAreas.length > 0) {
    return `Affects ${affectedAreas.join(", ")} at your course (${grassNames.join(", ")}).${weatherNote}`;
  }
  return `Monitor for this issue on all turf areas.${weatherNote}`;
}

// ── Prescription card ─────────────────────────────────────────────────────────

function PrescriptionCard({ p, weather }: { p: Prescription; weather: ReturnType<typeof useApp>["weather"] }) {
  const { setPrescriptions, setTasks, tasks, smartNotes, setChemicalApplications, accountName } = useApp();
  const [open, setOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [showApplicationLog, setShowApplicationLog] = useState(false);
  const [application, setApplication] = useState({
    date: new Date().toISOString().slice(0, 10),
    location: p.area,
    product: p.product,
    rate: p.rate,
    notes: "",
  });
  const age = daysSince(p.createdAt);
  const interval = p.intervalDays ?? 14;
  const daysUntilNext = interval - age;
  const isOverdue = daysUntilNext <= 0;
  const isDueSoon = daysUntilNext > 0 && daysUntilNext <= 3;
  const scheduledDate = new Date();
  scheduledDate.setDate(scheduledDate.getDate() + Math.max(0, daysUntilNext));
  const scheduledDateString = scheduledDate.toISOString().slice(0, 10);
  const alreadyScheduled = tasks.some(task => task.title.includes(p.product) && task.status !== "completed");
  const relatedNotes = findRelatedNotes(smartNotes, `${p.problem} ${p.product} ${p.reasoning ?? ""}`, p.area, 2);

  const applyTreatment = () => {
    setApplying(true);
    setPrescriptions(prev => prev.map(px => px.id === p.id ? { ...px, createdAt: application.date } : px));
    setChemicalApplications(prev => [{
      id: `application-${Date.now()}`,
      prescriptionId: p.id,
      ...application,
      applicator: accountName,
    }, ...prev]);
    setTasks(prev => [...prev, {
      id: `apply-${p.id}-${Date.now()}`,
      title: `Applied ${application.product} — ${p.problem}`,
      date: application.date,
      type: "chemical" as const,
      area: application.location as any,
      assignedTo: [],
      status: "completed" as const,
      priority: "high" as const,
      notes: `Rate: ${application.rate}. ${p.timing}. ${application.notes}`,
      maintenanceType: "chemical",
    }]);
    setApplying(false);
    setShowApplicationLog(false);
    toast.success(`Application logged — ${application.product}`, {
      description: `${application.location} · ${application.rate} · ${application.date}`,
    });
  };

  const addToCalendar = () => {
    if (alreadyScheduled) {
      toast.info("This application is already scheduled.");
      return;
    }
    setTasks(prev => [...prev, {
      id: `schedule-${p.id}-${Date.now()}`,
      title: `Apply ${p.product} — ${p.problem}`,
      date: scheduledDateString,
      type: "chemical",
      area: p.area as Task["area"],
      assignedTo: [],
      status: "pending",
      priority: isOverdue ? "high" : "medium",
      notes: `Rate: ${p.rate}. ${p.timing}. ${p.method}`,
      recurrence: "none",
    }]);
    toast.success("Chemical application added to calendar", {
      description: `${p.product} · ${scheduledDateString}`,
    });
  };

  const safetyNote = weather.current && (weather.current.windSpeed > 10 || weather.current.temp > 88)
    ? "Delay if possible: apply below 10 mph wind and below 88°F. Follow the label, wear required PPE, observe re-entry intervals, and keep golfers clear."
    : "Follow the product label, wear required PPE, confirm nozzle calibration, observe re-entry intervals, and keep golfers clear until the application is dry.";

  return (
    <>
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-start gap-3 p-4 text-left hover:bg-muted/40 transition-colors">
        <div className="w-2 h-2 rounded-full flex-shrink-0 mt-1.5"
          style={{ background: p.status === "active" ? "#16a34a" : "var(--muted-foreground)" }} />
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-sm">{p.problem}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{p.product} · {p.area} · Started {p.createdAt}</div>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            {isOverdue ? (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-600">
                Reapplication overdue ({Math.abs(daysUntilNext)}d late)
              </span>
            ) : isDueSoon ? (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-600">
                Due in {daysUntilNext}d — {nextApplicationDate(p.createdAt, interval)}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">
                Next application: {nextApplicationDate(p.createdAt, interval)}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${p.status === "active" ? "text-green-700 bg-green-50" : "text-gray-500 bg-gray-100"}`}>
            {p.status}
          </span>
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
      </button>

      {open && (
        <div className="border-t border-border p-4 space-y-4">
          <AppWindow weather={weather} />

          <div className="grid grid-cols-2 gap-3">
            {[["Product", p.product], ["Rate", p.rate], ["Timing", p.timing], ["Method", p.method]].map(([label, val]) => (
              <div key={label}>
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</div>
                <div className="text-sm mt-0.5">{val}</div>
              </div>
            ))}
          </div>

          {p.reasoning && (
            <div className="p-3 rounded-lg border border-border" style={{ background: "var(--accent)" }}>
              <div className="flex items-center gap-1.5 mb-1 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--accent-foreground)" }}>
                <Sparkles size={11} /> Why this product?
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--accent-foreground)" }}>{p.reasoning}</p>
            </div>
          )}

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <div className="font-semibold mb-1 flex items-center gap-1.5"><AlertTriangle size={12} /> Safety and application check</div>
            {safetyNote}
          </div>

          {relatedNotes.length > 0 && (
            <div className="rounded-lg bg-muted p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold mb-2">
                <BookOpen size={12} /> Related notes
              </div>
              {relatedNotes.map(note => (
                <p key={note.id} className="text-xs text-muted-foreground mt-1">
                  <span className="font-medium text-foreground">{new Date(`${note.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}:</span> {note.content}
                </p>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              onClick={addToCalendar}
              disabled={alreadyScheduled}
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border border-border bg-card hover:bg-muted disabled:opacity-60">
              <Calendar size={13} />
              {alreadyScheduled ? "Already Scheduled" : "Add to Calendar"}
            </button>
            <button
              onClick={() => setShowApplicationLog(true)}
              disabled={applying}
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 disabled:opacity-60"
              style={{ background: applying ? "#16a34a" : "#228B22" }}>
              <Play size={13} />
              {applying ? "Logged ✓" : "Apply — Log Today"}
            </button>
          </div>
        </div>
      )}
    </div>
    {showApplicationLog && (
      <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4">
        <div className="bg-card rounded-2xl border border-border w-full max-w-md p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold">Log Actual Application</h3>
              <p className="text-xs text-muted-foreground mt-1">{p.problem}</p>
            </div>
            <button onClick={() => setShowApplicationLog(false)}><X size={18} /></button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Date</label>
              <input type="date" value={application.date} onChange={e => setApplication(v => ({ ...v, date: e.target.value }))}
                className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Location</label>
              <select value={application.location} onChange={e => setApplication(v => ({ ...v, location: e.target.value }))}
                className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm">
                {["greens", "tees", "fairways", "rough", "all"].map(area => <option key={area} value={area}>{area.charAt(0).toUpperCase() + area.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Product</label>
              <input value={application.product} onChange={e => setApplication(v => ({ ...v, product: e.target.value }))}
                className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Actual Rate</label>
              <input value={application.rate} onChange={e => setApplication(v => ({ ...v, rate: e.target.value }))}
                className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm" />
            </div>
          </div>
          <div className="mt-3">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Notes</label>
            <textarea value={application.notes} onChange={e => setApplication(v => ({ ...v, notes: e.target.value }))} rows={2}
              placeholder="Weather, tank mix, applicator observations…"
              className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm resize-none" />
          </div>
          <div className="rounded-lg bg-muted p-3 text-xs text-muted-foreground mt-3">{safetyNote}</div>
          <div className="flex gap-2 mt-4">
            <button onClick={() => setShowApplicationLog(false)} className="flex-1 py-2.5 rounded-lg border border-border text-sm">Cancel</button>
            <button onClick={applyTreatment} disabled={!application.date || !application.location || !application.product || !application.rate}
              className="flex-1 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50">Save application</button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}

// ── Disease card ──────────────────────────────────────────────────────────────

function DiseaseCard({ d, onLog, grassConfig, weather }: {
  d: Disease; onLog: (d: Disease) => void;
  grassConfig: GrassConfig[]; weather: ReturnType<typeof useApp>["weather"];
}) {
  const [open, setOpen] = useState(false);
  const courseContext = getCourseReasoning(d, grassConfig, weather);
  const current = weather.current;

  const riskLevel = (() => {
    if (!current) return "unknown";
    if (d.id === "d1" && current.humidity > 78 && current.dewPoint > 56) return "high";
    if (d.id === "d2" && current.temp > 80 && current.humidity > 80) return "high";
    if (d.id === "d4" && current.humidity > 85 && current.temp > 72) return "critical";
    if (d.id === "d1" && current.humidity > 70) return "moderate";
    return "low";
  })();

  const riskColors = { critical: "#dc2626", high: "#c0392b", moderate: "#f59e0b", low: "#16a34a", unknown: "var(--muted-foreground)" };
  const riskLabels = { critical: "⚠ CRITICAL RISK", high: "HIGH RISK", moderate: "Moderate Risk", low: "Low Risk", unknown: "Risk: Unknown" };

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="h-24 relative overflow-hidden" style={{ background: d.color + "18" }}>
        <div className="absolute inset-0 flex items-center justify-center">
          <FlaskConical size={40} style={{ color: d.color, opacity: 0.3 }} />
        </div>
        <div className="absolute inset-0 flex flex-col justify-end p-3">
          <div className="flex items-end justify-between">
            <span className="text-foreground font-bold text-sm drop-shadow">{d.name}</span>
            <div className="flex items-center gap-1.5">
              <span className="text-xs px-2 py-0.5 rounded-full font-semibold text-white capitalize"
                style={{ background: TYPE_COLORS[d.type] + "cc" }}>{d.type}</span>
              <span className="text-xs px-2 py-0.5 rounded-full font-bold"
                style={{ background: riskColors[riskLevel] + "20", color: riskColors[riskLevel], border: `1px solid ${riskColors[riskLevel]}40` }}>
                {riskLabels[riskLevel]}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="p-3">
        <div className="flex flex-wrap gap-1 mb-2">
          {d.affectedGrass.map(g => (
            <span key={g} className="text-xs px-1.5 py-0.5 rounded border border-border bg-muted">{g}</span>
          ))}
        </div>

        {/* Course context */}
        <div className="text-xs text-muted-foreground mb-2 leading-relaxed bg-muted px-2 py-1.5 rounded-lg">
          <Info size={10} className="inline mr-1 opacity-60" />
          {courseContext}
        </div>

        <p className="text-xs text-muted-foreground line-clamp-2">{d.symptoms}</p>

        <button onClick={() => setOpen(o => !o)} className="mt-2 text-xs font-semibold" style={{ color: "var(--primary)" }}>
          {open ? "Less ▲" : "Full details + treatment ▼"}
        </button>

        {open && (
          <div className="mt-2 space-y-2 border-t border-border pt-2">
            <div><span className="text-xs font-semibold text-muted-foreground">CONDITIONS: </span><span className="text-xs">{d.conditions}</span></div>
            <div><span className="text-xs font-semibold text-muted-foreground">TREATMENT: </span><span className="text-xs">{d.treatment}</span></div>
            <div className="p-2 rounded-lg text-xs" style={{ background: "var(--muted)" }}>
              <strong>{d.product}</strong> @ {d.rate} — {d.timing}
            </div>
            <div className="p-2 rounded-lg border border-border text-xs leading-relaxed" style={{ background: "var(--accent)" }}>
              <div className="flex items-center gap-1 mb-1 font-semibold" style={{ color: "var(--accent-foreground)" }}>
                <Sparkles size={10} /> Why {d.product}?
              </div>
              <span style={{ color: "var(--accent-foreground)" }}>{d.whyThisProduct}</span>
            </div>
          </div>
        )}

        <button onClick={() => onLog(d)}
          className="mt-3 w-full py-2 rounded-lg text-xs font-semibold border transition-all hover:opacity-80 active:scale-95"
          style={{ borderColor: d.color, color: d.color, background: d.color + "08" }}>
          Log & Generate Prescription
        </button>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function ChemicalsPage() {
  const { prescriptions, setPrescriptions, setTasks, grassConfig, weather, smartNotes, chemicalApplications, courseSettings, moistureLogs } = useApp();
  const [tab, setTab] = useState<"prescriptions" | "applications" | "library">("prescriptions");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [showLogModal, setShowLogModal] = useState(false);
  const [selectedDisease, setSelectedDisease] = useState<Disease | null>(null);
  const [logArea, setLogArea] = useState("greens");
  const [logNotes, setLogNotes] = useState("");
  const [logSeverity, setLogSeverity] = useState<"early" | "moderate" | "severe">("early");

  const filtered = DISEASES.filter(d => {
    const matchQuery = d.name.toLowerCase().includes(searchQuery.toLowerCase()) || d.symptoms.toLowerCase().includes(searchQuery.toLowerCase());
    const matchType = filterType === "all" || d.type === filterType;
    return matchQuery && matchType;
  });

  // Notes-based insight: find notes that mention diseases
  const diseaseNotes = useMemo(() => {
    return smartNotes.filter(n => n.influencesRecs && n.category === "disease").slice(0, 2);
  }, [smartNotes]);

  const courseSuggestions = useMemo(() => {
    return DISEASES.map(disease => {
      const matchingAreas = grassConfig.filter(config => turfMatches(config.grassType, disease));
      const matchingNotes = smartNotes.filter(note => {
        const content = `${note.content ?? ""} ${(note.tags ?? []).join(" ")}`.toLowerCase();
        return note.category === "disease" &&
          disease.name.toLowerCase().split(" ").some(word => word.length > 4 && content.includes(word));
      });
      const current = weather.current;
      const forecast = forecastFromWeather(weather);
      const model = fiveDayMean(forecast.history);
      const nightLow = [weather.daily[0]?.lo, weather.daily[1]?.lo].filter((value): value is number => Number.isFinite(value));
      const low = nightLow.length ? Math.min(...nightLow) : null;
      const weatherRisk =
        disease.id === "d1" ? Boolean(model && smithKernsProbability(model.tempF, model.relativeHumidity) >= DOLLAR_SPOT_ACTION && model.tempF >= 55 && model.tempF <= 86) :
        disease.id === "d2" ? Boolean(current && low != null && low >= 68 && current.humidity >= 90) :
        disease.id === "d4" ? Boolean(current && low != null && current.temp >= 86 && low >= 68 && current.humidity >= 90) :
        false;
      const score = matchingNotes.length * 4 + (weatherRisk ? 3 : 0) + (matchingAreas.length ? 1 : 0);
      const sprayDay = weather.daily.findIndex(day => day.rain < 30 && day.hi < 88);
      return {
        disease,
        matchingAreas,
        matchingNotes,
        weatherRisk,
        score,
        timing: sprayDay <= 0
          ? "Today, early morning if wind remains below 10 mph"
          : `${weather.daily[sprayDay]?.day ?? "Next clear day"}, early morning`,
      };
    })
      .filter(item => item.score >= 4)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [grassConfig, smartNotes, weather.current, weather.daily]);

  const openLog = (d: Disease, area?: string) => {
    setSelectedDisease(d);
    if (area) setLogArea(area.toLowerCase().includes("green") ? "greens" : area.toLowerCase().includes("tee") ? "tees" : area.toLowerCase().includes("fairway") ? "fairways" : "rough");
    setShowLogModal(true);
  };

  const submitPrescription = () => {
    if (!selectedDisease) return;
    const today = new Date().toISOString().slice(0, 10);
    const grasses = grassConfig.filter(g => turfMatches(g.grassType, selectedDisease));
    const areaGrass = grassConfig.find(config => (config?.area ?? "").toLowerCase().includes(logArea.replace(/s$/, "")))?.grassType;
    const relatedNote = findRelatedNotes(smartNotes, `${selectedDisease.name} ${selectedDisease.product}`, logArea, 1)[0];
    const latestMoisture = moistureLogs.find(log => (log?.area ?? "").toLowerCase().includes(logArea.replace(/s$/, "")));
    const climateContext = weather.current
      ? `Current conditions: ${weather.current.temp}°F, ${weather.current.humidity}% humidity, wind ${weather.current.windSpeed} mph.`
      : "Live weather is unavailable; verify conditions before application.";
    const reasoning = [
      selectedDisease.whyThisProduct,
      `Location: ${logArea}; turf: ${areaGrass ? turfLabel(areaGrass) : (grasses.length > 0 ? [...new Set(grasses.map(g => turfLabel(g.grassType)))].join(", ") : "not configured")}.`,
      `Climate zone: ${courseSettings.climateZone ?? "not set"}; soil: ${courseSettings.soilType ?? "not set"}.`,
      climateContext,
      latestMoisture ? `Recent ${latestMoisture.area} moisture: ${latestMoisture.value}%.` : "",
      relatedNote ? `Recent note considered: “${relatedNote.content.slice(0, 120)}”.` : "",
      logSeverity === "severe" ? "Severe infestation — scout and follow up in 7 days." : logSeverity === "moderate" ? "Moderate pressure — monitor closely." : "Early detection — preventive timing ideal.",
    ].filter(Boolean).join(" ");

    const p: Prescription = {
      id: `p${Date.now()}`, problem: `${selectedDisease.name} — ${logArea}`, area: logArea,
      product: selectedDisease.product, rate: selectedDisease.rate,
      timing: selectedDisease.timing, method: selectedDisease.treatment,
      createdAt: today, status: "active",
      intervalDays: selectedDisease.intervalDays,
      reasoning,
    };
    setPrescriptions(prev => [...prev, p]);

    const nextDate = new Date(); nextDate.setDate(nextDate.getDate() + 1);
    setTasks(prev => [...prev, {
      id: `task-chem-${Date.now()}`,
      title: `Apply ${selectedDisease.product} — ${selectedDisease.name} (${logArea})`,
      date: nextDate.toISOString().slice(0, 10),
      type: "chemical" as const, area: logArea as any, assignedTo: [],
      status: "pending" as const, priority: "high" as const,
      notes: `${selectedDisease.treatment}. Rate: ${selectedDisease.rate}. ${selectedDisease.timing}. ${logNotes}`.trim(),
      maintenanceType: "chemical",
    }]);

    setShowLogModal(false); setTab("prescriptions");
    setLogNotes(""); setLogArea("greens"); setLogSeverity("early");
    toast.success(`Prescription saved — ${selectedDisease.product} added to calendar for tomorrow`, {
      description: `${logArea} · ${logSeverity} severity · ${selectedDisease.rate}`,
    });
  };

  const isGoodSprayWindow = (() => {
    const c = weather.current;
    if (!c) return true;
    return c.windSpeed <= 15 && (weather.daily[0]?.rain ?? 0) < 50;
  })();

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 pb-28 lg:pb-8">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Chemicals & Disease</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Smart prescriptions, application tracking, and disease library</p>
        </div>
        <FlaskConical size={20} className="text-muted-foreground" />
      </div>

      {/* Spray window banner */}
      <div className={`flex items-center gap-3 px-4 py-3 rounded-xl mb-4 border text-sm font-medium ${isGoodSprayWindow ? "border-green-200 bg-green-50 text-green-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>
        {isGoodSprayWindow ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
        <span>
          {isGoodSprayWindow
            ? `Good spray window right now — Wind ${weather.current?.windSpeed ?? "—"} mph, Rain ${weather.daily[0]?.rain ?? "—"}% today, Temp ${weather.current?.temp ?? "—"}°F`
            : `Suboptimal spray conditions — Wind ${weather.current?.windSpeed ?? "—"} mph, Rain ${weather.daily[0]?.rain ?? "—"}% today. Consider delaying applications.`}
        </span>
      </div>

      {courseSuggestions.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-4 mb-4">
          <div className="flex items-center gap-2 mb-1">
            <Sparkles size={15} className="text-primary" />
            <h2 className="text-sm font-bold">Course-Specific Chemical Suggestions</h2>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            Suggested from your turf profile, live disease weather, and logged observations. Confirm symptoms and product labels before applying.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {courseSuggestions.map(({ disease, matchingAreas, matchingNotes, weatherRisk, timing }) => (
              <div key={disease.id} className="rounded-xl border border-border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">{disease.name}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {matchingAreas.map(area => `${area.area}: ${turfLabel(area.grassType)}`).join(" · ")}
                    </div>
                  </div>
                  <span className="text-[10px] rounded-full bg-muted px-2 py-1">
                    {matchingNotes.length ? `${matchingNotes.length} note match` : "weather risk"}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div><span className="block text-muted-foreground">Product</span><strong>{disease.product}</strong></div>
                  <div><span className="block text-muted-foreground">Rate</span><strong>{disease.rate}</strong></div>
                  <div><span className="block text-muted-foreground">Best timing</span><strong>{timing}</strong></div>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {matchingNotes[0]
                    ? `Triggered by note: “${matchingNotes[0].content.slice(0, 100)}${matchingNotes[0].content.length > 100 ? "…" : ""}”`
                    : weatherRisk
                    ? `Current ${weather.current?.humidity}% humidity and ${weather.current?.temp}°F conditions increase pressure.`
                    : "Matches configured turf species."}
                </p>
                <button onClick={() => openLog(disease, matchingNotes[0]?.area ?? matchingAreas[0]?.area)}
                  className="mt-3 w-full rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">
                  Review & Generate Prescription
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notes insights */}
      {diseaseNotes.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-4 mb-4">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles size={14} style={{ color: "#8e44ad" }} />
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Based on Your Smart Notes</span>
          </div>
          <div className="space-y-1.5">
            {diseaseNotes.map(note => (
              <div key={note.id} className="flex items-start gap-2 text-xs">
                <span className="text-muted-foreground mt-0.5">📝</span>
                <p className="leading-relaxed">
                  <span className="font-medium">{note.date.slice(5)}:</span> {note.content.slice(0, 100)}{note.content.length > 100 ? "…" : ""}
                  {note.tags.length > 0 && (
                    <span className="ml-1">
                      {note.tags.map(t => <span key={t} className="inline-block text-xs px-1 py-0.5 rounded ml-1" style={{ background: "#8e44ad15", color: "#8e44ad" }}>{t}</span>)}
                    </span>
                  )}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 mb-5 p-1 rounded-xl border border-border bg-card w-fit">
        {(["prescriptions", "applications", "library"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${tab === t ? "text-white shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            style={tab === t ? { background: "var(--primary)" } : {}}>
            {t === "prescriptions"
              ? `Active Prescriptions (${prescriptions.filter(p => p.status === "active").length})`
              : t === "applications"
              ? `Application Log (${chemicalApplications.length})`
              : "Disease & Pest Library"}
          </button>
        ))}
      </div>

      {tab === "prescriptions" && (
        <div>
          {prescriptions.length === 0
            ? <div className="text-center py-12 text-muted-foreground">
              <FlaskConical size={32} className="mx-auto mb-2 opacity-30" />
              <p>No active prescriptions. Log a problem from the Disease Library.</p>
              <button onClick={() => setTab("library")} className="mt-3 text-sm font-medium" style={{ color: "var(--primary)" }}>Browse Disease Library →</button>
            </div>
            : <div className="space-y-3">
              {prescriptions.map(p => <PrescriptionCard key={p.id} p={p} weather={weather} />)}
            </div>}
        </div>
      )}

      {tab === "applications" && (
        <div className="space-y-3">
          {chemicalApplications.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Calendar size={32} className="mx-auto mb-2 opacity-30" />
              <p>No chemical applications logged yet.</p>
              <p className="text-xs mt-1">Open a prescription and choose Apply — Log Today.</p>
            </div>
          ) : chemicalApplications.map(item => (
            <div key={item.id} className="bg-card rounded-xl border border-border p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm">{item.product}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{item.date} · {item.location} · {item.rate}</div>
                  {item.notes && <p className="text-xs mt-2">{item.notes}</p>}
                </div>
                <span className="text-xs rounded-full bg-muted px-2 py-1">{item.applicator}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "library" && (
        <div>
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search diseases, pests, symptoms..."
                className="w-full pl-8 pr-3 py-2.5 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div className="flex gap-1 flex-wrap">
              {["all", "fungus", "pest", "weed"].map(t => (
                <button key={t} onClick={() => setFilterType(t)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium capitalize border transition-all ${filterType === t ? "text-white border-transparent" : "border-border bg-card text-muted-foreground hover:bg-muted"}`}
                  style={filterType === t ? { background: (TYPE_COLORS as any)[t] || "var(--primary)" } : {}}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filtered.map(d => <DiseaseCard key={d.id} d={d} onLog={openLog} grassConfig={grassConfig} weather={weather} />)}
          </div>
        </div>
      )}

      {/* Log Prescription Modal */}
      {showLogModal && selectedDisease && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border w-full max-w-md p-6 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Log: {selectedDisease.name}</h3>
              <button onClick={() => setShowLogModal(false)}><X size={18} /></button>
            </div>

            <AppWindow weather={weather} />

            <div className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Affected Area</label>
                  <select value={logArea} onChange={e => setLogArea(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    {["greens", "fairways", "rough", "tees", "bunkers", "all"].map(a => (
                      <option key={a} value={a}>{a.charAt(0).toUpperCase() + a.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Severity</label>
                  <select value={logSeverity} onChange={e => setLogSeverity(e.target.value as any)}
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    <option value="early">Early / Preventive</option>
                    <option value="moderate">Moderate — visible symptoms</option>
                    <option value="severe">Severe — widespread</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Observation Notes</label>
                <textarea value={logNotes} onChange={e => setLogNotes(e.target.value)} rows={2}
                  placeholder="Where exactly? Estimated coverage? Anything unusual?"
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>

              <div className="p-4 rounded-xl border border-border" style={{ background: "var(--accent)" }}>
                <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--accent-foreground)" }}>Generated Prescription</div>
                <div className="space-y-1.5">
                  {[["Product", selectedDisease.product], ["Rate", selectedDisease.rate], ["Timing", selectedDisease.timing]].map(([l, v]) => (
                    <div key={l} className="flex gap-2 text-sm">
                      <span className="font-semibold w-16 flex-shrink-0">{l}:</span>
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 pt-2 border-t border-border/50">
                  <div className="flex items-center gap-1 text-xs font-semibold mb-1" style={{ color: "var(--accent-foreground)" }}>
                    <Sparkles size={10} /> Why this product?
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--accent-foreground)" }}>{selectedDisease.whyThisProduct}</p>
                </div>
                <div className="mt-3 rounded-lg bg-background/70 p-2 text-xs" style={{ color: "var(--accent-foreground)" }}>
                  <strong>Course fit:</strong> {turfLabel(grassConfig.find(config => (config?.area ?? "").toLowerCase().includes(logArea.replace(/s$/, "")))?.grassType) } · {courseSettings.climateZone?.replace("-", " ") ?? "Climate not set"} · Current humidity {weather.current?.humidity ?? "—"}%
                </div>
                <div className="mt-2 text-xs text-amber-800">
                  <strong>Safety:</strong> Follow the label, wear required PPE, verify calibration, and do not apply in rain or winds above 10 mph.
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-xs" style={{ color: "#16a34a" }}>
                  <Calendar size={11} /> Task added to calendar for tomorrow
                </div>
              </div>
            </div>

            <div className="flex gap-2 mt-4">
              <button onClick={() => setShowLogModal(false)} className="flex-1 py-2.5 rounded-lg border border-border text-sm hover:bg-muted">Cancel</button>
              <button onClick={submitPrescription}
                className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white"
                style={{ background: "var(--primary)" }}>
                Save Prescription
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
