/**
 * Turns Open-Meteo JSON into the forecast the app stores.
 * `daily[0]` is always the course-local today, even when the request
 * includes `past_days` for the dollar-spot model.
 * ET0 is converted from millimeters to inches.
 */

import { growingDegreeDaysBase50, millimetersToInches, type ForecastDay } from "./agronomy.ts";
import type { CourseSunrise, DelayHour } from "./delays.ts";

export interface ParsedCurrent {
  temp: number;
  feelsLike: number;
  humidity: number;
  dewPoint: number;
  windSpeed: number;
  windDir: string;
  cloudCover: number;
  pressureInHg: number;
  weatherCode: number;
  description: string;
  isDay: boolean;
  soilTemp: number | null;
  soilTemp6cm: number | null;
}

export interface ParsedHourly {
  time: string;
  temp: number;
  precip: number;
  humidity: number;
}

export interface ParsedForecast {
  current: ParsedCurrent | null;
  hourly: ParsedHourly[];
  daily: ForecastDay[];
  history: ForecastDay[];
  gdd50: number | null;
  precipNext24: number | null;
  delayHours: DelayHour[];
  sunrises: CourseSunrise[];
  utcOffsetSeconds: number | null;
  timezone: string | null;
}

interface HourlyJson {
  time?: string[];
  temperature_2m?: number[];
  dew_point_2m?: number[];
  precipitation_probability?: number[];
  precipitation?: number[];
  relative_humidity_2m?: number[];
  cloud_cover?: number[];
  wind_speed_10m?: number[];
  weather_code?: number[];
  cape?: number[];
  soil_temperature_0cm?: number[];
  soil_temperature_6cm?: number[];
}

interface DailyJson {
  time?: string[];
  temperature_2m_max?: number[];
  temperature_2m_min?: number[];
  precipitation_probability_max?: number[];
  weather_code?: number[];
  sunrise?: string[];
  sunset?: string[];
  relative_humidity_2m_mean?: number[];
  wind_speed_10m_max?: number[];
  et0_fao_evapotranspiration?: number[];
}

export interface OpenMeteoForecast {
  timezone?: string;
  utc_offset_seconds?: number;
  current?: Record<string, number | null | undefined>;
  hourly?: HourlyJson;
  daily?: DailyJson;
}

const DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function courseLocalStamp(now: Date, utcOffsetSeconds: number): string {
  const shifted = new Date(now.getTime() + utcOffsetSeconds * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  const h = String(shifted.getUTCHours()).padStart(2, "0");
  return `${y}-${m}-${d}T${h}:00`;
}

export function formatCourseHour(iso: string): string {
  const h = Number(iso.slice(11, 13));
  if (!Number.isFinite(h)) return iso;
  if (h === 0) return "12am";
  if (h < 12) return `${h}am`;
  if (h === 12) return "12pm";
  return `${h - 12}pm`;
}

export function dayLabel(isoDate: string, todayIso: string): string {
  if (isoDate === todayIso) return "Today";
  const date = new Date(`${isoDate}T12:00:00Z`);
  return date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
}

function describeCode(code: number): string {
  if (code === 0) return "Clear Sky";
  if (code <= 2) return "Partly Cloudy";
  if (code === 3) return "Overcast";
  if (code <= 48) return "Foggy";
  if (code <= 55) return "Drizzle";
  if (code <= 65) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Rain Showers";
  if (code <= 99) return "Thunderstorm";
  return "Unknown";
}

function hpaToInHg(hpa: number): number {
  return Math.round(hpa * 0.02953 * 100) / 100;
}

function mean(values: number[]): number | null {
  const usable = values.filter(value => Number.isFinite(value));
  if (usable.length === 0) return null;
  return usable.reduce((sum, value) => sum + value, 0) / usable.length;
}

function soilByDate(hourly: HourlyJson | undefined): Map<string, { surface: number | null; deep: number | null }> {
  const map = new Map<string, { surface: number[]; deep: number[] }>();
  const times = hourly?.time ?? [];
  times.forEach((time, index) => {
    const date = time.slice(0, 10);
    const bucket = map.get(date) ?? { surface: [], deep: [] };
    const surface = finite(hourly?.soil_temperature_0cm?.[index]);
    const deep = finite(hourly?.soil_temperature_6cm?.[index]);
    if (surface != null) bucket.surface.push(surface);
    if (deep != null) bucket.deep.push(deep);
    map.set(date, bucket);
  });
  const averaged = new Map<string, { surface: number | null; deep: number | null }>();
  for (const [date, bucket] of map) {
    averaged.set(date, { surface: mean(bucket.surface), deep: mean(bucket.deep) });
  }
  return averaged;
}

function closestIndex(times: string[], stamp: string): number {
  if (times.length === 0) return -1;
  let best = 0;
  for (let i = 0; i < times.length; i++) {
    if (times[i] <= stamp) best = i;
    else break;
  }
  return best;
}

export function assembleForecast(input: {
  forecast: OpenMeteoForecast;
  soilHourly?: HourlyJson | null;
  /** Daily mean air temperatures (°F) from January 1 through yesterday. */
  archiveMeanTempsF?: number[] | null;
  now?: Date;
}): ParsedForecast {
  const now = input.now ?? new Date();
  const offset = input.forecast.utc_offset_seconds ?? 0;
  const stamp = courseLocalStamp(now, offset);
  const todayIso = stamp.slice(0, 10);
  const daily = input.forecast.daily;
  const times = daily?.time ?? [];
  let todayIndex = times.indexOf(todayIso);
  if (todayIndex < 0) todayIndex = 0;

  const soil = soilByDate(input.soilHourly ?? undefined);
  const toDay = (index: number): ForecastDay => {
    const date = times[index];
    const soils = soil.get(date);
    const et0mm = finite(daily?.et0_fao_evapotranspiration?.[index]);
    return {
      day: dayLabel(date, todayIso),
      date,
      hi: Math.round(finite(daily?.temperature_2m_max?.[index]) ?? 0),
      lo: Math.round(finite(daily?.temperature_2m_min?.[index]) ?? 0),
      rain: finite(daily?.precipitation_probability_max?.[index]) ?? 0,
      humidityMean: finite(daily?.relative_humidity_2m_mean?.[index]),
      windMaxMph: finite(daily?.wind_speed_10m_max?.[index]),
      et0Inches: et0mm == null ? null : millimetersToInches(et0mm),
      soil0cmF: soils?.surface ?? null,
      soil6cmF: soils?.deep ?? null,
    };
  };

  const history = times.slice(Math.max(0, todayIndex - 4), todayIndex + 1).map((_, offsetIndex) => toDay(Math.max(0, todayIndex - 4) + offsetIndex));
  const upcoming = times.slice(todayIndex).map((_, offsetIndex) => toDay(todayIndex + offsetIndex));

  const hourlyTimes = input.forecast.hourly?.time ?? [];
  const start = Math.max(0, closestIndex(hourlyTimes, stamp));
  const hourly: ParsedHourly[] = hourlyTimes.slice(start, start + 16).map((time, index) => {
    const source = start + index;
    return {
      time: formatCourseHour(time),
      temp: Math.round(finite(input.forecast.hourly?.temperature_2m?.[source]) ?? 0),
      precip: finite(input.forecast.hourly?.precipitation_probability?.[source]) ?? 0,
      humidity: finite(input.forecast.hourly?.relative_humidity_2m?.[source]) ?? 0,
    };
  });

  const precipValues = hourlyTimes.slice(start, start + 24)
    .map((_, index) => finite(input.forecast.hourly?.precipitation_probability?.[start + index]))
    .filter((value): value is number => value != null);
  const precipNext24 = precipValues.length > 0 ? Math.max(...precipValues) : finite(upcoming[0]?.rain);

  const soilTimes = input.soilHourly?.time ?? [];
  const soilIndex = closestIndex(soilTimes, stamp);
  const soilTemp = soilIndex >= 0 ? finite(input.soilHourly?.soil_temperature_0cm?.[soilIndex]) : null;
  const soilTemp6 = soilIndex >= 0 ? finite(input.soilHourly?.soil_temperature_6cm?.[soilIndex]) : null;

  const currentRaw = input.forecast.current;
  const current: ParsedCurrent | null = currentRaw ? {
    temp: Math.round(finite(currentRaw.temperature_2m) ?? 0),
    feelsLike: Math.round(finite(currentRaw.apparent_temperature) ?? 0),
    humidity: finite(currentRaw.relative_humidity_2m) ?? 0,
    dewPoint: Math.round(finite(currentRaw.dew_point_2m) ?? 0),
    windSpeed: Math.round(finite(currentRaw.wind_speed_10m) ?? 0),
    windDir: DIRS[Math.round((finite(currentRaw.wind_direction_10m) ?? 0) / 45) % 8],
    cloudCover: finite(currentRaw.cloud_cover) ?? 0,
    pressureInHg: hpaToInHg(finite(currentRaw.pressure_msl) ?? 0),
    weatherCode: finite(currentRaw.weather_code) ?? 0,
    description: describeCode(finite(currentRaw.weather_code) ?? 0),
    isDay: currentRaw.is_day === 1,
    soilTemp: soilTemp == null ? null : Math.round(soilTemp),
    soilTemp6cm: soilTemp6 == null ? null : Math.round(soilTemp6),
  } : null;

  const archive = input.archiveMeanTempsF?.filter(temp => Number.isFinite(temp)) ?? [];
  const todayMean = upcoming[0] ? (upcoming[0].hi + upcoming[0].lo) / 2 : null;
  const gddMeans = todayMean == null ? archive : [...archive, todayMean];

  return {
    current,
    hourly,
    daily: upcoming,
    history,
    gdd50: gddMeans.length > 0 ? growingDegreeDaysBase50(gddMeans) : null,
    precipNext24,
    delayHours: buildDelayHours(input.forecast.hourly, input.soilHourly),
    sunrises: (daily?.time ?? []).map((date, index) => ({
      date,
      sunrise: daily?.sunrise?.[index] ?? null,
    })),
    utcOffsetSeconds: input.forecast.utc_offset_seconds ?? null,
    timezone: input.forecast.timezone ?? null,
  };
}

export function buildDelayHours(hourly: HourlyJson | undefined, soilHourly: HourlyJson | null | undefined): DelayHour[] {
  const times = hourly?.time ?? [];
  const soilTimes = soilHourly?.time ?? [];
  return times.map((time, index) => {
    const soilIndex = soilTimes.indexOf(time);
    const precipMm = finite(hourly?.precipitation?.[index]);
    return {
      time: time.slice(0, 16),
      tempF: finite(hourly?.temperature_2m?.[index]),
      dewPointF: finite(hourly?.dew_point_2m?.[index]),
      humidity: finite(hourly?.relative_humidity_2m?.[index]),
      cloudCover: finite(hourly?.cloud_cover?.[index]),
      windMph: finite(hourly?.wind_speed_10m?.[index]),
      soilTempF: soilIndex >= 0 ? finite(soilHourly?.soil_temperature_0cm?.[soilIndex]) : null,
      precipInches: precipMm == null ? null : millimetersToInches(precipMm),
      precipProbability: finite(hourly?.precipitation_probability?.[index]),
      weatherCode: finite(hourly?.weather_code?.[index]),
      capeJkg: finite(hourly?.cape?.[index]),
    };
  });
}

export function archiveMeanTemps(daily: DailyJson | null | undefined): number[] {
  const times = daily?.time ?? [];
  return times.map((_, index) => {
    const hi = finite(daily?.temperature_2m_max?.[index]);
    const lo = finite(daily?.temperature_2m_min?.[index]);
    if (hi == null || lo == null) return Number.NaN;
    return (hi + lo) / 2;
  }).filter(temp => Number.isFinite(temp));
}
