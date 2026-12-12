const USER_AGENT = "GreenGuardianAI/1.0 (https://green-guardian-ai.vercel.app)";

function parsePoint(latValue, lonValue) {
  const lat = Number(latValue);
  const lon = Number(lonValue);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const lat = Array.isArray(req.query?.lat) ? req.query.lat[0] : req.query?.lat;
  const lon = Array.isArray(req.query?.lon) ? req.query.lon[0] : req.query?.lon;
  const point = parsePoint(lat, lon);
  if (!point) {
    res.status(400).json({ error: "lat and lon must be valid coordinates" });
    return;
  }

  try {
    const url = `https://api.weather.gov/alerts/active?point=${point.lat.toFixed(4)},${point.lon.toFixed(4)}`;
    const headers = { "User-Agent": USER_AGENT, Accept: "application/geo+json" };
    let response;
    try {
      response = await fetch(url, { headers });
    } catch {
      response = await fetch(url, { headers });
    }
    const body = await response.text();
    res.status(response.status);
    res.setHeader("Content-Type", response.headers.get("content-type") || "application/geo+json");
    res.setHeader("Cache-Control", "public, s-maxage=120, stale-while-revalidate=60");
    res.send(body);
  } catch {
    res.status(502).json({ error: "Could not reach the National Weather Service" });
  }
}
