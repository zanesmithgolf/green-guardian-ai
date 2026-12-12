import { GrassConfig, CourseSettings, Task, SmartNote, MoistureLog, GreenSpeedLog } from "../App";
import { WeatherData } from "../hooks/useWeather";

export interface ComputedRecommendation {
  id: string;
  title: string;
  urgency: "urgent" | "recommended" | "upcoming";
  area: "greens" | "fairways" | "rough" | "tees" | "all";
  category: "cultural" | "chemical" | "irrigation" | "mechanical";
  reason: string;
  detail: string;
  suggestedDate: string;
  basedOn: string[];
  taskType: Task["type"];
  taskPriority: Task["priority"];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function daysSince(dateStr: string): number {
  const d = new Date(dateStr + "T12:00:00");
  return Math.floor((Date.now() - d.getTime()) / 86400000);
}

function nextWeekday(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function getMonth(): number { return new Date().getMonth(); } // 0 = Jan

function isBentgrass(g: string) { return g.toLowerCase().includes("bent"); }
function isBermuda(g: string)   { return g.toLowerCase().includes("bermuda"); }
function isZoysia(g: string)    { return g.toLowerCase().includes("zoysia"); }
function isFescue(g: string)    { return g.toLowerCase().includes("fescue"); }
function isRye(g: string)       { return g.toLowerCase().includes("rye"); }
function isPoa(g: string)       { return g.toLowerCase().includes("poa"); }

/** Returned by daysSinceTask when no matching completed task exists. */
const NEVER_RECORDED_DAYS = 9999;

function daysSinceTask(tasks: Task[], keywords: string[], area?: string): number {
  const match = tasks
    .filter(t => t.status === "completed" && (!area || t.area === area))
    .filter(t => keywords.some(kw => t.title.toLowerCase().includes(kw)))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return match ? daysSince(match.date) : NEVER_RECORDED_DAYS;
}

/** "12d since verticut", or "Never recorded" for the 9999 sentinel and any similar stand-in. */
function recorded(days: number, whenKnown: (days: number) => string): string {
  if (!Number.isFinite(days) || days >= NEVER_RECORDED_DAYS) return "Never recorded";
  return whenKnown(days);
}

/** Season bucket. month = 0-based. */
function getSeason(month: number): "winter" | "spring" | "summer" | "fall" {
  if (month <= 1 || month === 11) return "winter";
  if (month <= 4) return "spring";
  if (month <= 7) return "summer";
  return "fall";
}

// ── Estimated Stimp ───────────────────────────────────────────────────────────

const DEFAULT_SETTINGS: CourseSettings = {
  targetStimp: 10.5,
  playVolume: "medium",
  mowingHeightGreens: 7,
  rollingFrequency: "every-other",
};

export function computeEstimatedStimp(
  cs: CourseSettings | undefined,
  weather: WeatherData,
  tasks: Task[]
): number {
  const s = cs ?? DEFAULT_SETTINGS;
  // Base from mowing height: 7/32" = 9.5, each 1/32" lower = +0.35
  let stimp = 9.5 + (7 - s.mowingHeightGreens) * 0.35;

  // Rolling bonus
  if (s.rollingFrequency === "daily")        stimp += 1.0;
  else if (s.rollingFrequency === "every-other") stimp += 0.5;
  else if (s.rollingFrequency === "3x-week")    stimp += 0.25;
  // "as-needed" = 0 bonus

  // Play volume effect
  if      (s.playVolume === "tournament") stimp += 0.2;
  else if (s.playVolume === "high")       stimp -= 0.3;
  else if (s.playVolume === "low")        stimp += 0.1;

  // Live weather
  const current = weather.current;
  if (current) {
    if      (current.humidity > 80) stimp -= 0.4;
    else if (current.humidity > 70) stimp -= 0.2;
    if      (current.temp > 85)     stimp += 0.15;  // firm dry greens
    else if (current.temp < 45)     stimp -= 0.4;   // frost/wet soft greens
    else if (current.temp < 55)     stimp -= 0.2;
    if (current.soilTemp != null && current.soilTemp > 70) stimp += 0.15;
  }

  // Recent topdress (< 7 days) slows greens
  const recentTopdress = tasks.find(t =>
    t.status === "completed" &&
    t.title.toLowerCase().includes("topdress") &&
    daysSince(t.date) <= 7
  );
  if (recentTopdress) stimp -= 0.5;

  // Recent core aerification (< 14 days) significantly slows
  const recentAerify = tasks.find(t =>
    t.status === "completed" &&
    (t.title.toLowerCase().includes("aerif") || t.title.toLowerCase().includes("core aer")) &&
    daysSince(t.date) <= 14
  );
  if (recentAerify) stimp -= 1.2;

  // Recent verticut on greens (< 5 days) speeds greens
  const recentVerticut = tasks.find(t =>
    t.status === "completed" &&
    t.title.toLowerCase().includes("verticut") &&
    t.area === "greens" &&
    daysSince(t.date) <= 5
  );
  if (recentVerticut) stimp += 0.3;

  return Math.round(stimp * 10) / 10;
}

// ── Main engine ───────────────────────────────────────────────────────────────

export function computeRecommendations(
  grassConfig: GrassConfig[] | undefined,
  weather: WeatherData,
  cs: CourseSettings | undefined,
  tasks: Task[] | undefined,
  events?: Array<{ date: string; golferCount: number }>,
  weeklyRounds?: number,
  context?: {
    smartNotes?: SmartNote[];
    moistureLogs?: MoistureLog[];
    greenSpeedLogs?: GreenSpeedLog[];
  },
): ComputedRecommendation[] {
  const recs: ComputedRecommendation[] = [];
  if (!grassConfig || !weather || !tasks) return recs;
  cs = cs ?? DEFAULT_SETTINGS;

  const month = getMonth();
  const season = getSeason(month);

  // Traffic load
  const totalEventGolfers = (events ?? []).reduce((s, e) => s + (e.golferCount || 0), 0);
  const effectiveWeeklyLoad = (weeklyRounds ?? 350) + totalEventGolfers;
  const trafficHeavy     = effectiveWeeklyLoad > 600;
  const trafficVeryHeavy = effectiveWeeklyLoad > 1000;
  const trafficLight     = effectiveWeeklyLoad < 200;

  const greens    = grassConfig.find(g => g.area === "Greens")?.grassType ?? "";
  const fairways1 = grassConfig.find(g =>
    g.area.toLowerCase().includes("fairway") || g.area === "Fairways"
  )?.grassType ?? "";
  const rough  = grassConfig.find(g => g.area === "Rough")?.grassType ?? "";
  const tees   = grassConfig.find(g => g.area === "Tees" || g.area === "Tee Boxes")?.grassType ?? greens;

  const { current, daily } = weather;
  const humidity    = current?.humidity  ?? 65;
  const dewPoint    = current?.dewPoint  ?? 50;
  const temp        = current?.temp      ?? 68;
  const soilTemp    = current?.soilTemp  ?? 62;
  const coldSeason  = season === "winter" || temp < 50;
  const windSpeed   = current?.windSpeed ?? 8;
  const todayRain   = daily[0]?.rain ?? 0;
  const tomorrowRain = daily[1]?.rain ?? 0;
  const threeDayRain = Math.max(...(daily.slice(0, 3).map(d => d.rain).length ? daily.slice(0, 3).map(d => d.rain) : [0]));
  const sevenDayHighTemp = Math.max(...(daily.slice(0, 7).map(d => d.hi ?? temp)));

  const daysSinceAerify    = daysSinceTask(tasks, ["aerif"]);
  const daysSinceVerticut  = daysSinceTask(tasks, ["verticut"], "greens");
  const daysSinceTopdress  = daysSinceTask(tasks, ["topdress"]);
  const daysSinceFungicide = daysSinceTask(tasks, ["fungicide", "heritage", "headway", "daconil", "subdue"]);
  const daysSinceRolling   = daysSinceTask(tasks, ["roll"], "greens");
  const daysSinceFertilize = daysSinceTask(tasks, ["fertil", "nitrogen"]);

  const latestSpeed = context?.greenSpeedLogs?.[0];
  const estimatedStimp = latestSpeed?.value ?? computeEstimatedStimp(cs, weather, tasks);
  const stimpDelta = +(cs.targetStimp - estimatedStimp).toFixed(1);
  const latestMoisture = context?.moistureLogs?.[0];
  const recentDiseaseNote = context?.smartNotes
    ?.find(note => note.influencesRecs && note.category === "disease" && daysSince(note.date) <= 30);

  const isHeatStressed = isBentgrass(greens) && soilTemp > 78;
  const isExtremeBentStress = isBentgrass(greens) && soilTemp > 85;

  if (latestMoisture && daysSince(latestMoisture.date) <= 3 && latestMoisture.value < 22) {
    recs.push({
      id: "logged-low-moisture",
      title: `Hand-Water ${latestMoisture.area} — Logged Moisture ${latestMoisture.value}%`,
      urgency: latestMoisture.value < 18 ? "urgent" : "recommended",
      area: latestMoisture.area.toLowerCase().includes("green") ? "greens" : "all",
      category: "irrigation",
      reason: `Your latest ${latestMoisture.area} reading is ${latestMoisture.value}%, below the 22% dry threshold${latestMoisture.humidity ? ` with ${latestMoisture.humidity}% humidity` : ""}.`,
      detail: `Probe the driest locations first, then hand-water only deficient zones. Recheck moisture after 30–60 minutes. ${cs.soilType === "sand" ? "Sandy soil drains quickly, so use shorter split cycles." : "Avoid runoff and confirm infiltration before adding a second cycle."}`,
      suggestedDate: nextWeekday(0),
      basedOn: [`Logged moisture ${latestMoisture.value}%`, latestMoisture.area, `Soil: ${cs.soilType ?? "not set"}`],
      taskType: "daily", taskPriority: latestMoisture.value < 18 ? "high" : "medium",
    });
  }

  if (latestMoisture && daysSince(latestMoisture.date) <= 3 && latestMoisture.value > 38) {
    recs.push({
      id: "logged-high-moisture",
      title: `Reduce Irrigation — ${latestMoisture.area} Logged at ${latestMoisture.value}%`,
      urgency: "recommended",
      area: latestMoisture.area.toLowerCase().includes("green") ? "greens" : "all",
      category: "irrigation",
      reason: `Latest moisture is above the 38% wet threshold, increasing compaction and disease pressure under ${humidity}% current humidity.`,
      detail: "Skip the next automatic cycle, inspect drainage and low areas, remove morning dew, and recheck before resuming irrigation.",
      suggestedDate: nextWeekday(0),
      basedOn: [`Logged moisture ${latestMoisture.value}%`, `Weather humidity ${humidity}%`, latestMoisture.area],
      taskType: "special", taskPriority: "medium",
    });
  }

  if (recentDiseaseNote) {
    recs.push({
      id: `note-follow-up-${recentDiseaseNote.id}`,
      title: `Follow Up on Disease Observation — ${recentDiseaseNote.area}`,
      urgency: humidity > 75 ? "urgent" : "recommended",
      area: (["greens", "fairways", "rough", "tees"].includes(recentDiseaseNote.area)
        ? recentDiseaseNote.area
        : "all") as ComputedRecommendation["area"],
      category: "chemical",
      reason: `Your ${recentDiseaseNote.date} note is influencing advice: “${recentDiseaseNote.content.slice(0, 100)}${recentDiseaseNote.content.length > 100 ? "…" : ""}”`,
      detail: "Scout the noted area before treatment, photograph progression, confirm symptoms against the disease library, and use the Chemicals page to generate a course-specific prescription.",
      suggestedDate: nextWeekday(0),
      basedOn: ["Recent Smart Note", `Current humidity ${humidity}%`, recentDiseaseNote.area],
      taskType: "chemical", taskPriority: humidity > 75 ? "high" : "medium",
    });
  }

  // ── Immediate spray window check ───────────────────────────────────────────
  const badSprayConditions = todayRain >= 60 || windSpeed > 15;
  if (badSprayConditions) {
    recs.push({
      id: "delay-spray",
      title: "Delay All Spray Applications Today",
      urgency: "urgent",
      area: "all", category: "chemical",
      reason: `${todayRain >= 60 ? `${todayRain}% rain chance` : ""}${windSpeed > 15 ? ` Wind ${windSpeed} mph` : ""} — applications will be washed off or drift.`.trim(),
      detail: `Reschedule all chemical applications. Next window: ${tomorrowRain < 40 ? "tomorrow" : "later this week"}. Minimum requirements: wind < 10 mph, no rain within 4h of application, temp 45–90°F.`,
      suggestedDate: nextWeekday(tomorrowRain < 40 ? 1 : 3),
      basedOn: [todayRain >= 60 ? `Rain ${todayRain}%` : "", windSpeed > 15 ? `Wind ${windSpeed}mph` : ""].filter(Boolean),
      taskType: "special", taskPriority: "high",
    });
  }

  // ── Disease / Chemical ──────────────────────────────────────────────────────

  // Pythium — EMERGENCY (must appear before Dollar Spot)
  const pythiumRisk = humidity > 90 && temp > 80 && (isBentgrass(greens) || isRye(greens));
  if (pythiumRisk) {
    recs.push({
      id: "pythium",
      title: "⚠ EMERGENCY — Pythium Blight Risk",
      urgency: "urgent",
      area: "greens", category: "chemical",
      reason: `CRITICAL: Humidity ${humidity}% with ${temp}°F — Pythium can collapse an entire green in 24 hours.`,
      detail: `Apply Subdue MAXX at 1.0 fl oz/1,000 sqft IMMEDIATELY. Stop all irrigation. Improve air circulation — run fans if available. Do not mow until canopy dries. Repeat in 7 days. Contact your agronomist.`,
      suggestedDate: nextWeekday(0),
      basedOn: [`Humidity ${humidity}%`, `Temp ${temp}°F`, greens, "EMERGENCY threshold: hum>90%, temp>80°F"],
      taskType: "chemical", taskPriority: "high",
    });
  }

  // Dollar Spot
  const dollarSpotRisk = humidity > 70 && dewPoint > 52 && temp > 60 && temp < 92;
  if (dollarSpotRisk && (isBentgrass(greens) || isBermuda(greens) || isZoysia(greens) || isPoa(greens))) {
    const fungicideHistory = recorded(daysSinceFungicide, n => `${n}d since last fungicide`);
    const isUrgent = (humidity > 78 && dewPoint > 56) || (daysSinceFungicide > 21 && daysSinceFungicide < NEVER_RECORDED_DAYS);
    const overdue  = daysSinceFungicide > 21 && daysSinceFungicide < NEVER_RECORDED_DAYS;
    recs.push({
      id: "dollar-spot",
      title: "Apply Fungicide — Dollar Spot",
      urgency: isUrgent ? "urgent" : "recommended",
      area: "greens", category: "chemical",
      reason: `Humidity ${humidity}%, dew point ${dewPoint}°F${overdue ? `, and ${fungicideHistory}` : fungicideHistory === "Never recorded" ? ", and fungicide history was never recorded" : ""} — ideal Dollar Spot conditions for ${greens}.`,
      detail: `Heritage TL at 0.6 fl oz/1,000 sqft. Apply early AM before dew dries. Add Civitas 0.5 oz/1,000 sqft to reduce resistance risk. Avoid mowing 4h after. Reapply in 14 days if conditions persist.${isHeatStressed ? " Bentgrass under heat stress has lower disease threshold — do not delay." : ""}`,
      suggestedDate: !badSprayConditions ? nextWeekday(1) : nextWeekday(2),
      basedOn: [
        `Humidity ${humidity}%`, `Dew point ${dewPoint}°F`, `Temp ${temp}°F`, greens,
        overdue ? `${fungicideHistory} (threshold: 21d)` : fungicideHistory === "Never recorded" ? "Never recorded" : "Preventive window open",
        isHeatStressed ? "Bentgrass under heat stress" : "",
      ].filter(Boolean),
      taskType: "chemical", taskPriority: isUrgent ? "high" : "medium",
    });
  }

  // Brown Patch
  const brownPatchRisk = humidity > 80 && temp > 75 && (isRye(greens) || isFescue(rough) || isBentgrass(greens));
  if (brownPatchRisk) {
    recs.push({
      id: "brown-patch",
      title: "Apply Fungicide — Brown Patch",
      urgency: temp > 85 ? "urgent" : "recommended",
      area: (isRye(greens) || isBentgrass(greens)) ? "greens" : "rough",
      category: "chemical",
      reason: `Night temps above 70°F with ${humidity}%+ humidity — Brown Patch pressure HIGH on ${isRye(greens) ? greens : rough}.`,
      detail: `Headway G at 3.0 lb/1,000 sqft. Apply every 14–28 days preventively. Reduce nitrogen. Improve surface drying — increase morning air movement if possible.`,
      suggestedDate: nextWeekday(1),
      basedOn: [`Humidity ${humidity}%`, `Temp ${temp}°F`, isRye(greens) ? greens : rough, "Night low > 70°F"],
      taskType: "chemical", taskPriority: "high",
    });
  }

  // Anthracnose — bentgrass + heat stress + low nitrogen
  if (isBentgrass(greens) && isHeatStressed && temp > 88 && daysSinceFertilize > 21) {
    recs.push({
      id: "anthracnose",
      title: "Anthracnose Risk — Apply Daconil + Boost Nitrogen",
      urgency: "recommended",
      area: "greens", category: "chemical",
      reason: `Heat stress + ${recorded(daysSinceFertilize, n => `${n}d since fertilization`)} + ${temp}°F — Anthracnose thrives on nitrogen-deficient bentgrass in summer.`,
      detail: `Apply Daconil Ultrex at 4.6 oz/1,000 sqft. Follow with light soluble nitrogen (0.1 lb N/1,000 sqft) to reduce stress. Raise mowing height by 1/32" and reduce traffic if possible.`,
      suggestedDate: nextWeekday(2),
      basedOn: [`Soil temp ${soilTemp}°F (>78 stress threshold)`, recorded(daysSinceFertilize, n => `${n}d since fertilization`), `Temp ${temp}°F`, greens],
      taskType: "chemical", taskPriority: "medium",
    });
  }

  // Fairy Ring — summer organic matter
  if (season === "summer" && daysSinceTopdress > 30 && (isBentgrass(greens) || isBermuda(greens))) {
    recs.push({
      id: "fairy-ring",
      title: "Fairy Ring — Preventive Wetting Agent + Monitor",
      urgency: "upcoming",
      area: "greens", category: "chemical",
      reason: `Summer conditions and ${recorded(daysSinceTopdress, n => `${n}d since topdress`)} allow thatch/organic buildup — Fairy Ring risk elevated.`,
      detail: `Apply wetting agent (Primer or Hydro-Wet) at labeled rate to reduce hydrophobic soil. Probe for rings and spot-treat with Tourney 50WDG at 0.55 oz/1,000 sqft if visible. Remove mushrooms before spore release.`,
      suggestedDate: nextWeekday(5),
      basedOn: [greens, recorded(daysSinceTopdress, n => `${n}d since topdress`), `Season: ${season}`],
      taskType: "chemical", taskPriority: "low",
    });
  }

  // Pre-emergent crabgrass window (spring)
  if ((soilTemp >= 52 && soilTemp <= 66) && (season === "spring" || month === 2)) {
    const closing = soilTemp > 62;
    recs.push({
      id: "pre-emergent",
      title: `Apply Pre-Emergent — Crabgrass Window ${closing ? "(CLOSING)" : "Open"}`,
      urgency: closing ? "urgent" : "recommended",
      area: "rough", category: "chemical",
      reason: `Soil temp ${soilTemp}°F — crabgrass germinates at 65°F. ${closing ? "Window is closing fast — apply immediately." : "Good timing for pre-emergent application."}`,
      detail: `Dimension 0.15G at 1.5 lb/1,000 sqft on rough and fairways. Irrigate in with 0.3\" within 24h. Activity window: 60–90 days. Do not apply to newly seeded areas or overseed until germination is complete.`,
      suggestedDate: nextWeekday(closing ? 0 : threeDayRain > 60 ? 3 : 1),
      basedOn: [`Soil temp ${soilTemp}°F`, "Crabgrass germinates at 65°F", rough || "Rough", `Rain next 3d: ${threeDayRain}%`],
      taskType: "chemical", taskPriority: closing ? "high" : "medium",
    });
  }

  // Post-emergent broadleaf (spring, cool-season grasses)
  if (season === "spring" && (isFescue(rough) || isRye(rough)) && temp > 55 && temp < 80) {
    recs.push({
      id: "broadleaf",
      title: "Broadleaf Weed Control — Spring Window",
      urgency: "upcoming",
      area: "rough", category: "chemical",
      reason: `Spring temperatures (${temp}°F) and active broadleaf germination — ideal timing for post-emergent application on ${rough}.`,
      detail: `Apply Speedzone or T-Zone at labeled rate when broadleaf weeds are actively growing (2–4 leaf stage). Avoid application within 2 weeks of mowing. Do not apply in high heat (>85°F) or drought stress.`,
      suggestedDate: nextWeekday(4),
      basedOn: [`Temp ${temp}°F`, `Season: spring`, rough],
      taskType: "chemical", taskPriority: "low",
    });
  }

  // Grub / insecticide (early summer)
  if ((month === 5 || month === 6) && (isBermuda(fairways1) || isBentgrass(greens))) {
    recs.push({
      id: "grub-preventive",
      title: "Preventive Grub Application — Peak Window",
      urgency: "recommended",
      area: "fairways", category: "chemical",
      reason: `${month === 5 ? "June" : "July"} — beetle egg-laying peak. Preventive Acelepryn now is far more effective than curative treatment in late summer.`,
      detail: `Acelepryn SC at 6.0–13.5 fl oz/acre on fairways and high-traffic rough. Water in with 0.5\" irrigation within 24h. Single application provides season-long protection. Safe around course users — no re-entry interval.`,
      suggestedDate: nextWeekday(3),
      basedOn: [`Month: ${month === 5 ? "June" : "July"}`, `Beetle egg-laying peak`, fairways1 || "Fairways"],
      taskType: "chemical", taskPriority: "medium",
    });
  }

  // Overseeding window (fall, warm-season grasses)
  if (season === "fall" && temp < 75 && (isBermuda(greens) || isBermuda(fairways1) || isZoysia(fairways1))) {
    recs.push({
      id: "overseeding",
      title: "Overseed Window — Perennial Rye Transition",
      urgency: temp < 65 ? "urgent" : "recommended",
      area: "all", category: "mechanical",
      reason: `${temp}°F air temp${temp < 65 ? " — overseeding window is closing" : " — ideal overseeding conditions"}. Bermuda/Zoysia going dormant.`,
      detail: `Overseed warm-season areas with Perennial Rye at 8–10 lb/1,000 sqft. Verticut first to thin canopy. Keep seedbed moist — 2–3 light irrigations daily until germination (7–10 days). Reduce mowing by 1/4\" once seedlings reach 1.5\".`,
      suggestedDate: nextWeekday(temp < 65 ? 0 : 5),
      basedOn: [`Temp ${temp}°F`, `Season: fall`, isBermuda(greens) ? greens : fairways1],
      taskType: "seasonal", taskPriority: temp < 65 ? "high" : "medium",
    });
  }

  // ── Mechanical / Cultural ───────────────────────────────────────────────────

  // Core aerification interval (grass + traffic + season aware)
  const aerifyInterval = (() => {
    if (isBentgrass(greens)) {
      if (season === "summer") return 999; // never core aerify in summer heat stress
      return trafficVeryHeavy ? 35 : trafficHeavy ? 45 : 55;
    }
    if (isBermuda(greens)) return trafficHeavy ? 30 : 40;
    return 60;
  })() + (cs.soilType === "clay" ? -10 : cs.soilType === "sand" ? 7 : 0);

  if (daysSinceAerify > aerifyInterval && season !== "summer" && !coldSeason) {
    const urgency = daysSinceAerify > aerifyInterval + 15 && daysSinceAerify < NEVER_RECORDED_DAYS ? "urgent" : "upcoming";
    recs.push({
      id: "aerify-greens",
      title: "Core Aerify Greens",
      urgency,
      area: "greens", category: "mechanical",
      reason: `${recorded(daysSinceAerify, n => `${n} days since last aerification`)}. ${trafficVeryHeavy ? `Very high traffic (${effectiveWeeklyLoad}+ rounds/wk).` : trafficHeavy ? `Heavy traffic (${effectiveWeeklyLoad} rounds/wk).` : "Interval exceeded."}`,
      detail: `Core aerify all 18 greens with 1/2" hollow tines at 2" spacing. Follow with USGA-spec sand topdress and drag. Syringe for 3 days post. Recovery: 10–14 days.${season === "fall" ? " Fall timing ideal — strongest recovery window." : ""}`,
      suggestedDate: nextWeekday(threeDayRain > 60 ? 5 : 3),
      basedOn: [
        recorded(daysSinceAerify, n => `${n}d since aerify`),
        greens, `Play: ${cs.playVolume}`, `Season: ${season}`,
        `Soil: ${cs.soilType ?? "not set"}`, `Climate: ${cs.climateZone ?? "not set"}`,
        threeDayRain > 60 ? `Rain ${threeDayRain}% next 3d` : "Good weather window",
      ],
      taskType: "seasonal", taskPriority: urgency === "urgent" ? "high" : "medium",
    });
  } else if (season === "summer" && isBentgrass(greens) && daysSinceAerify > 45) {
    // Summer: recommend solid-tine instead of core
    recs.push({
      id: "solid-tine",
      title: "Solid-Tine Venting — Summer Compaction Relief",
      urgency: "recommended",
      area: "greens", category: "mechanical",
      reason: `${recorded(daysSinceAerify, n => `${n}d since last aerify`)}. Core aeration in summer heat stress causes lasting damage to bentgrass. Solid tines are the correct alternative.`,
      detail: `3/8\" solid tines, 2\" spacing, 3\" depth. One pass on all 18 greens. Syringe immediately after. No sand needed. Repeat every 3–4 weeks through heat season. Core aerify in fall when temps drop below 75°F.`,
      suggestedDate: nextWeekday(threeDayRain > 50 ? 3 : 1),
      basedOn: [greens, `Soil temp ${soilTemp}°F (summer threshold)`, recorded(daysSinceAerify, n => `${n}d since aerify`)],
      taskType: "seasonal", taskPriority: "medium",
    });
  }

  // Verticut greens
  const verticutInterval = (() => {
    if (isHeatStressed) return 999; // skip during extreme heat stress
    if (isBentgrass(greens)) return 18;
    if (isBermuda(greens)) return 10;
    if (isZoysia(greens)) return 14;
    return 21;
  })();

  if (daysSinceVerticut > verticutInterval && threeDayRain < 70 && !isHeatStressed && !coldSeason) {
    recs.push({
      id: "verticut-greens",
      title: `Verticut Greens — ${isBermuda(greens) ? "Grain & Thatch Control" : "Lateral Growth"}`,
      urgency: daysSinceVerticut > verticutInterval + 7 ? "urgent" : "recommended",
      area: "greens", category: "mechanical",
      reason: `${recorded(daysSinceVerticut, n => `${n} days since last verticut`)} on ${greens}. Grain is reducing ball roll and pesticide penetration.`,
      detail: `Verticut ${isBermuda(greens) ? '1/4"' : '1/8"'} depth. ${isBentgrass(greens) ? "N-S pass first." : "Two-directional pass."} Follow with mow at regular height. Apply 0.5 lb N/1,000 sqft after to aid recovery.`,
      suggestedDate: nextWeekday(2),
      basedOn: [recorded(daysSinceVerticut, n => `${n}d since verticut`), greens, `Rain next 3d: ${threeDayRain}%`],
      taskType: "seasonal", taskPriority: "medium",
    });
  }

  // Skip verticut and suggest brush grooming instead during heat stress
  if (isHeatStressed && daysSinceVerticut > 21) {
    recs.push({
      id: "brush-grooming",
      title: "Brush Grooming (Not Verticut) — Heat Stress Active",
      urgency: "recommended",
      area: "greens", category: "mechanical",
      reason: `Soil temp ${soilTemp}°F — verticutting during bentgrass heat stress causes crown damage and slow recovery. Brush grooming manages grain without tissue removal.`,
      detail: `Install grooming brushes on triplex reels. Run every-other-day grooming pass during mowing circuit. Adds 0.2–0.3 Stimp with zero recovery time. Resume verticut when soil temp drops below 78°F.`,
      suggestedDate: nextWeekday(1),
      basedOn: [`Soil temp ${soilTemp}°F (>78 threshold)`, greens, recorded(daysSinceVerticut, n => `${n}d since last verticut`)],
      taskType: "daily", taskPriority: "medium",
    });
  }

  // Topdress greens
  if (daysSinceTopdress > 14 && threeDayRain < 60 && !isExtremeBentStress && !coldSeason) {
    const urgency = daysSinceTopdress > 28 ? "recommended" : "upcoming";
    recs.push({
      id: "topdress-greens",
      title: "Topdress Greens — Routine Sand Application",
      urgency,
      area: "greens", category: "cultural",
      reason: `${recorded(daysSinceTopdress, n => `${n} days since last topdress`)}. Surface smoothness and thatch dilution need attention.`,
      detail: `Apply 1/8" USGA-spec sand. Drag and brush in immediately. Roll greens next morning. Do not mow same day as topdress. Do not apply within 7 days of core aerification — it fills holes and wastes material.`,
      suggestedDate: nextWeekday(3),
      basedOn: [recorded(daysSinceTopdress, n => `${n}d since topdress`), greens, `Est. Stimp: ${estimatedStimp} (target ${cs.targetStimp})`],
      taskType: "seasonal", taskPriority: "medium",
    });
  }

  // Verticut fairways (warm-season)
  if ((isBermuda(fairways1) || isZoysia(fairways1)) && season !== "winter") {
    const fwVerticut = daysSinceTask(tasks, ["verticut"], "fairways");
    const interval = isBermuda(fairways1) ? 18 : 25;
    if (fwVerticut > interval && threeDayRain < 70) {
      recs.push({
        id: "verticut-fairways",
        title: `Verticut Fairways — ${fairways1}`,
        urgency: fwVerticut > interval + 14 ? "recommended" : "upcoming",
        area: "fairways", category: "mechanical",
        reason: `${recorded(fwVerticut, n => `${n} days since last pass`)} on ${fairways1}. Grain and thatch reducing ball lie and roll.`,
        detail: `Verticut 1/4" depth. N-S first pass, E-W second if thatch allows. Clip and collect after. Apply 1/2 lb N/1,000 sqft post-verticut. Increase irrigation frequency for 3 days after.`,
        suggestedDate: nextWeekday(4),
        basedOn: [fairways1, recorded(fwVerticut, n => `${n}d since verticut`), `Play: ${cs.playVolume}`, `Season: ${season}`],
        taskType: "seasonal", taskPriority: "medium",
      });
    }
  }

  // Fertilization window
  const fertInterval = isBermuda(greens) || isZoysia(greens) ? 14 : isBentgrass(greens) ? 21 : 28;
  if (daysSinceFertilize > fertInterval && season !== "winter" && !isExtremeBentStress) {
    const isOverdue = daysSinceFertilize > fertInterval + 14;
    recs.push({
      id: "fertilize-greens",
      title: `Fertilize Greens — ${recorded(daysSinceFertilize, n => `${n}d Since Last`)}`,
      urgency: isOverdue ? "recommended" : "upcoming",
      area: "greens", category: "cultural",
      reason: `${recorded(daysSinceFertilize, n => `${n} days since last fertilization`)}. Light, frequent fertility supports disease resistance and recovery.${isHeatStressed ? " Keep nitrogen rate LOW during heat stress — avoid over-stimulating stressed bentgrass." : ""}`,
      detail: isHeatStressed
        ? `Light soluble nitrogen only — 0.1 lb N/1,000 sqft maximum. Use spray application for even distribution. Avoid granular urea which can burn heat-stressed turf. Apply in early morning.`
        : `Granular or sprayable fertilizer at 0.25–0.5 lb N/1,000 sqft. Balance with potassium for stress resistance. Apply in morning when turf is dry.`,
      suggestedDate: nextWeekday(isOverdue ? 1 : 4),
      basedOn: [recorded(daysSinceFertilize, n => `${n}d since fertilize`), greens, isHeatStressed ? `Soil temp ${soilTemp}°F (heat stress)` : `Season: ${season}`],
      taskType: "weekly", taskPriority: isOverdue ? "medium" : "low",
    });
  }

  // ── Stimp Management ────────────────────────────────────────────────────────

  if (stimpDelta > 0.4) {
    if (cs.mowingHeightGreens > 5 && !isExtremeBentStress && !coldSeason) {
      recs.push({
        id: "lower-mow-height",
        title: `Lower Mowing Height to ${cs.mowingHeightGreens - 1}/32" — Stimp Gap +${stimpDelta}`,
        urgency: stimpDelta > 1.0 ? "urgent" : "recommended",
        area: "greens", category: "mechanical",
        reason: `Estimated Stimp ${estimatedStimp} vs target ${cs.targetStimp} (gap: +${stimpDelta}). Reducing 1/32" adds ~0.35 Stimp.`,
        detail: `Lower height from ${cs.mowingHeightGreens}/32" to ${cs.mowingHeightGreens - 1}/32". ${isHeatStressed ? "CAUTION: Bentgrass is heat-stressed — make this change GRADUALLY (1/64\" per cut) and monitor closely for wilting." : "Make change over 2–3 mowing cycles."}  Assess Stimp after 3 rounds.`,
        suggestedDate: nextWeekday(isHeatStressed ? 3 : 1),
        basedOn: [`Est. Stimp: ${estimatedStimp}`, `Target: ${cs.targetStimp}`, `Gap: +${stimpDelta}`, greens, isHeatStressed ? `Heat stress (soil ${soilTemp}°F)` : `Temp: ${temp}°F`],
        taskType: "daily", taskPriority: stimpDelta > 1.0 ? "high" : "medium",
      });
    }
    if (cs.rollingFrequency !== "daily" && !isExtremeBentStress && !coldSeason) {
      recs.push({
        id: "increase-rolling",
        title: cs.rollingFrequency === "as-needed" ? "Begin Rolling Program — Daily or Every-Other-Day" : "Increase Rolling Frequency",
        urgency: stimpDelta > 0.8 ? "recommended" : "upcoming",
        area: "greens", category: "cultural",
        reason: `Est. Stimp ${estimatedStimp} is ${stimpDelta} below target. Increasing rolling adds ~0.5 Stimp without mowing stress.`,
        detail: `${cs.rollingFrequency === "as-needed" ? "Begin rolling program — start with every-other-day and assess after one week." : "Increase rolling to daily."} Use two-roller greens roller at 2–3 mph. Alternate direction daily (N-S, E-W). Stop rolling if wilting is observed.`,
        suggestedDate: nextWeekday(1),
        basedOn: [`Est. Stimp: ${estimatedStimp}`, `Target: ${cs.targetStimp}`, `Current rolling: ${cs.rollingFrequency}`, greens],
        taskType: "daily", taskPriority: "medium",
      });
    }
    // Additional stimp booster: verticut if not heat-stressed
    if (stimpDelta > 0.6 && !isHeatStressed && !coldSeason && daysSinceVerticut > 10 && daysSinceVerticut < NEVER_RECORDED_DAYS) {
      recs.push({
        id: "verticut-for-stimp",
        title: `Verticut Greens for Stimp Boost (+0.3 est.)`,
        urgency: "recommended",
        area: "greens", category: "mechanical",
        reason: `Stimp gap of ${stimpDelta} — light verticut reduces grain and improves surface speed by 0.2–0.4 ft without topdress.`,
        detail: `Light verticut at 1/8\" depth, N-S pass only. Follow immediately with mow. Roll next morning to press in surface. Assess Stimp in 2 days.`,
        suggestedDate: nextWeekday(2),
        basedOn: [`Est. Stimp: ${estimatedStimp}`, `Target: ${cs.targetStimp}`, recorded(daysSinceVerticut, n => `${n}d since verticut`)],
        taskType: "seasonal", taskPriority: "medium",
      });
    }
  } else if (stimpDelta < -0.4) {
    recs.push({
      id: "raise-mow-height",
      title: `Raise Mowing Height to ${cs.mowingHeightGreens + 1}/32" — Greens Running Too Fast`,
      urgency: stimpDelta < -1.0 ? "urgent" : "recommended",
      area: "greens", category: "mechanical",
      reason: `Est. Stimp ${estimatedStimp} is ${Math.abs(stimpDelta)} above target ${cs.targetStimp}. Greens are too fast for current play conditions.`,
      detail: `Raise height from ${cs.mowingHeightGreens}/32" to ${cs.mowingHeightGreens + 1}/32". Consider reducing rolling frequency to every-other-day if Stimp still cannot be managed.`,
      suggestedDate: nextWeekday(1),
      basedOn: [`Est. Stimp: ${estimatedStimp}`, `Target: ${cs.targetStimp}`, `Gap: ${stimpDelta}`, greens],
      taskType: "daily", taskPriority: stimpDelta < -1.0 ? "high" : "medium",
    });
  }

  // ── Heat Stress Protocol ────────────────────────────────────────────────────

  if (isExtremeBentStress) {
    recs.push({
      id: "heat-stress-protocol",
      title: "⚠ Extreme Heat Protocol — Bentgrass at Risk",
      urgency: "urgent",
      area: "greens", category: "cultural",
      reason: `Soil temp ${soilTemp}°F exceeds bentgrass survival threshold (85°F). Immediate stress reduction required.`,
      detail: `1) Raise mowing height to 5/32" minimum immediately. 2) Skip mowing on days forecast >92°F. 3) Hand-syringe greens every 2–3 hours during peak heat (11am–3pm). 4) Run any available fans continuously. 5) Apply anti-transpirant (e.g. Wilt-Pruf) to reduce moisture loss. 6) Postpone all chemical applications, verticut, and topdress.`,
      suggestedDate: nextWeekday(0),
      basedOn: [`Soil temp ${soilTemp}°F (extreme threshold: 85°F)`, `Air temp ${temp}°F`, greens, `Forecast high ${sevenDayHighTemp}°F`],
      taskType: "special", taskPriority: "high",
    });
  } else if (isHeatStressed) {
    recs.push({
      id: "summer-stress-monitoring",
      title: "Heat Stress Monitoring — Bentgrass Protocol Active",
      urgency: "recommended",
      area: "greens", category: "irrigation",
      reason: `Soil temp ${soilTemp}°F — bentgrass in active heat stress zone. Cultural practices should shift to stress-reduction mode.`,
      detail: `1) Syringe greens 11am–2pm during peak heat. 2) Run irrigation cycle finishing by 5am to allow surface drying before dew. 3) Mow only 4–5x/week, morning only. 4) Skip afternoon traffic if possible. 5) Hand-water dry spots proactively — don't wait for wilt.`,
      suggestedDate: nextWeekday(0),
      basedOn: [`Soil temp ${soilTemp}°F (>78 threshold)`, `Air temp ${temp}°F`, greens],
      taskType: "daily", taskPriority: "medium",
    });
  }

  // ── Irrigation ──────────────────────────────────────────────────────────────

  // Syringe recommendation — heat
  if (temp > 88 && soilTemp > 76 && isBentgrass(greens)) {
    recs.push({
      id: "syringe",
      title: "Syringe Greens — Midday Cooling Required",
      urgency: temp > 95 ? "urgent" : "recommended",
      area: "greens", category: "irrigation",
      reason: `${temp}°F air temp with soil at ${soilTemp}°F — bentgrass crowns are near critical temperature. Light syringes reduce canopy temp 8–12°F.`,
      detail: `Hand-syringe or run heads for 30–60 seconds between 11am–2pm. Do NOT wet to runoff — just reduce canopy temperature. Spot-check southwest-facing greens and those near cart paths (hottest microclimates). Reduce volume if plant appears waterlogged.`,
      suggestedDate: nextWeekday(0),
      basedOn: [`Air temp ${temp}°F`, `Soil temp ${soilTemp}°F`, greens, "Midday heat risk"],
      taskType: "daily", taskPriority: temp > 95 ? "high" : "medium",
    });
  }

  // Irrigation audit — high ETo
  if (temp > 80 && humidity < 55 && (cs.playVolume === "high" || cs.playVolume === "tournament")) {
    recs.push({
      id: "irrigation-audit",
      title: "Irrigation Audit — High ETo Conditions",
      urgency: "recommended",
      area: "all", category: "irrigation",
      reason: `High temp (${temp}°F) with low humidity (${humidity}%) under ${cs.playVolume} play — evapotranspiration is elevated. Verify coverage before stress develops.`,
      detail: `Run full zone-by-zone audit. Check for clogged or misdirected heads, coverage gaps, and precipitation rate uniformity. Adjust run times to compensate for elevated ETo. Flag any dry areas for hand-watering.`,
      suggestedDate: nextWeekday(2),
      basedOn: [`Temp: ${temp}°F`, `Humidity: ${humidity}%`, `Play: ${cs.playVolume}`, "ETo elevated"],
      taskType: "weekly", taskPriority: "medium",
    });
  }

  // Wet conditions — reduce irrigation
  if (todayRain > 50 || threeDayRain > 65) {
    recs.push({
      id: "reduce-irrigation",
      title: "Suspend/Reduce Irrigation — Rain in Forecast",
      urgency: todayRain > 75 ? "urgent" : "upcoming",
      area: "all", category: "irrigation",
      reason: `${todayRain > 50 ? `${todayRain}% rain chance today` : `${threeDayRain}% rain expected over next 3 days`} — irrigation should be suspended to avoid waterlogged conditions.`,
      detail: `Disable automatic irrigation until rain clears. Watch for low areas and poor-drainage spots — consider coring those areas if standing water persists > 24h. Check bunker drainage after significant rainfall.`,
      suggestedDate: nextWeekday(0),
      basedOn: [`Rain today: ${todayRain}%`, `Rain 3-day: ${threeDayRain}%`, "Waterlogging risk"],
      taskType: "special", taskPriority: todayRain > 75 ? "high" : "low",
    });
  }

  // ── Play Volume / Event ─────────────────────────────────────────────────────

  if (cs.playVolume === "tournament") {
    recs.push({
      id: "tournament-prep",
      title: "Tournament Prep — Full Protocol Required",
      urgency: "urgent",
      area: "all", category: "cultural",
      reason: `Play volume set to Tournament. Complete setup and presentation protocol required for all 18 holes.`,
      detail: `Roll all greens early AM (pre-6am). Set pins per approved rotation. Edge all bunkers. Hand-trim all surrounds and collar lines. Blow all cart paths and tees. Brief staff on tournament pace and gallery management. Confirm ballwashers, tee signs, and scoring are in place.`,
      suggestedDate: nextWeekday(0),
      basedOn: ["Play volume: Tournament", `Est. Stimp: ${estimatedStimp}`, `Target: ${cs.targetStimp}`],
      taskType: "special", taskPriority: "high",
    });
  }

  // High traffic — compaction management
  if (trafficVeryHeavy) {
    recs.push({
      id: "traffic-management",
      title: "Traffic Management — Very High Play Volume",
      urgency: "recommended",
      area: "all", category: "cultural",
      reason: `Weekly load estimated at ${effectiveWeeklyLoad}+ rounds — compaction and wear stress are accelerating on all areas.`,
      detail: `Rotate cart paths and traffic patterns where possible. Move tee markers daily. Consider rope & stake on weakest rough areas. Increase solid-tine venting frequency to every 2 weeks on greens and tees. Run rescue seeding program on worst wear areas.`,
      suggestedDate: nextWeekday(1),
      basedOn: [`Weekly rounds: ${effectiveWeeklyLoad}`, `Play: ${cs.playVolume}`, "Compaction threshold exceeded"],
      taskType: "weekly", taskPriority: "medium",
    });
  }

  // ── Best Spray Window Forecast ──────────────────────────────────────────────
  const bestSprayDay = daily.findIndex(d => d.rain < 30 && d.hi < 88);
  if (bestSprayDay > 1 && daily[bestSprayDay]) {
    recs.push({
      id: "spray-window",
      title: `Best Spray Window This Week: ${daily[bestSprayDay].day}`,
      urgency: "upcoming",
      area: "all", category: "chemical",
      reason: `Rain is high the next ${bestSprayDay} day${bestSprayDay > 1 ? "s" : ""}. ${daily[bestSprayDay].day} has only ${daily[bestSprayDay].rain}% rain chance and ${daily[bestSprayDay].hi ?? "—"}°F high.`,
      detail: `Schedule all pending chemical applications for ${daily[bestSprayDay].day}. Target early morning window (6–9am). Confirm wind < 10 mph before applying. Pre-mix all chemicals the night before to save time.`,
      suggestedDate: nextWeekday(bestSprayDay),
      basedOn: daily.slice(0, bestSprayDay + 1).map(d => `${d.day}: ${d.rain}% rain`),
      taskType: "special", taskPriority: "low",
    });
  }

  // ── Wetting Agent Program ───────────────────────────────────────────────────
  if ((season === "summer" || temp > 80) && (isBentgrass(greens) || isBermuda(greens))) {
    const daysSinceWettingAgent = daysSinceTask(tasks, ["wetting agent", "primer", "hydro-wet", "dispatch"]);
    if (daysSinceWettingAgent > 28) {
      recs.push({
        id: "wetting-agent",
        title: "Apply Wetting Agent — Hydrophobic Soil Prevention",
        urgency: "upcoming",
        area: "greens", category: "chemical",
        reason: `${recorded(daysSinceWettingAgent, n => `${n}d since last application`)}. Summer heat creates hydrophobic soil conditions — wetting agent maintains uniform moisture.`,
        detail: `Apply Primer or Hydro-Wet at labeled rate. Irrigate in with 0.15\" immediately after. Re-apply every 28 days through hot season. Spot-treat localized dry spots with a penetrant product (e.g. Dispatch) as needed.`,
        suggestedDate: nextWeekday(4),
        basedOn: [recorded(daysSinceWettingAgent, n => `${n}d since last wetting agent`), `Season: ${season}`, `Temp: ${temp}°F`, greens],
        taskType: "chemical", taskPriority: "low",
      });
    }
  }

  if (coldSeason) {
    recs.unshift({
      id: "cold-season-protocol",
      title: temp <= 36 ? "Frost Delay — Keep Traffic Off the Turf" : "Cold-Season Protocol — Hold Growth Practices",
      urgency: temp <= 36 ? "urgent" : "recommended",
      area: "all",
      category: "cultural",
      reason: `Air temperature is ${temp}°F${current?.soilTemp != null ? ` and soil is ${soilTemp}°F` : ""}. Skip verticut, core aeration, and a summer stimp push until the turf is growing again.`,
      detail: `Do not mow or roll while frost is on the leaf, and keep carts off frosted turf until it thaws. Hold the current mowing height instead of dropping it to chase green speed. Resume verticut, core aeration, and heavier nitrogen only after soil temperatures stay above 50°F. Hand-water only if exposed greens show winter desiccation.`,
      suggestedDate: nextWeekday(0),
      basedOn: [`Air temp ${temp}°F`, current?.soilTemp != null ? `Soil temp ${soilTemp}°F` : "Soil temp unavailable", `Season: ${season}`],
      taskType: "special",
      taskPriority: temp <= 36 ? "high" : "medium",
    });
  }

  return recs;
}
