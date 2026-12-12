import React, { useState } from "react";
import {
  CloudSun, CloudRain, Cloud, Sun, Snowflake, Wind, Droplets, Thermometer,
  Zap, Eye, Gauge, Loader2, AlertCircle, AlertTriangle, ShieldCheck,
  ExternalLink, RefreshCw
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Line, ComposedChart
} from "recharts";
import { useApp } from "../App";
import { useLightning, fmtExpires } from "../hooks/useLightning";
import { assessFrost } from "../lib/agronomy";

// WMO code → icon type
function codeToIcon(code: number): "sun" | "partly" | "cloud" | "rain" | "storm" | "snow" {
  if (code === 0) return "sun";
  if (code <= 2) return "partly";
  if (code <= 48) return "cloud";
  if (code <= 82) return "rain";
  if (code <= 77) return "snow";
  if (code <= 99) return "storm";
  return "cloud";
}

function WeatherIcon({ code, size = 20 }: { code: number; size?: number }) {
  const type = codeToIcon(code);
  if (type === "rain" || type === "storm") return <CloudRain size={size} style={{ color: "#2980b9" }} />;
  if (type === "sun") return <Sun size={size} style={{ color: "#f59e0b" }} />;
  if (type === "snow") return <Snowflake size={size} style={{ color: "#60a5fa" }} />;
  if (type === "partly") return <CloudSun size={size} className="opacity-80" />;
  return <Cloud size={size} className="text-muted-foreground" />;
}

function LightningTracker({ lat, lon }: { lat?: number; lon?: number }) {
  const data = useLightning(lat, lon);
  const { alerts, hasActiveWarning, hasActiveWatch, loading, error, lastUpdated } = data;

  const hasAnyAlert = alerts.length > 0;
  const statusColor = hasActiveWarning ? "#dc2626" : hasActiveWatch ? "#f59e0b" : "#228B22";
  const statusLabel = hasActiveWarning ? "WARNING" : hasActiveWatch ? "WATCH" : "ALL CLEAR";
  const statusBg   = hasActiveWarning ? "#dc262615" : hasActiveWatch ? "#f59e0b15" : "#228B2215";

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      {/* Header */}
      <div className="flex items-center gap-2 mb-4">
        <Zap size={16} style={{ color: statusColor }} />
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Lightning &amp; Storm Alerts
        </span>
        {loading
          ? <RefreshCw size={12} className="ml-auto animate-spin text-muted-foreground" />
          : <span className="ml-auto text-xs font-bold px-2 py-0.5 rounded-full"
              style={{ background: statusBg, color: statusColor }}>
              ● {statusLabel}
            </span>}
      </div>

      {/* Status ring visual */}
      <div className="relative w-44 h-44 mx-auto mb-4">
        {/* Distance rings */}
        {[88, 66, 44, 22].map((r, i) => (
          <div key={r} className="absolute rounded-full border transition-colors duration-500"
            style={{
              width: r * 2, height: r * 2,
              top: 88 - r, left: 88 - r,
              borderColor: i === 0
                ? (hasActiveWarning ? "#dc262650" : hasActiveWatch ? "#f59e0b40" : "#228B2230")
                : i === 1
                ? (hasActiveWarning ? "#dc262635" : hasActiveWatch ? "#f59e0b30" : "#228B2220")
                : "#94a3b820",
              borderWidth: i < 2 ? 1.5 : 1,
            }} />
        ))}
        {/* Labels */}
        <span className="absolute text-[9px] text-muted-foreground" style={{ top: 2, left: 90 }}>10 mi</span>
        <span className="absolute text-[9px] text-muted-foreground" style={{ top: 24, left: 90 }}>5 mi</span>
        <span className="absolute text-[9px] text-muted-foreground" style={{ top: 46, left: 90 }}>2 mi</span>

        {/* Course marker */}
        <div className="absolute w-4 h-4 rounded-full border-2 border-white flex items-center justify-center"
          style={{ top: 80, left: 80, background: "#228B22", boxShadow: "0 0 0 3px #228B2230" }} />
        <span className="absolute text-[8px] font-bold" style={{ top: 98, left: 72, color: "#228B22" }}>Course</span>

        {/* Storm cell indicator — only when alert active */}
        {hasActiveWarning && (
          <div className="absolute animate-pulse" style={{ top: 34, left: 114 }}>
            <div className="w-6 h-6 rounded-full flex items-center justify-center"
              style={{ background: "#dc262625", border: "1px solid #dc262660" }}>
              <Zap size={12} style={{ color: "#dc2626" }} />
            </div>
          </div>
        )}
        {hasActiveWatch && !hasActiveWarning && (
          <div className="absolute" style={{ top: 38, left: 110 }}>
            <div className="w-6 h-6 rounded-full flex items-center justify-center"
              style={{ background: "#f59e0b20", border: "1px solid #f59e0b50" }}>
              <AlertTriangle size={11} style={{ color: "#f59e0b" }} />
            </div>
          </div>
        )}
      </div>

      {/* Alert content */}
      {loading && (
        <div className="text-center py-3">
          <p className="text-xs text-muted-foreground">Loading NWS alerts…</p>
        </div>
      )}

      {error && !loading && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg text-xs" style={{ background: "#fef2f2", color: "#dc2626" }}>
          <AlertCircle size={12} /> {error}
        </div>
      )}

      {!loading && !error && !hasAnyAlert && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg text-xs font-medium"
          style={{ background: "#f0fdf4", color: "#166534" }}>
          <ShieldCheck size={13} />
          No active NWS thunderstorm or lightning alerts for this area.
        </div>
      )}

      {!loading && alerts.map(alert => (
        <div key={alert.id} className="p-2.5 rounded-lg text-xs mb-2 last:mb-0"
          style={{
            background: alert.severity === "Extreme" || alert.severity === "Severe"
              ? "#fef2f215" : "#fffbeb15",
            border: `1px solid ${alert.severity === "Extreme" || alert.severity === "Severe"
              ? "#dc262630" : "#f59e0b30"}`,
          }}>
          <div className="flex items-start gap-1.5">
            {alert.severity === "Extreme" || alert.severity === "Severe"
              ? <Zap size={11} style={{ color: "#dc2626" }} className="mt-0.5 flex-shrink-0" />
              : <AlertTriangle size={11} style={{ color: "#f59e0b" }} className="mt-0.5 flex-shrink-0" />}
            <div className="flex-1 min-w-0">
              <div className="font-bold" style={{ color: alert.severity === "Extreme" || alert.severity === "Severe" ? "#dc2626" : "#b45309" }}>
                {alert.event}
              </div>
              <p className="text-muted-foreground mt-0.5 leading-relaxed">{alert.headline}</p>
              <div className="mt-1 flex items-center gap-2 text-muted-foreground">
                <span>{alert.senderName}</span>
                {alert.expires && <span>· Expires {fmtExpires(alert.expires)}</span>}
              </div>
            </div>
          </div>
        </div>
      ))}

      {/* Source + live radar link */}
      <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
        <p className="text-[10px] text-muted-foreground">
          Source: NOAA/NWS · {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : "Loading…"}
        </p>
        <a href="https://radar.weather.gov/station/KFFC/standard"
          target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-1 text-[10px] font-semibold hover:opacity-70 transition-opacity"
          style={{ color: "#228B22" }}>
          Live Radar <ExternalLink size={10} />
        </a>
      </div>
      <p className="text-[10px] text-muted-foreground mt-1">
        Precise strike distances (5/10 mi radius) require a paid lightning network API such as Earth Networks or AerisWeather.
      </p>
    </div>
  );
}

function FrostDelayCard({ airTemp, soilTempOverride, windMph, cloudCover }: { airTemp: number | null; soilTempOverride: number | null; windMph: number | null; cloudCover: number | null }) {
  const [override, setOverride] = useState<number | null>(null);
  const groundTemp = override ?? soilTempOverride;
  const frost = assessFrost({
    airTempF: airTemp,
    surfaceTempF: groundTemp,
    windMph,
    cloudCover,
  });
  const isFrostRisk = frost.delay;

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center gap-2 mb-3">
        <Snowflake size={16} style={{ color: "#60a5fa" }} />
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Frost Delay Predictor</span>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="text-center p-3 rounded-lg" style={{ background: "var(--muted)" }}>
          <Thermometer size={16} className="mx-auto mb-1 text-muted-foreground" />
          <div className="text-xs text-muted-foreground">Air Temp</div>
          <div className="text-xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>{airTemp == null ? "—" : `${airTemp}°F`}</div>
          <div className="text-xs text-muted-foreground">Live</div>
        </div>
        <div className="text-center p-3 rounded-lg" style={{ background: "var(--muted)" }}>
          <Thermometer size={16} className="mx-auto mb-1" style={{ color: "#60a5fa" }} />
          <div className="text-xs text-muted-foreground">Ground Temp</div>
          <div className="text-xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: "#60a5fa" }}>{groundTemp == null ? "—" : `${groundTemp}°F`}</div>
          <div className="text-xs text-muted-foreground">{override != null ? "Override" : soilTempOverride != null ? "Live" : "Not reported"}</div>
        </div>
      </div>
      <div className="mb-3">
        <label className="text-xs text-muted-foreground">Optional surface override — move the slider to enter a reading:</label>
        <input type="range" min={28} max={50} value={groundTemp ?? 32} onChange={e => setOverride(+e.target.value)}
          className="w-full mt-1 accent-primary" />
      </div>
      <div className={`p-3 rounded-lg text-sm font-semibold text-center ${isFrostRisk ? "text-blue-700" : "text-green-700"}`}
        style={{ background: isFrostRisk ? "#60a5fa15" : "#16a34a15" }}>
        {isFrostRisk
          ? frost.reason
          : "No frost delay from the current air, surface, wind, and cloud readings. Traffic can go out once you confirm the canopy is dry."}
      </div>
    </div>
  );
}

function RainDelayCard({ rainChance }: { rainChance: number }) {
  const isDelay = rainChance >= 60;
  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center gap-2 mb-3">
        <CloudRain size={16} style={{ color: "#2980b9" }} />
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Rain Delay Risk</span>
      </div>
      <div className="text-center py-6">
        <div className="text-5xl font-bold tabular-nums mb-1" style={{ fontFamily: "'DM Mono', monospace", color: rainChance >= 60 ? "#2980b9" : rainChance >= 30 ? "#f59e0b" : "#16a34a" }}>
          {rainChance}%
        </div>
        <div className="text-sm text-muted-foreground">Precipitation probability today</div>
      </div>
      <div className="h-2 rounded-full overflow-hidden mb-3" style={{ background: "var(--muted)" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${rainChance}%`, background: rainChance >= 60 ? "#2980b9" : rainChance >= 30 ? "#f59e0b" : "#16a34a" }} />
      </div>
      <div className={`p-3 rounded-lg text-sm font-semibold text-center ${isDelay ? "text-blue-700" : "text-green-700"}`}
        style={{ background: isDelay ? "#2980b915" : "#16a34a15" }}>
        {isDelay ? "🌧 Rain delay likely — monitor conditions" : "✓ Low rain risk — normal operations expected"}
      </div>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg p-2 text-xs shadow-lg">
      <div className="font-semibold mb-1">{label}</div>
      {payload.map((p: any, i: number) => (
        <div key={i} style={{ color: p.color || p.fill }}>
          {p.name === "temp" ? `Temp: ${p.value}°F` : `Rain: ${p.value}%`}
        </div>
      ))}
    </div>
  );
};

export function WeatherPage() {
  const { weather, courseLocation, accountCourse } = useApp();
  const [forecastTab, setForecastTab] = useState<"hourly" | "weekly">("hourly");
  const { current, hourly, daily, loading, error } = weather;

  // All hooks must be called before any conditional return
  const lightning = useLightning(courseLocation?.lat, courseLocation?.lon);

  const todayRain = daily[0]?.rain ?? 0;
  const isFrost = !!current && (current.temp <= 40 || (current.soilTemp !== null && current.soilTemp <= 36));

  if (loading) return (
    <div className="flex items-center justify-center h-96">
      <div className="text-center">
        <Loader2 size={32} className="animate-spin mx-auto mb-3 text-primary" />
        <p className="text-muted-foreground">Fetching live weather…</p>
      </div>
    </div>
  );

  if (error || !current) return (
    <div className="flex items-center justify-center h-96">
      <div className="text-center">
        <AlertCircle size={32} className="mx-auto mb-3 text-destructive" />
        <p className="font-semibold">Weather unavailable</p>
        <p className="text-muted-foreground text-sm">{error}</p>
      </div>
    </div>
  );

  const updatedStr = weather.lastUpdated
    ? weather.lastUpdated.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : null;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 pb-24 lg:pb-6">
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Weather Intelligence</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {accountCourse ?? "Your Course"}{courseLocation ? ` · ${courseLocation.label}` : ""} · Open-Meteo
            {updatedStr && <span className="ml-2 opacity-60">· Updated {updatedStr}</span>}
          </p>
        </div>
        <button
          onClick={() => weather.refresh()}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border bg-card hover:bg-muted transition-colors disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {/* Current conditions hero */}
      <div className="bg-card rounded-xl border border-border p-6 mb-4">
        <div className="flex items-start gap-6 flex-wrap">
          <div className="flex-1 min-w-48">
            <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">Now — {courseLocation?.label ?? "Your Course"}</div>
            <div className="flex items-baseline gap-2">
              <span className="text-6xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>{current.temp}°</span>
              <span className="text-2xl text-muted-foreground">F</span>
            </div>
            <div className="text-muted-foreground mt-1">{current.description} — Feels like {current.feelsLike}°F</div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { icon: Wind, label: "Wind", val: `${current.windSpeed} mph ${current.windDir}` },
              { icon: Droplets, label: "Humidity", val: `${current.humidity}%` },
              { icon: Eye, label: "Dew Point", val: `${current.dewPoint}°F` },
              { icon: Gauge, label: "Pressure", val: `${current.pressureInHg}"` },
              { icon: Cloud, label: "Cloud Cover", val: `${current.cloudCover}%` },
              { icon: Thermometer, label: "Soil Temp", val: current.soilTemp !== null ? `${current.soilTemp}°F` : "—" },
            ].map(({ icon: Icon, label, val }) => (
              <div key={label} className="flex items-start gap-2">
                <Icon size={14} className="mt-0.5 flex-shrink-0 text-muted-foreground" />
                <div>
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className="text-sm font-semibold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>{val}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Alert strip — real NWS + Open-Meteo data */}
      {(isFrost || todayRain >= 60 || lightning.hasActiveWarning || lightning.hasActiveWatch) && (
        <div className="flex flex-wrap gap-2 mb-4">
          {lightning.hasActiveWarning && lightning.alerts.slice(0, 1).map(a => (
            <div key={a.id} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm border font-medium"
              style={{ background: "#dc262612", borderColor: "#dc262630", color: "#dc2626" }}>
              <Zap size={14} /> <strong>{a.event}</strong> — {a.senderName}
            </div>
          ))}
          {lightning.hasActiveWatch && !lightning.hasActiveWarning && lightning.alerts.slice(0, 1).map(a => (
            <div key={a.id} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm border"
              style={{ background: "#f59e0b12", borderColor: "#f59e0b30", color: "#b45309" }}>
              <AlertTriangle size={14} /> <strong>{a.event}</strong> — {a.senderName}
            </div>
          ))}
          {isFrost && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm border" style={{ background: "#60a5fa12", borderColor: "#60a5fa30", color: "#2563eb" }}>
              <Snowflake size={14} /> <strong>Frost risk</strong> — Air {current.temp}°F{current.soilTemp !== null ? `, Soil ${current.soilTemp}°F` : ""}
            </div>
          )}
          {todayRain >= 60 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm border" style={{ background: "#2980b912", borderColor: "#2980b930", color: "#2980b9" }}>
              <CloudRain size={14} /> <strong>Rain likely</strong> — {todayRain}% chance today
            </div>
          )}
        </div>
      )}

      {/* Forecast tabs */}
      <div className="bg-card rounded-xl border border-border p-5 mb-4">
        <div className="flex gap-1 mb-4 p-1 rounded-lg" style={{ background: "var(--muted)" }}>
          {(["hourly", "weekly"] as const).map(tab => (
            <button key={tab} onClick={() => setForecastTab(tab)}
              className={`flex-1 py-1.5 rounded-md text-sm font-medium capitalize transition-all ${forecastTab === tab ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              {tab === "hourly" ? "Hourly (next 16h)" : "7-Day Forecast"}
            </button>
          ))}
        </div>

        {forecastTab === "hourly" && hourly.length > 0 && (
          <div>
            <div className="text-xs text-muted-foreground mb-3">Temperature & Rain Probability</div>
            <ResponsiveContainer width="100%" height={200}>
              <ComposedChart data={hourly}>
                <CartesianGrid key="grid" strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis key="xaxis" dataKey="time" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                <YAxis key="yaxis-temp" yAxisId="temp" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={30} />
                <YAxis key="yaxis-precip" yAxisId="precip" orientation="right" tick={{ fontSize: 10, fill: "#2980b9" }} axisLine={false} tickLine={false} domain={[0, 100]} width={30} />
                <Tooltip key="tooltip" content={<CustomTooltip />} />
                <Bar key="bar-precip" yAxisId="precip" dataKey="precip" name="precip" fill="#2980b9" fillOpacity={0.25} radius={[2, 2, 0, 0]} />
                <Line key="line-temp" yAxisId="temp" type="monotone" dataKey="temp" name="temp" stroke="#228B22" strokeWidth={2.5} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}

        {forecastTab === "weekly" && daily.length > 0 && (
          <div className="grid grid-cols-7 gap-1">
            {daily.map(({ day, hi, lo, rain, weatherCode }) => (
              <div key={day} className="flex flex-col items-center gap-1.5 p-2 rounded-xl" style={{ background: "var(--muted)" }}>
                <div className="text-xs font-semibold text-muted-foreground">{day}</div>
                <WeatherIcon code={weatherCode ?? 0} size={18} />
                <div className="text-sm font-bold tabular-nums">{hi}°</div>
                <div className="text-xs text-muted-foreground">{lo}°</div>
                <div className="text-xs font-medium" style={{ color: rain > 40 ? "#2980b9" : "var(--muted-foreground)" }}>{rain}%</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lightning + Frost + Rain */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <LightningTracker lat={courseLocation?.lat} lon={courseLocation?.lon} />
        <FrostDelayCard airTemp={current.temp} soilTempOverride={current.soilTemp} windMph={current.windSpeed} cloudCover={current.cloudCover} />
        <RainDelayCard rainChance={todayRain} />
      </div>
    </div>
  );
}
