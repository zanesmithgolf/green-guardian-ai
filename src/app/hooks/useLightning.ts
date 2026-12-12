import { useState, useEffect } from "react";

export type AlertSeverity = "Extreme" | "Severe" | "Moderate" | "Minor" | "Unknown";

export interface NWSAlert {
  id: string;
  event: string;
  headline: string;
  description: string;
  severity: AlertSeverity;
  urgency: string;
  certainty: string;
  effective: string;
  expires: string;
  senderName: string;
}

export interface LightningState {
  alerts: NWSAlert[];        // Active NWS thunderstorm/lightning alerts
  hasActiveWarning: boolean; // Severe Thunderstorm Warning or Tornado Warning
  hasActiveWatch: boolean;   // Watch-level alerts
  loading: boolean;
  error: string | null;
  lastUpdated: Date | null;
}

const LIGHTNING_KEYWORDS = [
  "thunderstorm", "lightning", "tornado", "severe storm",
];

// The Legends at Chateau Elan, Braselton GA
const DEFAULT_LAT = 34.12;
const DEFAULT_LON = -83.82;

const WARNING_EVENTS = [
  "Severe Thunderstorm Warning",
  "Tornado Warning",
  "Flash Flood Warning",
];

const WATCH_EVENTS = [
  "Severe Thunderstorm Watch",
  "Tornado Watch",
  "Flash Flood Watch",
];

export function useLightning(lat = DEFAULT_LAT, lon = DEFAULT_LON): LightningState {
  const [state, setState] = useState<LightningState>({
    alerts: [],
    hasActiveWarning: false,
    hasActiveWatch: false,
    loading: true,
    error: null,
    lastUpdated: null,
  });

  const fetchAlerts = () => {
    setState(s => ({ ...s, loading: true, error: null }));

    const params = new URLSearchParams({ lat: String(lat), lon: String(lon) });
    // Same-origin proxy: api.weather.gov does not allow browser CORS, and it requires a User-Agent.
    fetch(`/api/nws-alerts?${params}`, { cache: "no-store" })
      .then(r => {
        if (!r.ok) throw new Error(`NWS API error: ${r.status}`);
        return r.json();
      })
      .then(data => {
        const features: any[] = data.features ?? [];

        const alerts: NWSAlert[] = features
          .filter(f => {
            const event: string = (f.properties?.event ?? "").toLowerCase();
            return LIGHTNING_KEYWORDS.some(kw => event.includes(kw));
          })
          .map(f => ({
            id: f.properties.id ?? f.id ?? Math.random().toString(),
            event: f.properties.event ?? "Unknown",
            headline: f.properties.headline ?? "",
            description: (f.properties.description ?? "").slice(0, 500),
            severity: (f.properties.severity ?? "Unknown") as AlertSeverity,
            urgency: f.properties.urgency ?? "Unknown",
            certainty: f.properties.certainty ?? "Unknown",
            effective: f.properties.effective ?? "",
            expires: f.properties.expires ?? "",
            senderName: f.properties.senderName ?? "National Weather Service",
          }));

        setState({
          alerts,
          hasActiveWarning: alerts.some(a => WARNING_EVENTS.includes(a.event)),
          hasActiveWatch: alerts.some(a => WATCH_EVENTS.includes(a.event)),
          loading: false,
          error: null,
          lastUpdated: new Date(),
        });
      })
      .catch(err => {
        setState(s => ({
          ...s,
          loading: false,
          error: "Could not reach NWS. Check connection.",
          lastUpdated: new Date(),
        }));
      });
  };

  useEffect(() => {
    fetchAlerts();
    // NWS recommends polling no faster than every 2 minutes
    const interval = setInterval(fetchAlerts, 120_000);
    return () => clearInterval(interval);
  }, [lat, lon]);

  return state;
}

// Format an ISO date string into a short readable form
export function fmtExpires(iso: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString("en-US", {
      hour: "numeric", minute: "2-digit", timeZoneName: "short",
    });
  } catch {
    return iso;
  }
}
