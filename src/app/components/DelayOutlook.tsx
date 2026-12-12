import React from "react";
import { CloudRain, Snowflake, Zap } from "lucide-react";
import { useApp } from "../App";
import { useLightning } from "../hooks/useLightning";
import { courseLocalStamp } from "../lib/weather-parse";
import {
  formatWindow,
  predictDelays,
  type FrostLikelihood,
  type FrostMorning,
  type PlayStatus,
  type RainDelayForecast,
} from "../lib/delays";

const FROST_STYLE: Record<FrostLikelihood, { label: string; color: string }> = {
  likely: { label: "Likely", color: "#1d4ed8" },
  possible: { label: "Possible", color: "#b45309" },
  none: { label: "None", color: "#166534" },
  unknown: { label: "Unknown", color: "#64748b" },
};

const RAIN_STYLE: Record<PlayStatus, { color: string }> = {
  play: { color: "#166534" },
  "cart-path": { color: "#b45309" },
  closure: { color: "#1d4ed8" },
  lightning: { color: "#b91c1c" },
  unknown: { color: "#64748b" },
};

function useDelayOutlook(now = new Date()) {
  const { weather, courseLocation } = useApp();
  const lightning = useLightning(courseLocation?.lat, courseLocation?.lon);
  const offset = weather.utcOffsetSeconds;
  const nowLocal = offset == null ? "" : courseLocalStamp(now, offset).slice(0, 16);
  const outlook = predictDelays({
    hours: weather.delayHours ?? [],
    sunrises: weather.sunrises ?? [],
    nowLocal,
    timezoneLabel: weather.timezone,
    externalLightning: lightning.hasActiveWarning || lightning.hasActiveWatch,
  });
  return { weather, outlook, lightningLoading: lightning.loading };
}

function FrostCard({ morning }: { morning: FrostMorning }) {
  const style = FROST_STYLE[morning.likelihood];
  return (
    <div className="rounded-xl border border-border p-3" style={{ background: "var(--muted)" }}>
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-semibold">{morning.label}</div>
        <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: style.color }}>{style.label}</span>
      </div>
      {morning.likelihood !== "none" && morning.likelihood !== "unknown" && (
        <div className="mt-2 text-xs text-muted-foreground">
          <div>Frost window {formatWindow(morning.windowStart, morning.windowEnd)}</div>
          <div>Clears {morning.clearStart ? formatWindow(morning.clearStart, morning.clearEnd) : "after the leaf thaws — sunrise was not available"}</div>
        </div>
      )}
      <p className="mt-2 text-xs leading-relaxed">{morning.reason}</p>
      <p className="mt-2 text-[10px] text-muted-foreground">Based on {morning.basedOn.join(" · ")}</p>
    </div>
  );
}

function RainCard({ rain }: { rain: RainDelayForecast }) {
  const style = RAIN_STYLE[rain.status];
  return (
    <div>
      <div className="text-sm font-semibold" style={{ color: style.color }}>{rain.headline}</div>
      <p className="mt-2 text-xs leading-relaxed">{rain.reason}</p>
      {rain.periods.length > 0 && (
        <ul className="mt-2 space-y-1">
          {rain.periods.slice(0, 3).map(period => (
            <li key={`${period.status}-${period.start}`} className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{period.status === "lightning" ? "Lightning" : period.status === "closure" ? "Closure" : "Cart path only"}</span>
              {" "}{formatWindow(period.start, period.end)}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs">{rain.maintenance.detail}</p>
      <p className="mt-2 text-[10px] text-muted-foreground">Based on {rain.basedOn.join(" · ")}</p>
    </div>
  );
}

/** Frost mornings and rain-delay status for the dashboard, weather page, and weekly plan. */
export function DelayOutlook() {
  const { weather, outlook, lightningLoading } = useDelayOutlook();
  if (weather.loading && !weather.current) {
    return <p className="text-sm text-muted-foreground">Loading the frost and rain forecast…</p>;
  }
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <section className="bg-card rounded-xl border border-border p-4">
        <div className="flex items-center gap-2 mb-1">
          <Snowflake size={16} style={{ color: "#2563eb" }} />
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Frost delay</h2>
        </div>
        <p className="text-[10px] text-muted-foreground mb-3">{outlook.timezoneNote}</p>
        <div className="space-y-2">
          {outlook.frost.map(morning => <FrostCard key={morning.date || morning.label} morning={morning} />)}
        </div>
      </section>
      <section className="bg-card rounded-xl border border-border p-4">
        <div className="flex items-center gap-2 mb-1">
          <CloudRain size={16} style={{ color: "#1d4ed8" }} />
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Rain delay</h2>
          {(outlook.rain.status === "lightning") && <Zap size={14} style={{ color: "#b91c1c" }} />}
        </div>
        <p className="text-[10px] text-muted-foreground mb-3">
          {outlook.timezoneNote} {lightningLoading ? "Checking thunderstorm alerts." : "Thunder alerts are included when the weather service reports one."}
        </p>
        <RainCard rain={outlook.rain} />
      </section>
    </div>
  );
}
