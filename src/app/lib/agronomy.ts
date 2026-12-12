/**
 * Turfgrass decision rules used by the recommendation engine.
 *
 * Sources (thresholds, not product labels):
 * - Smith, D.L., J.P. Kerns, N.R. Walker, et al. 2018. A logistic dollar-spot
 *   warning model using 5-day mean air temperature (°C) and 5-day mean
 *   relative humidity. Plant Disease 102:378–385. Action level used here is
 *   the common 20% probability interpretation of that model.
 * - Brown patch: night air at or above about 68°F with relative humidity
 *   near or above 90% on susceptible cool-season turf (Smiley, Dernoeden,
 *   and Clarke; Latin).
 * - Pythium blight: daytime air at or above about 86°F, nights staying at
 *   or above about 68°F, and relative humidity at or above 90% (Vargas;
 *   Nutter and Shane).
 * - Large patch: Rhizoctonia on warm-season turf when soil is about
 *   50–70°F in spring and fall.
 * - Spring dead spot: fall infection of bermudagrass while soil at a few
 *   inches is about 55–75°F. Symptoms show the following spring.
 * - Gelernter and Stowell, PACE Turf growth potential. Cool-season optimum
 *   20°C (68°F), shape 5.5°C. Warm-season optimum 31°C (88°F), shape 7°C.
 * - Crabgrass: germination after surface soil stays near 55°F, which often
 *   lines up with about 200 growing degree days base 50°F from January 1
 *   (university extension guidance, including Maryland, Penn State, and
 *   Virginia; regional GDD at first germination is commonly cited around
 *   150–300).
 * - Spray drift: do not spray when wind is above 10 mph. Skip applications
 *   when rain is expected within about 24 hours.
 * - Frost: traffic stays off while leaf temperature is at or below 32°F.
 */

import {
  type ActiveStand,
  type DiseaseKey,
  type Turfgrass,
  activeStand,
  standGrowthPotential,
  turfProfile,
  turfSusceptible,
} from "./turfgrass.ts";

export interface ForecastDay {
  day: string;
  date?: string;
  hi: number;
  lo: number;
  rain: number;
  humidityMean?: number | null;
  windMaxMph?: number | null;
  et0Inches?: number | null;
  soil0cmF?: number | null;
  soil6cmF?: number | null;
}

export interface ForecastSnapshot {
  tempF: number | null;
  humidity: number | null;
  dewPointF: number | null;
  windMph: number | null;
  soilTempF: number | null;
  soilTemp6cmF: number | null;
  cloudCover: number | null;
  /** Index 0 is today. */
  daily: ForecastDay[];
  /** Oldest first, ending today. Used for the 5-day dollar-spot model. */
  history: ForecastDay[];
  /** Base 50°F accumulated from January 1. Null when the archive is missing. */
  gdd50: number | null;
  /** Highest precipitation probability over the next 24 hours, 0–100. */
  precipNext24: number | null;
}

export interface AreaTurf {
  area: "greens" | "fairways" | "rough" | "tees" | "all";
  name: string;
  grassType: string;
}

export interface RuleHit {
  id: string;
  title: string;
  urgency: "urgent" | "recommended" | "upcoming";
  area: AreaTurf["area"];
  category: "cultural" | "chemical" | "irrigation" | "mechanical";
  reason: string;
  detail: string;
  basedOn: string[];
  taskType: "daily" | "weekly" | "seasonal" | "chemical" | "special";
  taskPriority: "low" | "medium" | "high";
  dayOffset: number;
}

export interface MaintenanceInput {
  areas: AreaTurf[];
  forecast: ForecastSnapshot;
  month: number;
  soilType?: "sand" | "sandy-loam" | "loam" | "clay";
  climateZone?: "cool-humid" | "cool-arid" | "transition" | "warm-humid" | "warm-arid";
  weeklyRounds: number;
  days: {
    aerify: number;
    verticutGreens: number;
    verticutFairways: number;
    topdress: number;
    fungicide: number;
    fertilize: number;
    wettingAgent: number;
    insecticide: number;
  };
  /** Disease and practice tags from notes in the last few weeks. */
  notes: string[];
  mowingHeight32: number;
}

export const SMITH_KERNS = { intercept: -11.4041, humidity: 0.0894, tempC: 0.1932 };
export const DOLLAR_SPOT_ACTION = 0.2;
export const SPRAY_WIND_LIMIT_MPH = 10;
export const SPRAY_RAIN_LIMIT_PCT = 50;
export const CRABGRASS_GDD_START = 200;
export const GP_HOLD = 0.2;

export function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function fahrenheitToCelsius(f: number): number {
  return (f - 32) * 5 / 9;
}

export function celsiusToFahrenheit(c: number): number {
  return c * 9 / 5 + 32;
}

export function millimetersToInches(mm: number): number {
  return mm / 25.4;
}

export function dayMeanTempF(day: ForecastDay): number | null {
  const hi = finite(day.hi);
  const lo = finite(day.lo);
  if (hi == null || lo == null) return null;
  return (hi + lo) / 2;
}

export function growingDegreeDaysBase50(meanTempsF: number[]): number {
  return meanTempsF.reduce((sum, temp) => {
    if (!Number.isFinite(temp)) return sum;
    return sum + Math.max(0, temp - 50);
  }, 0);
}

/** Smith-Kerns logistic probability. Temperature is Fahrenheit and converted to Celsius. */
export function smithKernsProbability(meanTempF: number, meanRelativeHumidity: number): number {
  const tempC = fahrenheitToCelsius(meanTempF);
  const logit = SMITH_KERNS.intercept + SMITH_KERNS.humidity * meanRelativeHumidity + SMITH_KERNS.tempC * tempC;
  const probability = 1 / (1 + Math.exp(-logit));
  return Math.min(1, Math.max(0, probability));
}

export interface FiveDayMean {
  tempF: number;
  relativeHumidity: number;
  days: number;
}

/** Needs at least 3 days that actually have both a mean temperature and a mean humidity. */
export function fiveDayMean(days: ForecastDay[]): FiveDayMean | null {
  const paired = days
    .map(day => {
      const tempF = dayMeanTempF(day);
      const relativeHumidity = finite(day.humidityMean);
      if (tempF == null || relativeHumidity == null) return null;
      return { tempF, relativeHumidity };
    })
    .filter((day): day is { tempF: number; relativeHumidity: number } => day != null)
    .slice(-5);
  if (paired.length < 3) return null;
  const tempF = paired.reduce((sum, day) => sum + day.tempF, 0) / paired.length;
  const relativeHumidity = paired.reduce((sum, day) => sum + day.relativeHumidity, 0) / paired.length;
  return { tempF, relativeHumidity, days: paired.length };
}

export function sprayBlockers(windMph: number | null, precipChance: number | null): string[] {
  const reasons: string[] = [];
  if (windMph != null && windMph > SPRAY_WIND_LIMIT_MPH) {
    reasons.push(`Wind is ${round(windMph)} mph, above the ${SPRAY_WIND_LIMIT_MPH} mph drift limit`);
  }
  if (precipChance != null && precipChance >= SPRAY_RAIN_LIMIT_PCT) {
    reasons.push(`Precipitation probability is ${round(precipChance)}% within about 24 hours`);
  }
  return reasons;
}

export interface FrostAssessment {
  delay: boolean;
  reason: string;
}

export function assessFrost(input: {
  airTempF: number | null;
  surfaceTempF: number | null;
  windMph: number | null;
  cloudCover: number | null;
}): FrostAssessment {
  const air = input.airTempF;
  const surface = input.surfaceTempF;
  if (surface != null && surface <= 32) {
    return {
      delay: true,
      reason: `Surface temperature is ${round(surface)}°F, at or below freezing. Keep mowers, rollers, and carts off until the canopy is frost-free.`,
    };
  }
  if (air != null && air <= 34) {
    return {
      delay: true,
      reason: `Air temperature is ${round(air)}°F, cold enough for frost on the leaf. Keep traffic off until the canopy is frost-free.`,
    };
  }
  const calm = input.windMph == null || input.windMph <= 5;
  const clear = input.cloudCover == null || input.cloudCover <= 30;
  if (air != null && air <= 40 && calm && clear && (surface == null || surface <= 38)) {
    return {
      delay: true,
      reason: `Air is ${round(air)}°F with light wind and a clear sky, which favors radiational frost. Confirm the canopy is frost-free before play or mowing.`,
    };
  }
  if (air == null && surface == null) {
    return { delay: false, reason: "Air and surface temperatures are missing, so frost cannot be judged." };
  }
  return { delay: false, reason: "Current air, surface, wind, and cloud readings do not call for a frost delay." };
}

export type CrabgrassWindow = "too-early" | "open" | "closing" | "past" | "unknown";

export function crabgrassWindow(input: { gdd50: number | null; soilTempsF: number[] }): CrabgrassWindow {
  const soils = input.soilTempsF.filter(temp => Number.isFinite(temp));
  const gdd = input.gdd50 != null && Number.isFinite(input.gdd50) ? input.gdd50 : null;
  const recent = soils.slice(-3);
  const germinating = recent.length >= 3 && recent.every(temp => temp >= 55);
  const latest = soils.length > 0 ? soils[soils.length - 1] : null;

  if (gdd != null && gdd >= 400) return "past";
  if (gdd != null && gdd >= CRABGRASS_GDD_START) return germinating || (latest != null && latest >= 55) ? "closing" : "closing";
  if (germinating && (gdd == null || gdd >= 150)) return "closing";
  if (gdd != null && gdd >= 80 && gdd < CRABGRASS_GDD_START) return "open";
  if (gdd == null && latest != null && latest >= 48 && latest < 55) return "open";
  if (latest != null && latest < 48 && (gdd == null || gdd < 80)) return "too-early";
  if (gdd != null && gdd < 80) return "too-early";
  return "unknown";
}

export function emptyForecast(): ForecastSnapshot {
  return {
    tempF: null,
    humidity: null,
    dewPointF: null,
    windMph: null,
    soilTempF: null,
    soilTemp6cmF: null,
    cloudCover: null,
    daily: [],
    history: [],
    gdd50: null,
    precipNext24: null,
  };
}

export function forecastFromWeather(weather: {
  current: {
    temp?: number | null;
    humidity?: number | null;
    dewPoint?: number | null;
    windSpeed?: number | null;
    soilTemp?: number | null;
    soilTemp6cm?: number | null;
    cloudCover?: number | null;
  } | null;
  daily?: ForecastDay[];
  history?: ForecastDay[];
  gdd50?: number | null;
  precipNext24?: number | null;
} | null | undefined): ForecastSnapshot {
  if (!weather) return emptyForecast();
  const current = weather.current;
  return {
    tempF: finite(current?.temp),
    humidity: finite(current?.humidity),
    dewPointF: finite(current?.dewPoint),
    windMph: finite(current?.windSpeed),
    soilTempF: finite(current?.soilTemp),
    soilTemp6cmF: finite(current?.soilTemp6cm),
    cloudCover: finite(current?.cloudCover),
    daily: weather.daily ?? [],
    history: weather.history ?? [],
    gdd50: finite(weather.gdd50),
    precipNext24: finite(weather.precipNext24),
  };
}

function round(value: number, digits = 0): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

function pct(probability: number): string {
  return `${Math.round(probability * 100)}%`;
}

function knownAge(days: number): number | null {
  if (!Number.isFinite(days) || days >= 9000) return null;
  return days < 0 ? 0 : days;
}

function agePhrase(days: number, noun: string): string {
  const age = knownAge(days);
  if (age == null) return `No completed ${noun} is logged`;
  return `${age} days since the last logged ${noun}`;
}

function meanFromHistory(forecast: ForecastSnapshot): number | null {
  const means = fiveDayMean(forecast.history.length > 0 ? forecast.history : forecast.daily.slice(0, 1));
  if (means) return means.tempF;
  const today = forecast.daily[0];
  if (today) return dayMeanTempF(today);
  return forecast.tempF;
}

function nightLowF(forecast: ForecastSnapshot): number | null {
  const lows = [forecast.daily[0]?.lo, forecast.daily[1]?.lo].map(finite).filter((value): value is number => value != null);
  if (lows.length === 0) return null;
  return Math.min(...lows);
}

function dayHighF(forecast: ForecastSnapshot): number | null {
  const values = [forecast.tempF, finite(forecast.daily[0]?.hi)].filter((value): value is number => value != null);
  if (values.length === 0) return null;
  return Math.max(...values);
}

function soilSeries(forecast: ForecastSnapshot): number[] {
  const fromHistory = forecast.history.map(day => finite(day.soil0cmF)).filter((value): value is number => value != null);
  const fromDaily = forecast.daily.map(day => finite(day.soil0cmF)).filter((value): value is number => value != null);
  const series = fromHistory.length > 0 ? fromHistory : fromDaily;
  if (series.length === 0 && forecast.soilTempF != null) return [forecast.soilTempF];
  return series;
}

function deepSoilF(forecast: ForecastSnapshot): number | null {
  if (forecast.soilTemp6cmF != null) return forecast.soilTemp6cmF;
  const soils = forecast.daily.map(day => finite(day.soil6cmF)).filter((value): value is number => value != null);
  return soils.length > 0 ? soils[0] : null;
}

function maxRain(forecast: ForecastSnapshot, days: number): number | null {
  const values = forecast.daily.slice(0, days).map(day => finite(day.rain)).filter((value): value is number => value != null);
  if (values.length === 0) return null;
  return Math.max(...values);
}

interface StandArea {
  area: AreaTurf;
  turf: Turfgrass;
  stand: ActiveStand;
  gp: number | null;
}

function describeAreas(areas: StandArea[]): string {
  return areas.map(item => `${item.area.name} (${item.turf.resolved ? item.turf.label : item.area.grassType || "unrecognized turf"})`).join("; ");
}

function preferredArea(areas: StandArea[]): AreaTurf["area"] {
  const order: AreaTurf["area"][] = ["greens", "tees", "fairways", "rough", "all"];
  for (const area of order) {
    if (areas.some(item => item.area.area === area)) return area;
  }
  return "all";
}

function greensEntry(stands: StandArea[]): StandArea | null {
  return stands.find(item => item.area.name.toLowerCase() === "greens")
    ?? stands.find(item => item.area.area === "greens")
    ?? null;
}

function noteHas(notes: string[], ...needles: string[]): boolean {
  const blob = notes.join(" ").toLowerCase();
  return needles.some(needle => blob.includes(needle));
}

function nextOpenSprayDay(forecast: ForecastSnapshot): number {
  const index = forecast.daily.findIndex((day, i) => {
    if (i === 0) return false;
    const rain = finite(day.rain);
    const wind = finite(day.windMaxMph);
    const hi = finite(day.hi);
    return (rain == null || rain < 40) && (wind == null || wind <= SPRAY_WIND_LIMIT_MPH) && (hi == null || hi < 90);
  });
  return index > 0 ? index : 2;
}

export function buildMaintenanceRules(input: MaintenanceInput): RuleHit[] {
  const hits: RuleHit[] = [];
  const forecast = input.forecast;
  const meanTemp = meanFromHistory(forecast);
  const stands: StandArea[] = input.areas.map(area => {
    const turf = turfProfile(area.grassType);
    const stand = activeStand(turf, meanTemp, input.month);
    return { area, turf, stand, gp: standGrowthPotential(turf, meanTemp, input.month) };
  });
  const greens = greensEntry(stands);
  const susceptible = (disease: DiseaseKey) => stands.filter(item => turfSusceptible(item.turf, disease, item.stand));

  const precip24 = forecast.precipNext24 ?? finite(forecast.daily[0]?.rain);
  const blockers = sprayBlockers(forecast.windMph, precip24);
  if (blockers.length > 0) {
    hits.push({
      id: "delay-spray",
      title: "Delay spray applications",
      urgency: "urgent",
      area: "all",
      category: "chemical",
      reason: `${blockers.join(". ")}. Applications made in these conditions drift or wash off.`,
      detail: `Wait for wind at or below ${SPRAY_WIND_LIMIT_MPH} mph and no meaningful rain for about 24 hours. The next clearer day in this forecast is about ${forecast.daily[nextOpenSprayDay(forecast)]?.day ?? "later this week"}.`,
      basedOn: blockers,
      taskType: "special",
      taskPriority: "high",
      dayOffset: nextOpenSprayDay(forecast),
    });
  }

  const sprayIndex = forecast.daily.findIndex((day, i) => {
    if (i === 0) return false;
    const rain = finite(day.rain);
    const wind = finite(day.windMaxMph);
    return rain != null && rain < 40 && (wind == null || wind <= SPRAY_WIND_LIMIT_MPH);
  });
  if (blockers.length > 0 && sprayIndex > 0 && forecast.daily[sprayIndex]) {
    const day = forecast.daily[sprayIndex];
    hits.push({
      id: "spray-window",
      title: `Spray window: ${day.day}`,
      urgency: "upcoming",
      area: "all",
      category: "chemical",
      reason: `${day.day} shows about ${round(day.rain)}% rain${day.windMaxMph != null ? ` and a ${round(day.windMaxMph)} mph wind max` : ""}. Confirm wind is still at or below ${SPRAY_WIND_LIMIT_MPH} mph that morning.`,
      detail: "Mix only what that morning's wind and radar still allow. A forecast window is not a substitute for the label's rain restriction.",
      basedOn: forecast.daily.slice(0, sprayIndex + 1).map(item => `${item.day}: ${item.rain}% rain${item.windMaxMph != null ? `, wind max ${round(item.windMaxMph)} mph` : ""}`),
      taskType: "special",
      taskPriority: "low",
      dayOffset: sprayIndex,
    });
  }

  const model = fiveDayMean(forecast.history);
  const dollarAreas = susceptible("dollar-spot").filter(item => (item.gp ?? 0) >= 0.3);
  const dollarTempOk = model != null && model.tempF >= 55 && model.tempF <= 86;
  const dollarProb = model && dollarTempOk ? smithKernsProbability(model.tempF, model.relativeHumidity) : null;
  const dollarObserved = noteHas(input.notes, "dollar spot");
  if ((dollarProb != null && dollarProb >= DOLLAR_SPOT_ACTION && dollarAreas.length > 0) || (dollarObserved && susceptible("dollar-spot").length > 0)) {
    const areas = dollarAreas.length > 0 ? dollarAreas : susceptible("dollar-spot");
    const fungicideAge = knownAge(input.days.fungicide);
    const urgent = (dollarProb != null && dollarProb >= 0.4) || (fungicideAge != null && fungicideAge > 21 && (dollarProb ?? 0) >= DOLLAR_SPOT_ACTION);
    const modelText = model == null
      ? "The 5-day temperature and humidity history needed for the Smith-Kerns model is not available."
      : dollarProb == null
      ? `The ${model.days}-day mean is ${round(model.tempF, 1)}°F and ${round(model.relativeHumidity)}% relative humidity, outside the 55–86°F range used for the Smith-Kerns model.`
      : `Smith-Kerns dollar spot probability is ${pct(dollarProb)} from a ${model.days}-day mean of ${round(model.tempF, 1)}°F and ${round(model.relativeHumidity)}% relative humidity (action level ${pct(DOLLAR_SPOT_ACTION)}).`;
    const observedText = dollarObserved
      ? (dollarProb != null && dollarProb >= DOLLAR_SPOT_ACTION
        ? "A recent note also reports dollar spot."
        : "A recent note reports dollar spot. Confirm the spots are still active before spraying, because the current temperature does not support the model.")
      : "";
    hits.push({
      id: "dollar-spot",
      title: "Dollar spot pressure",
      urgency: urgent ? "urgent" : "recommended",
      area: preferredArea(areas),
      category: "chemical",
      reason: `${modelText} ${observedText} Affected turf: ${describeAreas(areas)}.`.replace(/\s+/g, " ").trim(),
      detail: `Scout before treating. Where the model is at or above ${pct(DOLLAR_SPOT_ACTION)}, a preventive fungicide on a 14- to 21-day interval is warranted. Rotate modes of action. ${fungicideAge == null ? "No fungicide application is logged, so this is not treated as an overdue spray." : `Last logged fungicide was ${fungicideAge} days ago.`}`,
      basedOn: [
        modelText,
        dollarObserved ? "Recent note: dollar spot" : "",
        describeAreas(areas),
        fungicideAge == null ? "Fungicide history: never recorded" : `${fungicideAge} days since fungicide`,
      ].filter(Boolean),
      taskType: "chemical",
      taskPriority: urgent ? "high" : "medium",
      dayOffset: blockers.length > 0 ? nextOpenSprayDay(forecast) : 1,
    });
  }

  const brownAreas = susceptible("brown-patch");
  const low = nightLowF(forecast);
  const humidity = forecast.humidity;
  if (brownAreas.length > 0 && low != null && humidity != null && low >= 68 && humidity >= 90) {
    hits.push({
      id: "brown-patch",
      title: "Brown patch pressure",
      urgency: low >= 72 && humidity >= 95 ? "urgent" : "recommended",
      area: preferredArea(brownAreas),
      category: "chemical",
      reason: `Nearby night low is ${round(low)}°F and relative humidity is ${round(humidity)}%. Brown patch on cool-season turf is associated with nights at or above about 68°F and humidity near 90% or higher. This is not the warm-season large patch disease. Affected turf: ${describeAreas(brownAreas)}.`,
      detail: "Reduce nitrogen until pressure drops, drag off dew, and use a fungicide labeled for brown patch if the stand is one of the affected grasses. Do not use this rule on bermudagrass or zoysiagrass.",
      basedOn: [`Night low ${round(low)}°F`, `Humidity ${round(humidity)}%`, describeAreas(brownAreas)],
      taskType: "chemical",
      taskPriority: "high",
      dayOffset: blockers.length > 0 ? nextOpenSprayDay(forecast) : 1,
    });
  } else if (noteHas(input.notes, "brown patch") && brownAreas.length > 0) {
    hits.push({
      id: "brown-patch",
      title: "Brown patch noted on susceptible turf",
      urgency: "recommended",
      area: preferredArea(brownAreas),
      category: "chemical",
      reason: `A recent note mentions brown patch. ${low == null || humidity == null ? "Night temperature or humidity is missing, so the weather model cannot confirm the window." : `Nearby night low is ${round(low)}°F and humidity is ${round(humidity)}%, which is outside the usual night-temperature model.`} Affected turf: ${describeAreas(brownAreas)}.`,
      detail: "Confirm the patch is brown patch and not large patch before choosing a product. Ease off nitrogen on the noted stand.",
      basedOn: ["Recent note: brown patch", describeAreas(brownAreas)],
      taskType: "chemical",
      taskPriority: "medium",
      dayOffset: 1,
    });
  }

  const pythiumAreas = susceptible("pythium-blight");
  const high = dayHighF(forecast);
  if (pythiumAreas.length > 0 && high != null && low != null && humidity != null && high >= 86 && low >= 68 && humidity >= 90) {
    hits.push({
      id: "pythium",
      title: "Pythium blight risk",
      urgency: "urgent",
      area: preferredArea(pythiumAreas),
      category: "chemical",
      reason: `Daytime high is ${round(high)}°F, nearby night low is ${round(low)}°F, and humidity is ${round(humidity)}%. Pythium blight is associated with days at or above about 86°F, nights staying at or above about 68°F, and humidity at or above 90%. Affected turf: ${describeAreas(pythiumAreas)}.`,
      detail: "This can move in hours on bentgrass, Poa annua, and ryegrass. Use a product labeled for Pythium, stop extra irrigation, and keep the canopy drying. Bermudagrass and zoysiagrass are not the target of this blight rule.",
      basedOn: [`High ${round(high)}°F`, `Night low ${round(low)}°F`, `Humidity ${round(humidity)}%`, describeAreas(pythiumAreas)],
      taskType: "chemical",
      taskPriority: "high",
      dayOffset: 0,
    });
  }

  const anthracnoseAreas = susceptible("anthracnose").filter(item => item.stand === "cool");
  const soil = forecast.soilTempF;
  const anthracnoseHeat = anthracnoseAreas.filter(item => {
    const threshold = item.turf.heatStressSoilF ?? 78;
    return soil != null && soil >= threshold && (forecast.tempF ?? 0) >= 85;
  });
  if (anthracnoseHeat.length > 0) {
    const fertAge = knownAge(input.days.fertilize);
    hits.push({
      id: "anthracnose",
      title: "Anthracnose risk on bentgrass or Poa",
      urgency: "recommended",
      area: preferredArea(anthracnoseHeat),
      category: "chemical",
      reason: `Soil is ${round(soil ?? 0)}°F and air is ${round(forecast.tempF ?? 0)}°F. Basal anthracnose favors heat-stressed annual bluegrass and creeping bentgrass, especially when nitrogen is actually low. ${fertAge == null ? "Fertility history was never recorded, so low nitrogen is not assumed." : `Last logged nitrogen was ${fertAge} days ago.`}`,
      detail: `Raise the mowing height toward the top of the range for this grass and ease traffic. ${fertAge != null && fertAge > 14 ? "A light spoon-feeding near the low end of the rate is appropriate." : "Do not add a heavy nitrogen application just because the log is empty."} A contact fungicide can be part of the program during sustained heat.`,
      basedOn: [`Soil ${round(soil ?? 0)}°F`, `Air ${round(forecast.tempF ?? 0)}°F`, describeAreas(anthracnoseHeat), fertAge == null ? "Fertility: never recorded" : `${fertAge} days since nitrogen`],
      taskType: "chemical",
      taskPriority: "medium",
      dayOffset: blockers.length > 0 ? nextOpenSprayDay(forecast) : 1,
    });
  }

  const largePatchAreas = susceptible("large-patch");
  const patchSoil = deepSoilF(forecast) ?? soil;
  const patchSeason = [2, 3, 4, 8, 9, 10].includes(input.month);
  if (largePatchAreas.length > 0 && patchSeason && patchSoil != null && patchSoil >= 50 && patchSoil <= 70) {
    hits.push({
      id: "large-patch",
      title: "Large patch window on warm-season turf",
      urgency: "recommended",
      area: preferredArea(largePatchAreas),
      category: "chemical",
      reason: `Soil near ${round(patchSoil)}°F in ${monthName(input.month)} is inside the roughly 50–70°F spring and fall window for large patch on ${describeAreas(largePatchAreas)}. This is the warm-season Rhizoctonia, not brown patch of ryegrass or tall fescue.`,
      detail: "A preventive fungicide is timed to this soil-temperature window. Avoid heavy nitrogen while patches are active. Do not treat bermudagrass or zoysiagrass with a cool-season brown patch diagnosis unless the symptoms match.",
      basedOn: [`Soil ${round(patchSoil)}°F`, monthName(input.month), describeAreas(largePatchAreas)],
      taskType: "chemical",
      taskPriority: "medium",
      dayOffset: blockers.length > 0 ? nextOpenSprayDay(forecast) : 2,
    });
  }

  const sdsAreas = stands.filter(item => item.turf.sdsHost);
  const sdsSeason = [8, 9, 10].includes(input.month);
  if (sdsAreas.length > 0 && sdsSeason && patchSoil != null && patchSoil >= 55 && patchSoil <= 75) {
    hits.push({
      id: "spring-dead-spot",
      title: "Spring dead spot preventive window",
      urgency: "recommended",
      area: preferredArea(sdsAreas),
      category: "chemical",
      reason: `Bermudagrass is infected by spring dead spot in fall, while soil a few inches deep is about 55–75°F. Soil is ${round(patchSoil)}°F in ${monthName(input.month)}. Symptoms appear the following spring, so a spring application does not replace this fall window.`,
      detail: "Two applications about 21–28 days apart are the usual preventive program on bermudagrass fairways, tees, and greens that have a history of the disease. Zoysiagrass is not the primary host.",
      basedOn: [`Soil ${round(patchSoil)}°F`, monthName(input.month), describeAreas(sdsAreas)],
      taskType: "chemical",
      taskPriority: "medium",
      dayOffset: blockers.length > 0 ? nextOpenSprayDay(forecast) : 3,
    });
  }

  const grayAreas = susceptible("gray-leaf-spot");
  if (grayAreas.length > 0 && humidity != null && high != null && high >= 80 && humidity >= 85 && input.month >= 5 && input.month <= 8) {
    hits.push({
      id: "gray-leaf-spot",
      title: "Gray leaf spot pressure",
      urgency: humidity >= 90 ? "urgent" : "recommended",
      area: preferredArea(grayAreas),
      category: "chemical",
      reason: `Air is ${round(high)}°F with ${round(humidity)}% humidity. Gray leaf spot favors hot, humid weather on perennial ryegrass and St. Augustinegrass. Affected turf: ${describeAreas(grayAreas)}.`,
      detail: "Check ryegrass, including rye overseeded into bermuda if the rye is still the active stand, and St. Augustinegrass. Avoid excess nitrogen while lesions are active.",
      basedOn: [`High ${round(high)}°F`, `Humidity ${round(humidity)}%`, describeAreas(grayAreas)],
      taskType: "chemical",
      taskPriority: "medium",
      dayOffset: 1,
    });
  }

  const crab = crabgrassWindow({ gdd50: forecast.gdd50, soilTempsF: soilSeries(forecast) });
  if (crab === "open" || crab === "closing") {
    const overseed = stands.some(item => item.turf.id === "bermuda-overseed-rye" || item.turf.physiology === "overseed-bermuda");
    const gddText = forecast.gdd50 == null ? "Year-to-date growing degree days are unavailable." : `Year-to-date GDD base 50°F is ${round(forecast.gdd50)}.`;
    const soilText = soilSeries(forecast).length > 0 ? `Recent surface soil readings: ${soilSeries(forecast).slice(-3).map(temp => `${round(temp)}°F`).join(", ")}.` : "Surface soil temperature is missing.";
    hits.push({
      id: "pre-emergent",
      title: crab === "closing" ? "Crabgrass pre-emergent window is closing" : "Crabgrass pre-emergent window is open",
      urgency: crab === "closing" ? "urgent" : "recommended",
      area: "rough",
      category: "chemical",
      reason: `${gddText} ${soilText} Smooth crabgrass germinates after surface soil stays near 55°F, often around ${CRABGRASS_GDD_START} GDD base 50°F. Apply before that, not when soil is already near 65°F.`,
      detail: `Target rough and fairways, not putting greens. Water the application in if the label requires it. Skip areas that will be seeded in the next couple of months. ${overseed ? "On bermuda overseeded with rye, a spring pre-emergent also removes the ryegrass — use it only if that transition is intended." : ""}`,
      basedOn: [gddText, soilText, crab === "closing" ? "Germination threshold is close or already met" : "Still before the usual germination threshold"],
      taskType: "chemical",
      taskPriority: crab === "closing" ? "high" : "medium",
      dayOffset: crab === "closing" ? 0 : 2,
    });
  }

  const broadleafAreas = stands.filter(item =>
    item.area.area === "rough"
    && item.stand === "cool"
    && item.turf.resolved
    && !item.turf.scientificName.includes("Agrostis")
    && (item.turf.diseases.includes("brown-patch") || item.turf.id.startsWith("kentucky") || item.turf.id.startsWith("fine-fescue") || item.turf.id.includes("rye") || item.turf.id.includes("fescue")),
  );
  if (broadleafAreas.length > 0 && input.month >= 2 && input.month <= 4 && forecast.tempF != null && forecast.tempF >= 55 && forecast.tempF <= 80) {
    hits.push({
      id: "broadleaf",
      title: "Broadleaf window on cool-season rough",
      urgency: "upcoming",
      area: "rough",
      category: "chemical",
      reason: `Air is ${round(forecast.tempF)}°F in spring, inside the roughly 55–80°F range for a post-emergent broadleaf application on ${describeAreas(broadleafAreas)}.`,
      detail: "Do not put a standard broadleaf mix on bentgrass or on heat-stressed turf, and do not spray if wind is above 10 mph. Wait if the forecast high is above 85°F.",
      basedOn: [`Air ${round(forecast.tempF)}°F`, describeAreas(broadleafAreas)],
      taskType: "chemical",
      taskPriority: "low",
      dayOffset: blockers.length > 0 ? nextOpenSprayDay(forecast) : 3,
    });
  }

  if (input.month === 5 || input.month === 6) {
    const insecticideAge = knownAge(input.days.insecticide);
    if (insecticideAge == null || insecticideAge > 45) {
      hits.push({
        id: "grub-preventive",
        title: "White grub preventive window",
        urgency: "upcoming",
        area: "fairways",
        category: "chemical",
        reason: `${monthName(input.month)} is the usual preventive window, before annual white grub eggs hatch. ${insecticideAge == null ? "No insecticide application is logged, so this is a calendar reminder rather than a count of grubs in the soil." : `Last logged insecticide was ${insecticideAge} days ago.`}`,
        detail: "A preventive product has to be watered in. This is not an annual bluegrass weevil spray and it is not proof that a damaging population is present.",
        basedOn: [monthName(input.month), insecticideAge == null ? "Insecticide history: never recorded" : `${insecticideAge} days since insecticide`],
        taskType: "chemical",
        taskPriority: "low",
        dayOffset: 4,
      });
    }
  }

  const abwHosts = stands.filter(item => item.turf.id === "poa-annua" || item.turf.id === "bent-poa-mix" || item.turf.physiology === "bent-poa" || item.turf.scientificName.includes("Agrostis") || item.turf.scientificName.includes("Poa annua"));
  const abwClimate = input.climateZone == null || input.climateZone === "cool-humid" || input.climateZone === "cool-arid" || input.climateZone === "transition";
  if (abwHosts.length > 0 && abwClimate && (input.month === 3 || input.month === 4) && input.climateZone !== "warm-humid" && input.climateZone !== "warm-arid") {
    hits.push({
      id: "abw",
      title: "Annual bluegrass weevil — scout adults",
      urgency: "recommended",
      area: preferredArea(abwHosts),
      category: "chemical",
      reason: `April and May are the adult-emergence period for annual bluegrass weevil on annual bluegrass and bentgrass in cool and transition climates. Host turf here: ${describeAreas(abwHosts)}. ${input.climateZone == null ? "Climate zone is not set, so confirm this pest is actually in the region before treating." : `Climate zone: ${input.climateZone}.`}`,
      detail: "Time sprays to adult activity, often near forsythia bloom, rather than to the June–July white grub window. Warm-humid and warm-arid courses are left out of this rule.",
      basedOn: [monthName(input.month), describeAreas(abwHosts), input.climateZone ?? "Climate zone not set"],
      taskType: "chemical",
      taskPriority: "medium",
      dayOffset: 2,
    });
  }

  const overseedHosts = stands.filter(item => item.turf.overseedHost);
  const warmGp = meanTemp == null ? null : standGrowthPotential(overseedHosts[0]?.turf ?? turfProfile("bermudagrass-hybrid"), meanTemp, input.month);
  const overseedSoil = deepSoilF(forecast) ?? soil;
  if (overseedHosts.length > 0 && input.month >= 7 && input.month <= 9) {
    const tooEarly = (warmGp != null && warmGp > 0.65) || (overseedSoil != null && overseedSoil > 78);
    const closing = (warmGp != null && warmGp < 0.3) || (overseedSoil != null && overseedSoil < 62) || (meanTemp != null && meanTemp < 62);
    const open = !tooEarly && (
      (overseedSoil != null && overseedSoil >= 62 && overseedSoil <= 75)
      || (warmGp != null && warmGp >= 0.3 && warmGp <= 0.65)
      || (meanTemp != null && meanTemp < 75 && meanTemp >= 62)
    );
    if (open || closing) {
      const playAreas = overseedHosts.filter(item => item.area.area !== "greens");
      const listed = playAreas.length > 0 ? playAreas : overseedHosts;
      hits.push({
        id: "overseeding",
        title: closing ? "Bermudagrass overseed window is closing" : "Bermudagrass overseed window",
        urgency: closing ? "urgent" : "recommended",
        area: preferredArea(listed),
        category: "mechanical",
        reason: `Overseeding is for bermudagrass as it slows, not for zoysiagrass or paspalum. ${meanTemp == null ? "A mean temperature is missing." : `Recent mean temperature is about ${round(meanTemp, 1)}°F.`} ${warmGp == null ? "" : `Bermudagrass growth potential is ${pct(warmGp)}.`} ${overseedSoil == null ? "" : `Soil is ${round(overseedSoil)}°F.`}`.replace(/\s+/g, " ").trim(),
        detail: `Fairways and tees are the usual target, at about 8–12 lb perennial ryegrass per 1,000 sq ft after a light verticut. Ultradwarf greens are often left un-overseeded; if greens are overseeded, the rate is higher (about 15–25 lb/1,000) and the surface will be ryegrass until spring transition. ${playAreas.length === 0 ? "The only bermudagrass on this course is on greens, so treat overseeding as optional." : `Areas: ${describeAreas(listed)}.`} Zoysiagrass was not included.`,
        basedOn: [
          meanTemp == null ? "Mean temperature unavailable" : `Mean ${round(meanTemp, 1)}°F`,
          warmGp == null ? "Growth potential unavailable" : `Bermuda growth potential ${pct(warmGp)}`,
          overseedSoil == null ? "Soil temperature unavailable" : `Soil ${round(overseedSoil)}°F`,
        ],
        taskType: "seasonal",
        taskPriority: closing ? "high" : "medium",
        dayOffset: closing ? 1 : 5,
      });
    }
  }

  if (greens) {
    const heat = greens.stand === "cool"
      && greens.turf.heatStressSoilF != null
      && soil != null
      && soil > greens.turf.heatStressSoilF;
    const extreme = heat && greens.turf.extremeHeatSoilF != null && soil != null && soil > greens.turf.extremeHeatSoilF;
    const gp = greens.gp;
    const growing = gp != null && gp >= greens.turf.aerifyMinGp;
    const dormant = gp != null && gp < GP_HOLD;

    if (forecast.tempF != null && (dormant || assessFrost({
      airTempF: forecast.tempF,
      surfaceTempF: soil,
      windMph: forecast.windMph,
      cloudCover: forecast.cloudCover,
    }).delay && (forecast.tempF <= 45))) {
      if (dormant) {
        hits.push({
          id: "growth-hold",
          title: `Hold growth practices — ${greens.turf.resolved ? greens.turf.label : "greens"}`,
          urgency: "recommended",
          area: "greens",
          category: "cultural",
          reason: `Growth potential is ${pct(gp ?? 0)} at a mean temperature near ${round(meanTemp ?? forecast.tempF, 1)}°F. The ${greens.stand === "warm" ? "warm-season optimum is 88°F (31°C)" : greens.stand === "cool" ? "cool-season optimum is 68°F (20°C)" : "species is not recognized, so no species curve was applied"}. Verticutting, core aerification, and a heavier nitrogen push wait until growth potential is back above about ${pct(greens.turf.aerifyMinGp)}.`,
          detail: "Keep the current mowing height. Do not chase green speed by dropping the height while the stand is barely growing.",
          basedOn: [`Growth potential ${pct(gp ?? 0)}`, `Mean ${round(meanTemp ?? forecast.tempF, 1)}°F`, greens.turf.label],
          taskType: "special",
          taskPriority: "medium",
          dayOffset: 0,
        });
      }
    }

    const frost = assessFrost({
      airTempF: forecast.tempF,
      surfaceTempF: soil,
      windMph: forecast.windMph,
      cloudCover: forecast.cloudCover,
    });
    if (frost.delay) {
      hits.push({
        id: "frost-delay",
        title: "Frost delay — keep traffic off the turf",
        urgency: "urgent",
        area: "all",
        category: "cultural",
        reason: frost.reason,
        detail: "There is no fixed clock time for lifting the delay. Walk a green and check the leaf. Carts, mowers, and rollers stay off until the frost is gone.",
        basedOn: [
          forecast.tempF == null ? "Air temperature unavailable" : `Air ${round(forecast.tempF)}°F`,
          soil == null ? "Surface temperature unavailable" : `Surface ${round(soil)}°F`,
          forecast.windMph == null ? "Wind unavailable" : `Wind ${round(forecast.windMph)} mph`,
        ],
        taskType: "special",
        taskPriority: "high",
        dayOffset: 0,
      });
    }

    if (extreme && soil != null) {
      hits.push({
        id: "heat-stress-protocol",
        title: "Extreme heat protocol for cool-season greens",
        urgency: "urgent",
        area: "greens",
        category: "cultural",
        reason: `Soil is ${round(soil)}°F, above the ${greens.turf.extremeHeatSoilF}°F extreme-stress level for ${greens.turf.label}. This protocol is for cool-season putting turf, not bermudagrass.`,
        detail: `Raise the mowing height toward ${greens.turf.mowing.greens.max} inch, skip mowing on the hottest afternoons, syringe lightly at midday, and postpone core aerification, verticutting, and heavy nitrogen.`,
        basedOn: [`Soil ${round(soil)}°F`, `Threshold ${greens.turf.extremeHeatSoilF}°F`, greens.turf.label],
        taskType: "special",
        taskPriority: "high",
        dayOffset: 0,
      });
    } else if (heat && soil != null) {
      hits.push({
        id: "summer-stress-monitoring",
        title: "Heat stress on cool-season greens",
        urgency: "recommended",
        area: "greens",
        category: "irrigation",
        reason: `Soil is ${round(soil)}°F, above the ${greens.turf.heatStressSoilF}°F stress level for ${greens.turf.label}.`,
        detail: "Syringe during the hottest hours, finish irrigation early enough that the surface dries, mow in the morning, and do not drop the mowing height to chase speed. Solid-tine venting is the summer substitute for core aerification.",
        basedOn: [`Soil ${round(soil)}°F`, `Threshold ${greens.turf.heatStressSoilF}°F`, greens.turf.label],
        taskType: "daily",
        taskPriority: "medium",
        dayOffset: 0,
      });
    }

    if (heat && !extreme && forecast.tempF != null && forecast.tempF >= 88 && soil != null) {
      hits.push({
        id: "syringe",
        title: "Syringe cool-season greens",
        urgency: forecast.tempF >= 95 ? "urgent" : "recommended",
        area: "greens",
        category: "irrigation",
        reason: `Air is ${round(forecast.tempF)}°F and soil is ${round(soil)}°F. A brief syringe cools the canopy of ${greens.turf.label} without watering to runoff.`,
        detail: "Run heads or hand-water for well under a minute around midday, then stop. This is a cooling pass, not the nightly irrigation cycle.",
        basedOn: [`Air ${round(forecast.tempF)}°F`, `Soil ${round(soil)}°F`, greens.turf.label],
        taskType: "daily",
        taskPriority: forecast.tempF >= 95 ? "high" : "medium",
        dayOffset: 0,
      });
    }

    const rainSoon = maxRain(forecast, 3);
    const aerifyAge = knownAge(input.days.aerify);
    const aerifyEvery = adjustedAerifyInterval(greens.turf, input.weeklyRounds, input.soilType);
    const aerifyDue = (aerifyAge == null) || aerifyAge > aerifyEvery;
    if (greens.turf.resolved && heat && (aerifyAge == null || aerifyAge > 30)) {
      hits.push({
        id: "solid-tine",
        title: "Solid-tine venting instead of core aerification",
        urgency: "recommended",
        area: "greens",
        category: "mechanical",
        reason: `${agePhrase(input.days.aerify, "aerification")}. Core aerification of ${greens.turf.label} during heat stress removes turf that will not recover quickly. Solid tines relieve compaction without that harvest.`,
        detail: "Use solid tines, water afterward, and leave sand out unless a specific dry-spot program calls for it. Save hollow-tine aerification for when soil temperatures are back below the stress threshold and growth potential is healthy.",
        basedOn: [agePhrase(input.days.aerify, "aerification"), `Soil ${soil == null ? "unavailable" : `${round(soil)}°F`}`, greens.turf.label],
        taskType: "seasonal",
        taskPriority: "medium",
        dayOffset: (rainSoon ?? 0) > 50 ? 3 : 1,
      });
    } else if (greens.turf.resolved && !heat && !dormant && growing && aerifyDue && (rainSoon == null || rainSoon < 70)) {
      const summerBlocked = !greens.turf.summerCore && (input.month >= 5 && input.month <= 7);
      if (!summerBlocked) {
        hits.push({
          id: "aerify-greens",
          title: "Core aerify greens",
          urgency: aerifyAge != null && aerifyAge > aerifyEvery + 14 ? "urgent" : "upcoming",
          area: "greens",
          category: "mechanical",
          reason: `${agePhrase(input.days.aerify, "aerification")}. ${greens.turf.label} is in a growth window (growth potential ${gp == null ? "n/a" : pct(gp)}), so hollow-tine recovery is realistic. Target interval about ${aerifyEvery} days at the current traffic and soil.`,
          detail: `${greens.turf.ultradwarf ? "Use 3/8-inch hollow tines." : "Use about 1/2-inch hollow tines."} Follow with sand and keep the surface moist while holes close. ${greens.turf.summerCore ? "Warm-season greens can be cored while they are actively growing, including summer." : "Cool-season greens are cored in spring and early fall, not in summer heat."}`,
          basedOn: [agePhrase(input.days.aerify, "aerification"), `Growth potential ${gp == null ? "n/a" : pct(gp)}`, greens.turf.label, `Interval ${aerifyEvery} days`],
          taskType: "seasonal",
          taskPriority: "medium",
          dayOffset: (rainSoon ?? 0) > 60 ? 5 : 3,
        });
      }
    }

    const verticutAge = knownAge(input.days.verticutGreens);
    const verticutDue = verticutAge == null || verticutAge > greens.turf.verticutIntervalDays;
    const verticutOk = greens.turf.resolved && !heat && !dormant && gp != null && gp >= greens.turf.verticutMinGp && verticutDue && (rainSoon == null || rainSoon < 60);
    if (verticutOk) {
      const noted = noteHas(input.notes, "verticut");
      hits.push({
        id: "verticut-greens",
        title: "Verticut greens",
        urgency: noted || (verticutAge != null && verticutAge > greens.turf.verticutIntervalDays + 7) ? "urgent" : "recommended",
        area: "greens",
        category: "mechanical",
        reason: `${agePhrase(input.days.verticutGreens, "verticut")}. ${greens.turf.label} growth potential is ${pct(gp ?? 0)}, above the ${pct(greens.turf.verticutMinGp)} level used before verticutting this grass. Depth for this surface is about ${greens.turf.verticutDepthIn} inch, not a fairway-depth pass.${noted ? " A recent note also mentions grain or verticutting." : ""}`,
        detail: `Set the verticutter near ${greens.turf.verticutDepthIn} inch. ${greens.turf.ultradwarf ? "Ultradwarf greens are groomed shallow. A 1/4-inch pass is a fairway setting and is too deep here." : ""} Follow with the normal mowing height. If nitrogen is needed for recovery, stay at the low end of ${greens.turf.nitrogen ? `${greens.turf.nitrogen.min}–${greens.turf.nitrogen.max} lb N/1,000 sq ft` : "a confirmed rate for this species"}.`,
        basedOn: [agePhrase(input.days.verticutGreens, "verticut"), `Growth potential ${pct(gp ?? 0)}`, `Depth ${greens.turf.verticutDepthIn} in`, greens.turf.label],
        taskType: "seasonal",
        taskPriority: "medium",
        dayOffset: 2,
      });
    }

    const topdressAge = knownAge(input.days.topdress);
    if (greens.turf.resolved && !extreme && !dormant && gp != null && gp >= 0.45 && (topdressAge == null || topdressAge > 14) && (rainSoon == null || rainSoon < 60)) {
      hits.push({
        id: "topdress-greens",
        title: "Light sand dusting on greens",
        urgency: topdressAge != null && topdressAge > 28 ? "recommended" : "upcoming",
        area: "greens",
        category: "cultural",
        reason: `${agePhrase(input.days.topdress, "topdress")}. While ${greens.turf.label} is growing (growth potential ${pct(gp)}), a light dusting dilutes thatch. A routine dusting is about 0.5–1.5 cubic feet per 1,000 sq ft, roughly a few hundredths of an inch — not a 1/8-inch refill.`,
        detail: "Brush it in the same day. Save a heavier 1/8-inch application for the day greens are core aerified. Skip the dusting when the stand is dormant or under extreme heat stress.",
        basedOn: [agePhrase(input.days.topdress, "topdress"), `Growth potential ${pct(gp)}`, greens.turf.label],
        taskType: "seasonal",
        taskPriority: "low",
        dayOffset: 3,
      });
    }

    const fertAge = knownAge(input.days.fertilize);
    const fertProgram = greens.stand === "cool" && greens.turf.physiology === "overseed-bermuda"
      ? { min: 0.15, max: 0.35, intervalDays: 14 }
      : greens.turf.nitrogen;
    if (fertProgram && !dormant && gp != null && gp >= 0.35 && (fertAge == null || fertAge > fertProgram.intervalDays) && !extreme) {
      const rate = heat ? fertProgram.min : `${fertProgram.min}–${fertProgram.max}`;
      hits.push({
        id: "fertilize-greens",
        title: "Spoon-feed greens",
        urgency: fertAge != null && fertAge > fertProgram.intervalDays + 14 ? "recommended" : "upcoming",
        area: "greens",
        category: "cultural",
        reason: `${agePhrase(input.days.fertilize, "nitrogen application")}. ${greens.turf.label} growth potential is ${pct(gp)}. The working rate for this grass is ${rate} lb N/1,000 sq ft about every ${fertProgram.intervalDays} days while it is growing.${heat ? " Soil is hot, so stay at the low end of the rate." : ""}`,
        detail: heat
          ? `Use about ${fertProgram.min} lb N/1,000 sq ft as a foliar spray. Do not apply a heavy granular rate to heat-stressed cool-season turf.`
          : `Apply ${fertProgram.min}–${fertProgram.max} lb N/1,000 sq ft. ${greens.turf.nitrogen && greens.turf.nitrogen.max <= 0.25 ? "This species is kept on the lean side. Extra nitrogen hurts more than it helps." : "Match the rate to growth. Ultradwarf bermudagrass and ryegrass can take more than bentgrass or zoysiagrass."}`,
        basedOn: [agePhrase(input.days.fertilize, "nitrogen application"), `Growth potential ${pct(gp)}`, greens.turf.label],
        taskType: "weekly",
        taskPriority: "low",
        dayOffset: fertAge != null && fertAge > fertProgram.intervalDays + 14 ? 1 : 4,
      });
    }

    const wettingAge = knownAge(input.days.wettingAgent);
    const wettingSeason = (heat && greens.stand === "cool") || (greens.stand === "warm" && gp != null && gp >= 0.6 && input.month >= 4 && input.month <= 8);
    if (wettingSeason && (wettingAge == null || wettingAge > 28)) {
      hits.push({
        id: "wetting-agent",
        title: "Wetting agent for uneven moisture",
        urgency: "upcoming",
        area: "greens",
        category: "chemical",
        reason: `${agePhrase(input.days.wettingAgent, "wetting agent")}. ${heat ? "Hot soil on cool-season greens" : "Strong warm-season growth"} is when localized dry spots show up on ${greens.turf.label}.`,
        detail: "Apply a wetting agent at the label rate and water it in lightly. Revisit dry patches with a hand hose rather than raising the whole irrigation program.",
        basedOn: [agePhrase(input.days.wettingAgent, "wetting agent"), greens.turf.label, gp == null ? "Growth potential unavailable" : `Growth potential ${pct(gp)}`],
        taskType: "chemical",
        taskPriority: "low",
        dayOffset: 3,
      });
    }
  }

  const fairways = stands.filter(item => item.area.area === "fairways" && item.turf.resolved && item.stand === "warm");
  for (const fairway of fairways) {
    const gp = fairway.gp;
    const age = knownAge(input.days.verticutFairways);
    const due = age == null || age > fairway.turf.verticutIntervalDays;
    if (gp != null && gp >= fairway.turf.verticutMinGp && due && (maxRain(forecast, 3) ?? 0) < 60) {
      hits.push({
        id: "verticut-fairways",
        title: `Verticut fairways — ${fairway.turf.label}`,
        urgency: "upcoming",
        area: "fairways",
        category: "mechanical",
        reason: `${agePhrase(input.days.verticutFairways, "fairway verticut")}. ${fairway.turf.label} growth potential is ${pct(gp)}. Fairway depth can be deeper than a green; this profile uses about ${fairway.turf.verticutDepthIn === 0.15 && fairway.turf.ultradwarf ? "0.15" : fairway.turf.id.startsWith("bermuda") && !fairway.turf.ultradwarf ? "0.25" : fairway.turf.verticutDepthIn} inch only when the stand is growing hard enough to recover.`,
        detail: `${fairway.turf.scientificName.includes("japonica") ? "Zoysia japonica recovers slowly. One light pass at peak growth is enough." : "Collect clippings and keep the surface watered for a few days."} Skip this pass when growth potential is low.`,
        basedOn: [fairway.turf.label, `Growth potential ${pct(gp)}`, agePhrase(input.days.verticutFairways, "fairway verticut")],
        taskType: "seasonal",
        taskPriority: "low",
        dayOffset: 4,
      });
      break;
    }
  }

  const et0 = finite(forecast.daily[0]?.et0Inches);
  const rainToday = finite(forecast.daily[0]?.rain);
  if (et0 != null && et0 * 0.8 >= 0.18 && (rainToday == null || rainToday < 40)) {
    hits.push({
      id: "irrigation-et",
      title: "Irrigation check — reference ET is high",
      urgency: "recommended",
      area: "all",
      category: "irrigation",
      reason: `Today's reference ET0 is ${round(et0, 2)} inches. A turf coefficient near 0.8 puts crop ET around ${round(et0 * 0.8, 2)} inches. That is measured from the forecast, not estimated from temperature alone.`,
      detail: "Compare run times with that demand, then hand-water only the patches the heads miss. If a day in the next three shows a high rain chance, skip the cycle instead of adding to it.",
      basedOn: [`ET0 ${round(et0, 2)} in`, `Crop ET about ${round(et0 * 0.8, 2)} in`, rainToday == null ? "Rain chance unavailable" : `Rain chance today ${round(rainToday)}%`],
      taskType: "weekly",
      taskPriority: "medium",
      dayOffset: 1,
    });
  }

  const threeDay = maxRain(forecast, 3);
  if ((rainToday != null && rainToday >= 50) || (threeDay != null && threeDay >= 70)) {
    hits.push({
      id: "reduce-irrigation",
      title: "Hold irrigation for forecast rain",
      urgency: rainToday != null && rainToday >= 70 ? "urgent" : "upcoming",
      area: "all",
      category: "irrigation",
      reason: rainToday != null && rainToday >= 50
        ? `Today's precipitation probability is ${round(rainToday)}%. That is one day's chance, not a three-day total.`
        : `The highest precipitation probability in the next three days is ${round(threeDay ?? 0)}%.`,
      detail: "Turn off the automatic cycle until that rain passes, then recheck wet low spots before turning it back on.",
      basedOn: [
        rainToday == null ? "Today's rain chance unavailable" : `Today ${round(rainToday)}%`,
        threeDay == null ? "Three-day rain chance unavailable" : `Highest of the next 3 days ${round(threeDay)}%`,
      ],
      taskType: "special",
      taskPriority: "low",
      dayOffset: 0,
    });
  }

  return hits;
}

function adjustedAerifyInterval(turf: Turfgrass, weeklyRounds: number, soilType: MaintenanceInput["soilType"]): number {
  let interval = turf.aerifyIntervalDays;
  if (weeklyRounds > 1000) interval = Math.round(interval * 0.7);
  else if (weeklyRounds > 600) interval = Math.round(interval * 0.85);
  else if (weeklyRounds < 200) interval = Math.round(interval * 1.15);
  if (soilType === "clay") interval -= 7;
  if (soilType === "sand") interval += 7;
  return Math.max(21, interval);
}

function monthName(month: number): string {
  return ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][month] ?? "this month";
}

/** Mowing-height floor in 32nds of an inch for a greens grass. */
export function greensMowFloor32(grassType: string): number | null {
  const turf = turfProfile(grassType);
  if (!turf.resolved) return null;
  return Math.ceil(turf.mowing.greens.min * 32 - 1e-6);
}
