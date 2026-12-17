import type { GrassConfig, CourseSettings, Task, SmartNote, MoistureLog, GreenSpeedLog } from "../App";
import type { WeatherData } from "../hooks/useWeather";
import {
  buildMaintenanceRules,
  forecastFromWeather,
  greensMowFloor32,
  type AreaTurf,
  type ForecastSnapshot,
} from "../lib/agronomy.ts";
import { activeStand, standGrowthPotential, turfLabel, turfProfile } from "../lib/turfgrass.ts";
import { formatWindow, predictFrostMornings } from "../lib/delays.ts";
import { courseLocalStamp } from "../lib/weather-parse.ts";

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

export interface RecommendationContext {
  smartNotes?: SmartNote[];
  moistureLogs?: MoistureLog[];
  greenSpeedLogs?: GreenSpeedLog[];
  staffCount?: number;
  annualBudget?: number;
  budgetSpent?: number;
  /** Injected for tests. Defaults to the current time. */
  now?: Date;
}

const NEVER_RECORDED_DAYS = 9999;

const DEFAULT_SETTINGS: CourseSettings = {
  targetStimp: 10.5,
  playVolume: "medium",
  mowingHeightGreens: 7,
  rollingFrequency: "every-other",
};

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function daysSince(dateStr: unknown, now: Date): number {
  if (typeof dateStr !== "string" || !dateStr) return Number.NaN;
  const date = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(date.getTime())) return Number.NaN;
  return Math.floor((now.getTime() - date.getTime()) / 86400000);
}

function textOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function nextWeekday(offsetDays: number, now: Date): string {
  const date = new Date(now);
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function daysSinceTask(tasks: Task[], keywords: string[], now: Date, area?: string): number {
  const match = tasks
    .filter(task => task.status === "completed" && (!area || task.area === area))
    .filter(task => keywords.some(keyword => textOf(task?.title).toLowerCase().includes(keyword)))
    .sort((a, b) => textOf(b?.date).localeCompare(textOf(a?.date)))[0];
  if (!match) return NEVER_RECORDED_DAYS;
  const age = daysSince(match.date, now);
  return Number.isFinite(age) ? age : NEVER_RECORDED_DAYS;
}

function canonicalArea(name: unknown): AreaTurf["area"] {
  const value = textOf(name).toLowerCase();
  if (value.includes("green") || value.includes("surround") || value.includes("collar")) return "greens";
  if (value.includes("tee")) return "tees";
  if (value.includes("fairway")) return "fairways";
  if (value.includes("rough")) return "rough";
  return "all";
}

function meanTemp(forecast: ForecastSnapshot): number | null {
  const days = forecast.history.length > 0 ? forecast.history : forecast.daily.slice(0, 1);
  const means = days
    .map(day => {
      const hi = finite(day.hi);
      const lo = finite(day.lo);
      return hi == null || lo == null ? null : (hi + lo) / 2;
    })
    .filter((value): value is number => value != null)
    .slice(-5);
  if (means.length === 0) return forecast.tempF;
  return means.reduce((sum, value) => sum + value, 0) / means.length;
}

export function computeEstimatedStimp(
  cs: CourseSettings | undefined,
  weather: WeatherData,
  tasks: Task[],
  now = new Date(),
): number {
  const settings = cs ?? DEFAULT_SETTINGS;
  const mowingHeight = finite(settings.mowingHeightGreens) ?? DEFAULT_SETTINGS.mowingHeightGreens;
  let stimp = 9.5 + (7 - mowingHeight) * 0.35;

  if (settings.rollingFrequency === "daily") stimp += 1.0;
  else if (settings.rollingFrequency === "every-other") stimp += 0.5;
  else if (settings.rollingFrequency === "3x-week") stimp += 0.25;

  if (settings.playVolume === "tournament") stimp += 0.2;
  else if (settings.playVolume === "high") stimp -= 0.3;
  else if (settings.playVolume === "low") stimp += 0.1;

  const current = weather?.current;
  const humidity = finite(current?.humidity);
  const temp = finite(current?.temp);
  const soil = finite(current?.soilTemp);
  if (humidity != null) {
    if (humidity > 80) stimp -= 0.4;
    else if (humidity > 70) stimp -= 0.2;
  }
  if (temp != null) {
    if (temp > 85) stimp += 0.15;
    else if (temp < 45) stimp -= 0.4;
    else if (temp < 55) stimp -= 0.2;
  }
  if (soil != null && soil > 70) stimp += 0.15;

  const recentTopdress = (tasks ?? []).find(task =>
    task?.status === "completed" &&
    textOf(task?.title).toLowerCase().includes("topdress") &&
    daysSince(task.date, now) >= 0 &&
    daysSince(task.date, now) <= 7
  );
  if (recentTopdress) stimp -= 0.5;

  const recentAerify = (tasks ?? []).find(task =>
    task?.status === "completed" &&
    (textOf(task?.title).toLowerCase().includes("aerif") || textOf(task?.title).toLowerCase().includes("core aer")) &&
    daysSince(task.date, now) >= 0 &&
    daysSince(task.date, now) <= 14
  );
  if (recentAerify) stimp -= 1.2;

  const recentVerticut = (tasks ?? []).find(task =>
    task?.status === "completed" &&
    textOf(task?.title).toLowerCase().includes("verticut") &&
    task.area === "greens" &&
    daysSince(task.date, now) >= 0 &&
    daysSince(task.date, now) <= 5
  );
  if (recentVerticut) stimp += 0.3;

  if (!Number.isFinite(stimp)) return 9.5;
  return Math.round(stimp * 10) / 10;
}

export function computeRecommendations(
  grassConfig: GrassConfig[] | undefined,
  weather: WeatherData,
  cs: CourseSettings | undefined,
  tasks: Task[] | undefined,
  events?: Array<{ date: string; golferCount: number }>,
  weeklyRounds?: number,
  context?: RecommendationContext,
): ComputedRecommendation[] {
  const recs: ComputedRecommendation[] = [];
  if (!weather || !Array.isArray(grassConfig) || !Array.isArray(tasks)) return recs;
  const settings = {
    ...(cs ?? DEFAULT_SETTINGS),
    targetStimp: finite(cs?.targetStimp) ?? DEFAULT_SETTINGS.targetStimp,
    mowingHeightGreens: finite(cs?.mowingHeightGreens) ?? DEFAULT_SETTINGS.mowingHeightGreens,
  };
  const now = context?.now ?? new Date();
  const month = now.getMonth();
  const forecast = forecastFromWeather(weather);

  const totalEventGolfers = (events ?? []).reduce((sum, event) => sum + (finite(event?.golferCount) ?? 0), 0);
  const effectiveWeeklyLoad = (finite(weeklyRounds) ?? 350) + totalEventGolfers;
  const areas: AreaTurf[] = grassConfig
    .filter(config => textOf(config?.grassType).trim())
    .map(config => ({ area: canonicalArea(config?.area), name: textOf(config?.area), grassType: textOf(config?.grassType) }));

  const noteTags = (Array.isArray(context?.smartNotes) ? context.smartNotes : [])
    .filter(note => note?.influencesRecs && Number.isFinite(daysSince(note.date, now)) && daysSince(note.date, now) <= 21)
    .flatMap(note => [textOf(note.content), ...(Array.isArray(note.tags) ? note.tags : [])]);

  const hits = buildMaintenanceRules({
    areas,
    forecast,
    month,
    soilType: settings.soilType,
    climateZone: settings.climateZone,
    weeklyRounds: effectiveWeeklyLoad,
    days: {
      aerify: daysSinceTask(tasks, ["aerif"], now),
      verticutGreens: daysSinceTask(tasks, ["verticut"], now, "greens"),
      verticutFairways: daysSinceTask(tasks, ["verticut"], now, "fairways"),
      topdress: daysSinceTask(tasks, ["topdress"], now),
      fungicide: daysSinceTask(tasks, ["fungicide", "heritage", "headway", "daconil", "subdue"], now),
      fertilize: daysSinceTask(tasks, ["fertil", "nitrogen"], now),
      wettingAgent: daysSinceTask(tasks, ["wetting agent", "primer", "hydro-wet", "dispatch"], now),
      insecticide: daysSinceTask(tasks, ["acelepryn", "insecticide", "grub"], now),
    },
    notes: noteTags,
    mowingHeight32: settings.mowingHeightGreens,
  });

  for (const hit of hits) {
    recs.push({
      id: hit.id,
      title: hit.title,
      urgency: hit.urgency,
      area: hit.area,
      category: hit.category,
      reason: hit.reason,
      detail: hit.detail,
      suggestedDate: nextWeekday(hit.dayOffset, now),
      basedOn: hit.basedOn,
      taskType: hit.taskType,
      taskPriority: hit.taskPriority,
    });
  }

  const latestMoisture = context?.moistureLogs?.[0];
  const moistureAge = latestMoisture ? daysSince(latestMoisture.date, now) : Number.NaN;
  const moistureValue = finite(latestMoisture?.value);
  if (latestMoisture && moistureValue != null && moistureAge >= 0 && moistureAge <= 3 && moistureValue < 22) {
    recs.push({
      id: "logged-low-moisture",
      title: `Hand-water ${latestMoisture.area} — logged moisture ${moistureValue}%`,
      urgency: moistureValue < 18 ? "urgent" : "recommended",
      area: textOf(latestMoisture.area).toLowerCase().includes("green") ? "greens" : "all",
      category: "irrigation",
      reason: `The latest ${latestMoisture.area} reading is ${moistureValue}%, below the 22% dry mark.`,
      detail: `Hand-water the dry spots and recheck in 30–60 minutes. ${settings.soilType === "sand" ? "Sand drains quickly, so use shorter split cycles." : "Confirm the water is soaking in before a second cycle."}`,
      suggestedDate: nextWeekday(0, now),
      basedOn: [`Logged moisture ${moistureValue}%`, latestMoisture.area, `Soil: ${settings.soilType ?? "not set"}`],
      taskType: "daily",
      taskPriority: moistureValue < 18 ? "high" : "medium",
    });
  }
  if (latestMoisture && moistureValue != null && moistureAge >= 0 && moistureAge <= 3 && moistureValue > 38) {
    recs.push({
      id: "logged-high-moisture",
      title: `Reduce irrigation — ${latestMoisture.area} logged at ${moistureValue}%`,
      urgency: "recommended",
      area: textOf(latestMoisture.area).toLowerCase().includes("green") ? "greens" : "all",
      category: "irrigation",
      reason: `The latest moisture reading is ${moistureValue}%, above the 38% wet mark.`,
      detail: "Skip the next automatic cycle and recheck before irrigating again.",
      suggestedDate: nextWeekday(0, now),
      basedOn: [`Logged moisture ${moistureValue}%`, latestMoisture.area],
      taskType: "special",
      taskPriority: "medium",
    });
  }

  const recentDiseaseNote = (Array.isArray(context?.smartNotes) ? context.smartNotes : [])
    .find(note => note?.influencesRecs && note.category === "disease" && daysSince(note.date, now) >= 0 && daysSince(note.date, now) <= 21);
  if (recentDiseaseNote) {
    const noteArea = textOf(recentDiseaseNote.area);
    const noteText = textOf(recentDiseaseNote.content);
    const area = (["greens", "fairways", "rough", "tees"].includes(noteArea)
      ? noteArea
      : "all") as ComputedRecommendation["area"];
    recs.push({
      id: `note-follow-up-${recentDiseaseNote.id}`,
      title: `Follow up on the note from ${noteArea || "the course"}`,
      urgency: "recommended",
      area,
      category: "chemical",
      reason: `The ${textOf(recentDiseaseNote.date) || "undated"} note is still inside the 21-day window: “${noteText.slice(0, 100)}${noteText.length > 100 ? "…" : ""}”`,
      detail: "Scout that area and match the symptoms to the disease library before choosing a product. A note raises attention. It does not by itself prove the weather model.",
      suggestedDate: nextWeekday(0, now),
      basedOn: ["Recent smart note", noteArea || "course"],
      taskType: "chemical",
      taskPriority: "medium",
    });
  }

  const greensConfig = grassConfig.find(config => textOf(config?.area).toLowerCase() === "greens")
    ?? grassConfig.find(config => canonicalArea(config?.area) === "greens");
  const greensType = greensConfig?.grassType ?? "";
  const greensTurf = turfProfile(greensType);
  const greensMean = meanTemp(forecast);
  const greensGp = standGrowthPotential(greensTurf, greensMean, month);
  const greensStand = activeStand(greensTurf, greensMean, month);
  const soil = forecast.soilTempF;
  const heat = greensStand === "cool" && greensTurf.heatStressSoilF != null && soil != null && soil > greensTurf.heatStressSoilF;
  const extreme = heat && greensTurf.extremeHeatSoilF != null && soil != null && soil > greensTurf.extremeHeatSoilF;
  const dormant = greensGp != null && greensGp < 0.2;

  const latestSpeed = context?.greenSpeedLogs?.find(log => finite(log.value) != null);
  const estimatedStimp = finite(latestSpeed?.value) ?? computeEstimatedStimp(settings, weather, tasks, now);
  const stimpDelta = Number.isFinite(estimatedStimp) ? +(settings.targetStimp - estimatedStimp).toFixed(1) : 0;
  const floor32 = greensMowFloor32(greensType);

  if (stimpDelta > 0.4 && !extreme && !heat && !dormant) {
    const nextHeight = settings.mowingHeightGreens - 1;
    if (settings.mowingHeightGreens > 4 && (floor32 == null || nextHeight >= floor32)) {
      recs.push({
        id: "lower-mow-height",
        title: `Lower mowing height to ${nextHeight}/32" — Stimp gap ${stimpDelta}`,
        urgency: stimpDelta > 1 ? "urgent" : "recommended",
        area: "greens",
        category: "mechanical",
        reason: `Estimated Stimp is ${estimatedStimp} against a target of ${settings.targetStimp}. One 32nd of an inch is worth about 0.35 Stimp. ${greensTurf.resolved ? `${turfLabel(greensType)} should stay at or above ${greensTurf.mowing.greens.min} inch.` : "The greens grass is not a recognized species, so the height is not pushed below 4/32 inch."}`,
        detail: `Move from ${settings.mowingHeightGreens}/32" to ${nextHeight}/32" over more than one mow. ${floor32 != null ? `The floor for this grass is ${floor32}/32".` : ""}`,
        suggestedDate: nextWeekday(1, now),
        basedOn: [`Estimated Stimp ${estimatedStimp}`, `Target ${settings.targetStimp}`, turfLabel(greensType)],
        taskType: "daily",
        taskPriority: stimpDelta > 1 ? "high" : "medium",
      });
    }
    if (settings.rollingFrequency !== "daily") {
      recs.push({
        id: "increase-rolling",
        title: settings.rollingFrequency === "as-needed" ? "Start a rolling program" : "Roll more often",
        urgency: stimpDelta > 0.8 ? "recommended" : "upcoming",
        area: "greens",
        category: "cultural",
        reason: `Estimated Stimp is ${stimpDelta} below the target. Rolling adds speed without a lower cut.`,
        detail: "Stop if the canopy is wilting or frosted. Alternate direction each day.",
        suggestedDate: nextWeekday(1, now),
        basedOn: [`Estimated Stimp ${estimatedStimp}`, `Target ${settings.targetStimp}`, `Rolling: ${settings.rollingFrequency}`],
        taskType: "daily",
        taskPriority: "medium",
      });
    }
  } else if (stimpDelta < -0.4) {
    recs.push({
      id: "raise-mow-height",
      title: `Raise mowing height to ${settings.mowingHeightGreens + 1}/32"`,
      urgency: stimpDelta < -1 ? "urgent" : "recommended",
      area: "greens",
      category: "mechanical",
      reason: `Estimated Stimp is ${estimatedStimp}, which is ${Math.abs(stimpDelta)} above the target of ${settings.targetStimp}.`,
      detail: heat
        ? "The greens are also under heat stress, so a higher cut is the right direction."
        : "Raise the height and ease the rolling schedule if speed is still high after a few mows.",
      suggestedDate: nextWeekday(1, now),
      basedOn: [`Estimated Stimp ${estimatedStimp}`, `Target ${settings.targetStimp}`, turfLabel(greensType)],
      taskType: "daily",
      taskPriority: stimpDelta < -1 ? "high" : "medium",
    });
  }

  if (settings.playVolume === "tournament") {
    recs.push({
      id: "tournament-prep",
      title: "Tournament setup",
      urgency: "urgent",
      area: "all",
      category: "cultural",
      reason: "Play volume is set to tournament, so presentation and pace matter today.",
      detail: `Roll only if the canopy is free of frost and not under extreme heat. Target Stimp is ${settings.targetStimp}. ${context?.staffCount != null ? `The roster has ${context.staffCount} people.` : ""}`,
      suggestedDate: nextWeekday(0, now),
      basedOn: ["Play volume: tournament", `Target Stimp ${settings.targetStimp}`],
      taskType: "special",
      taskPriority: "high",
    });
  }

  if (effectiveWeeklyLoad > 1000) {
    recs.push({
      id: "traffic-management",
      title: "Very high play — spread traffic",
      urgency: "recommended",
      area: "all",
      category: "cultural",
      reason: `About ${effectiveWeeklyLoad} rounds are on the week, counting listed events. That accelerates wear and compaction.`,
      detail: "Move tee markers, rotate cart traffic, and favor solid-tine venting on greens if they are cool-season and the soil is hot.",
      suggestedDate: nextWeekday(1, now),
      basedOn: [`Weekly rounds ${effectiveWeeklyLoad}`, `Play: ${settings.playVolume}`],
      taskType: "weekly",
      taskPriority: "medium",
    });
  }

  if (context?.staffCount != null && context.staffCount > 0 && context.staffCount < 3 && (settings.playVolume === "tournament" || effectiveWeeklyLoad > 600)) {
    recs.push({
      id: "thin-crew",
      title: "Crew is thin for this play level",
      urgency: "recommended",
      area: "all",
      category: "cultural",
      reason: `${context.staffCount} people are on the roster while play is ${settings.playVolume} and the week is about ${effectiveWeeklyLoad} rounds.`,
      detail: "Schedule the frost check, irrigation, and any spray first. Defer verticutting and projects that need a full crew.",
      suggestedDate: nextWeekday(0, now),
      basedOn: [`Staff ${context.staffCount}`, `Weekly rounds ${effectiveWeeklyLoad}`],
      taskType: "special",
      taskPriority: "medium",
    });
  }

  const offset = weather.utcOffsetSeconds;
  if (weather.delayHours && offset != null) {
    const mornings = predictFrostMornings({
      hours: weather.delayHours,
      sunrises: weather.sunrises ?? [],
      nowLocal: courseLocalStamp(now, offset).slice(0, 16),
    });
    const activeMorning = mornings.find(morning => morning.likelihood === "likely" || morning.likelihood === "possible");
    const withoutSnapshot = recs.filter(rec => rec.id !== "frost-delay");
    recs.length = 0;
    if (activeMorning) {
      recs.push({
        id: "frost-delay",
        title: activeMorning.likelihood === "likely" ? "Frost delay — keep traffic off the turf" : "Frost possible — check the leaf before traffic",
        urgency: activeMorning.likelihood === "likely" ? "urgent" : "recommended",
        area: "all",
        category: "cultural",
        reason: activeMorning.reason,
        detail: `Frost window ${formatWindow(activeMorning.windowStart, activeMorning.windowEnd)}. Expected clear ${activeMorning.clearStart ? formatWindow(activeMorning.clearStart, activeMorning.clearEnd) : "once the leaf is frost-free"}. Do not mow, roll, or drive on frosted turf.`,
        suggestedDate: activeMorning.date || nextWeekday(0, now),
        basedOn: activeMorning.basedOn,
        taskType: "special",
        taskPriority: activeMorning.likelihood === "likely" ? "high" : "medium",
      });
    }
    recs.push(...withoutSnapshot);
  }

  const annual = finite(context?.annualBudget);
  const spent = finite(context?.budgetSpent);
  if (annual != null && annual > 0 && spent != null && spent / annual >= 0.9) {
    const percent = Math.round((spent / annual) * 100);
    recs.push({
      id: "budget-watch",
      title: "Maintenance spending is near the annual budget",
      urgency: percent >= 100 ? "urgent" : "recommended",
      area: "all",
      category: "cultural",
      reason: `${percent}% of the $${annual.toLocaleString()} annual budget is already logged ($${spent.toLocaleString()}).`,
      detail: "Defer optional product purchases. Urgent disease and frost actions still come first. This uses the logged expenses, not a template.",
      suggestedDate: nextWeekday(0, now),
      basedOn: [`Spent $${spent.toLocaleString()}`, `Budget $${annual.toLocaleString()}`, `${percent}% used`],
      taskType: "special",
      taskPriority: percent >= 100 ? "high" : "medium",
    });
  }

  return recs;
}
