import assert from "node:assert/strict";
import test from "node:test";
import {
  assessFrost,
  buildMaintenanceRules,
  crabgrassWindow,
  emptyForecast,
  fiveDayMean,
  growingDegreeDaysBase50,
  millimetersToInches,
  smithKernsProbability,
  sprayBlockers,
  type ForecastSnapshot,
  type MaintenanceInput,
} from "./agronomy.ts";

function forecast(partial: Partial<ForecastSnapshot> = {}): ForecastSnapshot {
  return { ...emptyForecast(), ...partial };
}

function input(partial: Partial<MaintenanceInput> & Pick<MaintenanceInput, "areas" | "forecast">): MaintenanceInput {
  return {
    month: 6,
    weeklyRounds: 300,
    days: {
      aerify: 10,
      verticutGreens: 3,
      verticutFairways: 3,
      topdress: 3,
      fungicide: 5,
      fertilize: 5,
      wettingAgent: 5,
      insecticide: 5,
    },
    notes: [],
    mowingHeight32: 4,
    ...partial,
  };
}

const hotHumid = forecast({
  tempF: 90,
  humidity: 92,
  soilTempF: 86,
  windMph: 4,
  daily: [
    { day: "Today", hi: 92, lo: 60, rain: 0, humidityMean: 70 },
    { day: "Tue", hi: 91, lo: 61, rain: 10, humidityMean: 68 },
  ],
  history: [0, 1, 2, 3, 4].map(index => ({
    day: `D${index}`,
    hi: 84,
    lo: 70,
    rain: 10,
    humidityMean: 80,
  })),
});

test("Smith-Kerns uses Celsius internally and the published coefficients", () => {
  const probability = smithKernsProbability(71.6, 85);
  assert.ok(Math.abs(probability - 0.6095) < 0.002);
  assert.ok(smithKernsProbability(59, 60) < 0.2);
});

test("five-day mean refuses a single humidity snapshot", () => {
  assert.equal(fiveDayMean([{ day: "Today", hi: 80, lo: 70, rain: 0, humidityMean: 90 }]), null);
  const mean = fiveDayMean([
    { day: "A", hi: 80, lo: 60, rain: 0, humidityMean: 80 },
    { day: "B", hi: 82, lo: 62, rain: 0, humidityMean: 90 },
    { day: "C", hi: 78, lo: 58, rain: 0, humidityMean: 70 },
  ]);
  assert.equal(mean?.days, 3);
  assert.equal(mean?.tempF, 70);
  assert.equal(mean?.relativeHumidity, 80);
});

test("units and degree days", () => {
  assert.equal(millimetersToInches(25.4), 1);
  assert.equal(growingDegreeDaysBase50([60, 40, 70]), 30);
  assert.equal(growingDegreeDaysBase50([55, 45, 60]), 15);
});

test("spray and frost thresholds", () => {
  assert.equal(sprayBlockers(8, 20).length, 0);
  assert.equal(sprayBlockers(12, 10).length, 1);
  assert.equal(sprayBlockers(4, 60).length, 1);
  assert.equal(assessFrost({ airTempF: 50, surfaceTempF: 48, windMph: 8, cloudCover: 80 }).delay, false);
  assert.equal(assessFrost({ airTempF: 36, surfaceTempF: null, windMph: 10, cloudCover: 90 }).delay, false);
  assert.equal(assessFrost({ airTempF: 33, surfaceTempF: null, windMph: 10, cloudCover: 90 }).delay, true);
  assert.equal(assessFrost({ airTempF: null, surfaceTempF: 31, windMph: null, cloudCover: null }).delay, true);
  assert.match(assessFrost({ airTempF: 33, surfaceTempF: 30, windMph: 2, cloudCover: 0 }).reason, /frost-free/i);
  assert.doesNotMatch(assessFrost({ airTempF: 33, surfaceTempF: 30, windMph: 2, cloudCover: 0 }).reason, /9am/);
});

test("crabgrass window uses GDD base 50°F and 55°F soil, not a 65°F start", () => {
  assert.equal(crabgrassWindow({ gdd50: 120, soilTempsF: [50, 51, 52] }), "open");
  assert.equal(crabgrassWindow({ gdd50: 240, soilTempsF: [56, 57, 58] }), "closing");
  assert.equal(crabgrassWindow({ gdd50: 900, soilTempsF: [70] }), "past");
  assert.equal(crabgrassWindow({ gdd50: null, soilTempsF: [] }), "unknown");
  assert.equal(crabgrassWindow({ gdd50: 30, soilTempsF: [42] }), "too-early");
});

test("brown patch and pythium do not fire on an afternoon reading or on bermuda", () => {
  const bent = input({
    areas: [{ area: "greens", name: "Greens", grassType: "creeping-bent-penncross" }],
    forecast: hotHumid,
  });
  const ids = buildMaintenanceRules(bent).map(hit => hit.id);
  assert.equal(ids.includes("brown-patch"), false);
  assert.equal(ids.includes("pythium"), false);

  const night = forecast({
    ...hotHumid,
    humidity: 96,
    daily: [
      { day: "Today", hi: 92, lo: 74, rain: 0, humidityMean: 90 },
      { day: "Tue", hi: 93, lo: 73, rain: 0, humidityMean: 90 },
    ],
  });
  const bentNight = buildMaintenanceRules({ ...bent, forecast: night }).map(hit => hit.id);
  assert.ok(bentNight.includes("brown-patch"));
  assert.ok(bentNight.includes("pythium"));

  const bermuda = buildMaintenanceRules({
    ...bent,
    areas: [{ area: "greens", name: "Greens", grassType: "bermuda-tifeagle" }],
    forecast: night,
  }).map(hit => hit.id);
  assert.equal(bermuda.includes("brown-patch"), false);
  assert.equal(bermuda.includes("pythium"), false);
  assert.equal(bermuda.includes("heat-stress-protocol"), false);
});

test("cool-season heat uses soil temperature and does not core-aerify", () => {
  const hits = buildMaintenanceRules(input({
    areas: [{ area: "greens", name: "Greens", grassType: "creeping-bentgrass" }],
    forecast: forecast({ ...hotHumid, soilTempF: 86, tempF: 94 }),
    days: { aerify: 9999, verticutGreens: 9999, verticutFairways: 9999, topdress: 9999, fungicide: 9999, fertilize: 9999, wettingAgent: 9999, insecticide: 9999 },
  }));
  assert.ok(hits.some(hit => hit.id === "heat-stress-protocol"));
  assert.equal(hits.some(hit => hit.id === "aerify-greens"), false);
  const anthracnose = hits.find(hit => hit.id === "anthracnose");
  assert.ok(anthracnose);
  assert.match(anthracnose.reason, /never recorded/i);
  assert.match(anthracnose.reason, /not assumed/i);
});

test("ultradwarf verticut stays shallow and zoysia is not told to overseed", () => {
  const hits = buildMaintenanceRules(input({
    month: 6,
    areas: [
      { area: "greens", name: "Greens", grassType: "bermuda-tifeagle" },
      { area: "fairways", name: "Fairways", grassType: "zoysia-zenith" },
    ],
    forecast: forecast({
      tempF: 88,
      humidity: 50,
      soilTempF: 84,
      windMph: 5,
      gdd50: 1400,
      daily: [{ day: "Today", hi: 90, lo: 74, rain: 0, humidityMean: 55, et0Inches: 0.28 }],
      history: [0, 1, 2, 3, 4].map(() => ({ day: "D", hi: 92, lo: 76, rain: 0, humidityMean: 55 })),
    }),
    days: { aerify: 40, verticutGreens: 30, verticutFairways: 40, topdress: 20, fungicide: 3, fertilize: 20, wettingAgent: 40, insecticide: 3 },
  }));
  const verticut = hits.find(hit => hit.id === "verticut-greens");
  assert.ok(verticut);
  assert.match(verticut.detail, /0\.12/);
  assert.match(verticut.detail, /1\/4-inch/);
  assert.equal(hits.some(hit => hit.id === "overseeding"), false);
  const et = hits.find(hit => hit.id === "irrigation-et");
  assert.ok(et);
  assert.match(et.reason, /0\.28 inches/);
  assert.doesNotMatch(et.reason, /mm/);
});

test("bermudagrass overseeding is a fall window and zoysia is excluded", () => {
  const hits = buildMaintenanceRules(input({
    month: 8,
    areas: [
      { area: "fairways", name: "Fairways", grassType: "bermuda-tifway-419" },
      { area: "rough", name: "Rough", grassType: "zoysia-zenith" },
    ],
    forecast: forecast({
      tempF: 74,
      humidity: 55,
      soilTempF: 70,
      soilTemp6cmF: 70,
      daily: [{ day: "Today", hi: 78, lo: 64, rain: 10 }],
      history: [0, 1, 2, 3, 4].map(() => ({ day: "D", hi: 78, lo: 66, rain: 0, humidityMean: 55 })),
    }),
  }));
  const overseed = hits.find(hit => hit.id === "overseeding");
  assert.ok(overseed);
  assert.match(overseed.detail, /Zoysiagrass was not included/);
  assert.match(overseed.detail, /Tifway/);
});

test("spring dead spot is a fall soil window on bermuda only", () => {
  const forecastSds = forecast({
    tempF: 68,
    humidity: 60,
    soilTempF: 66,
    soilTemp6cmF: 66,
    daily: [{ day: "Today", hi: 72, lo: 55, rain: 20 }],
    history: [0, 1, 2].map(() => ({ day: "D", hi: 72, lo: 58, rain: 0, humidityMean: 60 })),
  });
  const bermuda = buildMaintenanceRules(input({
    month: 9,
    areas: [{ area: "fairways", name: "Fairways", grassType: "bermuda-tifway-419" }],
    forecast: forecastSds,
  }));
  assert.ok(bermuda.some(hit => hit.id === "spring-dead-spot"));
  const bent = buildMaintenanceRules(input({
    month: 9,
    areas: [{ area: "greens", name: "Greens", grassType: "creeping-bentgrass" }],
    forecast: forecastSds,
  }));
  assert.equal(bent.some(hit => hit.id === "spring-dead-spot"), false);
  assert.equal(bent.some(hit => hit.id === "large-patch"), false);
});

test("a cold 5-day mean is reported instead of claiming the history is missing", () => {
  const hits = buildMaintenanceRules(input({
    month: 11,
    notes: ["dollar spot on the practice green"],
    areas: [{ area: "greens", name: "Greens", grassType: "creeping-bent-penncross" }],
    forecast: forecast({
      tempF: 48,
      humidity: 70,
      soilTempF: 46,
      history: [0, 1, 2, 3, 4].map(() => ({ day: "D", hi: 52, lo: 40, rain: 0, humidityMean: 70 })),
      daily: [{ day: "Today", hi: 52, lo: 40, rain: 10, humidityMean: 70 }],
    }),
  }));
  const dollar = hits.find(hit => hit.id === "dollar-spot");
  assert.ok(dollar);
  assert.equal(dollar.urgency, "recommended");
  assert.match(dollar.reason, /outside the 55/);
  assert.doesNotMatch(dollar.reason, /not available/);
});

test("missing weather does not invent a pre-emergent or dollar-spot spray", () => {
  const hits = buildMaintenanceRules(input({
    month: 3,
    areas: [{ area: "greens", name: "Greens", grassType: "creeping-bentgrass" }, { area: "rough", name: "Rough", grassType: "tall-fescue" }],
    forecast: emptyForecast(),
  }));
  assert.equal(hits.some(hit => hit.id === "pre-emergent"), false);
  assert.equal(hits.some(hit => hit.id === "dollar-spot"), false);
  assert.equal(hits.some(hit => hit.id === "brown-patch"), false);
});
