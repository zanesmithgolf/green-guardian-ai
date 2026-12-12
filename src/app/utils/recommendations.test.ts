import assert from "node:assert/strict";
import test from "node:test";
import { computeRecommendations } from "./recommendations.ts";
import type { WeatherData } from "../hooks/useWeather.ts";

function weather(partial: Partial<WeatherData> = {}): WeatherData {
  return {
    current: null,
    hourly: [],
    daily: [],
    loading: false,
    error: null,
    ...partial,
  };
}

const tasks: never[] = [];
const settings = {
  targetStimp: 10.5,
  playVolume: "medium" as const,
  mowingHeightGreens: 7,
  rollingFrequency: "every-other" as const,
  soilType: "sand" as const,
  climateZone: "transition" as const,
};

test("a blank forecast does not pretend the course is 68°F and due for crabgrass control", () => {
  const recs = computeRecommendations(
    [
      { area: "Greens", grassType: "creeping-bentgrass", notes: "" },
      { area: "Rough", grassType: "tall-fescue", notes: "" },
    ],
    weather(),
    settings,
    tasks,
    [],
    300,
    { now: new Date("2026-04-10T15:00:00Z") },
  );
  assert.equal(recs.some(rec => rec.id === "pre-emergent"), false);
  assert.equal(recs.some(rec => rec.id === "dollar-spot"), false);
  assert.equal(recs.some(rec => /9999/.test(rec.reason)), false);
});

test("NaN moisture and a legacy overseed label do not create a summer pythium spray", () => {
  const recs = computeRecommendations(
    [{ area: "Greens", grassType: "Bermuda / Overseeded Rye", notes: "" }],
    weather({
      current: {
        temp: 92,
        feelsLike: 94,
        humidity: Number.NaN,
        dewPoint: 70,
        windSpeed: 5,
        windDir: "S",
        cloudCover: 10,
        pressureInHg: 30,
        weatherCode: 0,
        description: "Clear",
        isDay: true,
        soilTemp: 88,
        soilTemp6cm: 86,
      },
      daily: [
        { day: "Today", hi: 94, lo: 76, rain: 10, humidityMean: 80 },
        { day: "Tue", hi: 95, lo: 77, rain: 0, humidityMean: 80 },
      ],
      history: [0, 1, 2, 3, 4].map(() => ({ day: "D", hi: 94, lo: 76, rain: 0, humidityMean: 80 })),
    }),
    settings,
    tasks,
    [],
    300,
    {
      now: new Date("2026-07-15T15:00:00Z"),
      moistureLogs: [{ id: "m", date: "2026-07-15", area: "Greens", value: Number.NaN, method: "TDR", notes: "" }],
    },
  );
  assert.equal(recs.some(rec => rec.id === "pythium"), false);
  assert.equal(recs.some(rec => rec.id === "logged-low-moisture"), false);
  assert.equal(recs.some(rec => rec.id === "heat-stress-protocol"), false);
});

test("logged dollar spot on bentgrass is cited, and wind above 10 mph blocks the spray", () => {
  const recs = computeRecommendations(
    [{ area: "Greens", grassType: "Pencross Bent Grass", notes: "" }],
    weather({
      current: {
        temp: 75,
        feelsLike: 75,
        humidity: 80,
        dewPoint: 68,
        windSpeed: 14,
        windDir: "W",
        cloudCover: 40,
        pressureInHg: 30,
        weatherCode: 1,
        description: "Partly Cloudy",
        isDay: true,
        soilTemp: 70,
      },
      precipNext24: 20,
      daily: [{ day: "Today", hi: 78, lo: 64, rain: 10, humidityMean: 80, windMaxMph: 14 }],
      history: [0, 1, 2, 3, 4].map(() => ({ day: "D", hi: 78, lo: 64, rain: 0, humidityMean: 85 })),
    }),
    settings,
    tasks,
    [],
    300,
    {
      now: new Date("2026-05-20T15:00:00Z"),
      smartNotes: [{
        id: "n1",
        content: "Dollar spot on the practice green",
        date: "2026-05-18",
        category: "disease",
        tags: ["dollar spot"],
        area: "greens",
        influencesRecs: true,
      }],
    },
  );
  const dollar = recs.find(rec => rec.id === "dollar-spot");
  assert.ok(dollar);
  assert.match(dollar.reason, /Smith-Kerns|recent note/i);
  assert.match(recs.find(rec => rec.id === "delay-spray")?.reason ?? "", /10 mph/);
});

test("mowing advice stays above the species floor", () => {
  const recs = computeRecommendations(
    [{ area: "Greens", grassType: "kentucky-bluegrass", notes: "" }],
    weather({
      current: {
        temp: 70,
        feelsLike: 70,
        humidity: 50,
        dewPoint: 48,
        windSpeed: 4,
        windDir: "N",
        cloudCover: 20,
        pressureInHg: 30,
        weatherCode: 0,
        description: "Clear",
        isDay: true,
        soilTemp: 64,
      },
      daily: [{ day: "Today", hi: 74, lo: 60, rain: 0, humidityMean: 50 }],
      history: [0, 1, 2].map(() => ({ day: "D", hi: 74, lo: 62, rain: 0, humidityMean: 50 })),
    }),
    { ...settings, mowingHeightGreens: 8, targetStimp: 12 },
    tasks,
    [],
    300,
    { now: new Date("2026-05-12T15:00:00Z"), greenSpeedLogs: [{ id: "s", date: "2026-05-12", value: 9, area: "Greens", notes: "", direction: "am" }] },
  );
  assert.equal(recs.some(rec => rec.id === "lower-mow-height"), false);
});
