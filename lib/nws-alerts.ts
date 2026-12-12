const USER_AGENT = "GreenGuardianAI/1.0 (https://green-guardian-ai.vercel.app)";

export function parsePoint(latValue: unknown, lonValue: unknown): { lat: number; lon: number } | null {
  const lat = Number(latValue);
  const lon = Number(lonValue);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

export interface NwsProxyResult {
  status: number;
  contentType: string;
  body: string;
}

/** Server-side fetch of active NWS alerts. The browser cannot call api.weather.gov (CORS + User-Agent). */
export async function fetchNwsAlerts(latValue: unknown, lonValue: unknown): Promise<NwsProxyResult> {
  const point = parsePoint(latValue, lonValue);
  if (!point) {
    return {
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ error: "lat and lon must be valid coordinates" }),
    };
  }

  const url = `https://api.weather.gov/alerts/active?point=${point.lat.toFixed(4)},${point.lon.toFixed(4)}`;
  const headers = { "User-Agent": USER_AGENT, Accept: "application/geo+json" };
  let response: Response;
  try {
    response = await fetch(url, { headers });
  } catch {
    response = await fetch(url, { headers });
  }
  const body = await response.text();
  return {
    status: response.status,
    contentType: response.headers.get("content-type") || "application/geo+json",
    body,
  };
}
