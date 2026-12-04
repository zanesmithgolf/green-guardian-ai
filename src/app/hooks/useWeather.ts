import { useState, useEffect } from "react";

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
  soilTemp: number | null;
}

export interface HourlyWeather {
  time: string;   // "5am", "6am", etc.
  temp: number;
  precip: number; // precipitation_probability 0-100
  humidity: number;
}

export interface DailyWeather {
  day: string;    // "Mon", "Tue", etc.
  hi: number;
  lo: number;
  rain: number;   // precipitation_probability_max 0-100
  weatherCode: number;
}

export interface WeatherData {
  current: CurrentWeather | null;
  hourly: HourlyWeather[];
  daily: DailyWeather[];
  loading: boolean;
  error: string | null;
}

// WMO weather code → human description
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

// Degrees → compass cardinal
function windDirLabel(deg: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(deg / 45) % 8];
}

// hPa → inHg
function hpaToInHg(hpa: number): number {
  return Math.round((hpa * 0.02953) * 100) / 100;
}

function formatHour(isoTime: string): string {
  const h = new Date(isoTime).getHours();
  if (h === 0) return "12am";
  if (h < 12) return `${h}am`;
  if (h === 12) return "12pm";
  return `${h - 12}pm`;
}

function dayLabel(isoDate: string): string {
  return new Date(isoDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" });
}

const BASE = "https://api.open-meteo.com/v1/forecast";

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
      hourly: "temperature_2m,precipitation_probability,relative_humidity_2m",
      daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
      temperature_unit: "fahrenheit",
      wind_speed_unit: "mph",
      timezone: "auto",
      forecast_days: "7",
    });

    const soilParams = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      hourly: "soil_temperature_0cm",
      temperature_unit: "fahrenheit",
      timezone: "auto",
      forecast_days: "1",
    });

    // cache: "no-store" prevents the browser from serving stale cached responses
    const fetchOpts: RequestInit = { cache: "no-store" };

    Promise.all([
      fetch(`${BASE}?${params}`, fetchOpts).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }),
      fetch(`${BASE}?${soilParams}`, fetchOpts).then(r => r.json()).catch(() => null),
    ])
      .then(([wx, soil]) => {
        const c = wx.current;
        const soilTemp: number | null = soil?.hourly?.soil_temperature_0cm?.[0] ?? null;

        const current: CurrentWeather = {
          temp: Math.round(c.temperature_2m),
          feelsLike: Math.round(c.apparent_temperature),
          humidity: c.relative_humidity_2m,
          dewPoint: Math.round(c.dew_point_2m),
          windSpeed: Math.round(c.wind_speed_10m),
          windDir: windDirLabel(c.wind_direction_10m),
          cloudCover: c.cloud_cover,
          pressureInHg: hpaToInHg(c.pressure_msl),
          weatherCode: c.weather_code,
          description: describeCode(c.weather_code),
          isDay: c.is_day === 1,
          soilTemp: soilTemp !== null ? Math.round(soilTemp) : null,
        };

        const nowHour = new Date().getHours();
        const times: string[] = wx.hourly.time;
        const startIdx = times.findIndex(t => new Date(t).getHours() === nowHour);
        const slice = (arr: number[]) => arr.slice(Math.max(startIdx, 0), Math.max(startIdx, 0) + 16);

        const hourly: HourlyWeather[] = slice(times).map((t, i) => ({
          time: formatHour(t),
          temp: Math.round(slice(wx.hourly.temperature_2m)[i]),
          precip: slice(wx.hourly.precipitation_probability)[i] ?? 0,
          humidity: slice(wx.hourly.relative_humidity_2m)[i] ?? 0,
        }));

        const daily: DailyWeather[] = (wx.daily.time as string[]).map((t, i) => ({
          day: i === 0 ? "Today" : dayLabel(t),
          hi: Math.round(wx.daily.temperature_2m_max[i]),
          lo: Math.round(wx.daily.temperature_2m_min[i]),
          rain: wx.daily.precipitation_probability_max[i] ?? 0,
          weatherCode: wx.daily.weather_code[i],
        }));

        const now = new Date();
        setData({ current, hourly, daily, loading: false, error: null });
        setLastUpdated(now);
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
