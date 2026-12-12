import { useState, useEffect } from "react";
import { archiveMeanTemps, assembleForecast } from "../lib/weather-parse";
import type { CourseSunrise, DelayHour } from "../lib/delays";

export interface CurrentWeather {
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
  /** Surface soil temperature, °F. Null when the soil request fails. */
  soilTemp: number | null;
  /** About 6 cm (a few inches) soil temperature, °F. */
  soilTemp6cm?: number | null;
}

export interface HourlyWeather {
  time: string;   // "5am", "6am", etc.
  temp: number;
  precip: number; // precipitation_probability 0-100
  humidity: number;
}

export interface DailyWeather {
  day: string;    // "Mon", "Tue", etc.
  date?: string;
  hi: number;
  lo: number;
  rain: number;   // precipitation_probability_max 0-100
  weatherCode?: number;
  humidityMean?: number | null;
  windMaxMph?: number | null;
  /** Reference ET0 in inches (converted from Open-Meteo millimeters). */
  et0Inches?: number | null;
  soil0cmF?: number | null;
  soil6cmF?: number | null;
}

export interface WeatherData {
  current: CurrentWeather | null;
  hourly: HourlyWeather[];
  /** Today first. */
  daily: DailyWeather[];
  /** Up to five days ending today, for the Smith-Kerns model. */
  history?: DailyWeather[];
  /** Base-50°F growing degree days from January 1. Null if the archive fails. */
  gdd50?: number | null;
  /** Highest precipitation probability over the next 24 hours. */
  precipNext24?: number | null;
  /** Hourly series in course-local time, for frost and rain delays. */
  delayHours?: DelayHour[];
  sunrises?: CourseSunrise[];
  utcOffsetSeconds?: number | null;
  timezone?: string | null;
  loading: boolean;
  error: string | null;
}

const BASE = "https://api.open-meteo.com/v1/forecast";
const ARCHIVE = "https://archive-api.open-meteo.com/v1/archive";

// Default: The Legends Golf Club at Chateau Elan — Braselton, GA
const DEFAULT_LAT = 34.12;
const DEFAULT_LON = -83.82;

export interface WeatherDataWithRefresh extends WeatherData {
  lastUpdated: Date | null;
  refresh: () => void;
}

// Refresh interval: 10 minutes
const REFRESH_MS = 10 * 60 * 1000;

export function useWeather(lat = DEFAULT_LAT, lon = DEFAULT_LON): WeatherDataWithRefresh {
  const [data, setData] = useState<WeatherData>({ current: null, hourly: [], daily: [], loading: true, error: null });
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [tick, setTick] = useState(0); // increment to force a re-fetch

  const refresh = () => {
    setData(d => ({ ...d, loading: true, error: null }));
    setTick(t => t + 1);
  };

  useEffect(() => {
    // Reset to loading state on location or forced refresh
    setData(d => ({ ...d, loading: true, error: null }));

    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      current: [
        "temperature_2m", "relative_humidity_2m", "apparent_temperature",
        "weather_code", "wind_speed_10m", "wind_direction_10m",
        "dew_point_2m", "cloud_cover", "pressure_msl", "is_day",
      ].join(","),
      hourly: [
        "temperature_2m", "dew_point_2m", "relative_humidity_2m", "cloud_cover",
        "wind_speed_10m", "precipitation", "precipitation_probability", "weather_code", "cape",
      ].join(","),
      daily: [
        "temperature_2m_max", "temperature_2m_min", "precipitation_probability_max",
        "weather_code", "relative_humidity_2m_mean", "wind_speed_10m_max",
        "et0_fao_evapotranspiration", "sunrise", "sunset",
      ].join(","),
      temperature_unit: "fahrenheit",
      wind_speed_unit: "mph",
      timezone: "auto",
      forecast_days: "7",
      past_days: "5",
    });

    const soilParams = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      hourly: "soil_temperature_0cm,soil_temperature_6cm",
      temperature_unit: "fahrenheit",
      timezone: "auto",
      forecast_days: "7",
      past_days: "5",
    });

    const today = new Date();
    const year = today.getFullYear();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const archiveParams = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      start_date: `${year}-01-01`,
      end_date: yesterday.toISOString().slice(0, 10),
      daily: "temperature_2m_max,temperature_2m_min",
      temperature_unit: "fahrenheit",
      timezone: "auto",
    });

    // cache: "no-store" prevents the browser from serving stale cached responses
    const fetchOpts: RequestInit = { cache: "no-store" };

    Promise.all([
      fetch(`${BASE}?${params}`, fetchOpts).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }),
      fetch(`${BASE}?${soilParams}`, fetchOpts).then(r => r.json()).catch(() => null),
      fetch(`${ARCHIVE}?${archiveParams}`, fetchOpts).then(r => r.ok ? r.json() : null).catch(() => null),
    ])
      .then(([wx, soil, archive]) => {
        const parsed = assembleForecast({
          forecast: wx,
          soilHourly: soil?.hourly ?? null,
          archiveMeanTempsF: archiveMeanTemps(archive?.daily),
          now: new Date(),
        });
        const daily: DailyWeather[] = parsed.daily.map((day, i) => ({
          ...day,
          weatherCode: wx.daily?.weather_code?.[wx.daily.time.indexOf(day.date)] ?? 0,
          day: i === 0 ? "Today" : day.day,
        }));
        setData({
          current: parsed.current,
          hourly: parsed.hourly,
          daily,
          history: parsed.history,
          gdd50: parsed.gdd50,
          precipNext24: parsed.precipNext24,
          delayHours: parsed.delayHours,
          sunrises: parsed.sunrises,
          utcOffsetSeconds: parsed.utcOffsetSeconds,
          timezone: parsed.timezone,
          loading: false,
          error: null,
        });
        setLastUpdated(new Date());
      })
      .catch(() => {
        setData(d => ({ ...d, loading: false, error: "Could not load weather. Check your connection." }));
      });

    // Auto-refresh every 10 minutes
    const interval = setInterval(() => setTick(t => t + 1), REFRESH_MS);
    return () => clearInterval(interval);
  }, [lat, lon, tick]);

  return { ...data, lastUpdated, refresh };
}
