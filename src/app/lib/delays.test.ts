import assert from "node:assert/strict";
import test from "node:test";
import {
  formatWindow,
  predictDelays,
  predictFrostMornings,
  predictRainDelay,
  radiationalDepressionF,
  type DelayHour,
} from "./delays.ts";

function hour(time: string, partial: Partial<DelayHour> = {}): DelayHour {
  return {
    time,
    tempF: 50,
    dewPointF: 40,
    humidity: 70,
    cloudCover: 80,
    windMph: 8,
    soilTempF: 48,
    precipInches: 0,
    precipProbability: 0,
    weatherCode: 1,
    capeJkg: 100,
    ...partial,
  };
}

function overnight(morning: string, partial: Partial<DelayHour>, hours = [0, 2, 4, 5, 6, 7, 8, 9]): DelayHour[] {
  return hours.map(clock => hour(`${morning}T${String(clock).padStart(2, "0")}:00`, partial));
}

test("a calm clear night in the mid-30s with a freezing dew point is a frost delay", () => {
  const mornings = predictFrostMornings({
    nowLocal: "2026-12-13T21:00",
    sunrises: [{ date: "2026-12-14", sunrise: "2026-12-14T07:15" }],
    hours: overnight("2026-12-14", {
      tempF: 38,
      dewPointF: 32,
      cloudCover: 10,
      windMph: 2,
      soilTempF: 36,
    }),
  });
  assert.equal(mornings[0].label, "Tomorrow morning");
  assert.equal(mornings[0].likelihood, "possible");
  assert.ok(mornings[0].windowStart);
  assert.notEqual(mornings[0].clearStart, mornings[0].clearEnd);
  assert.match(mornings[0].reason, /36–39|36-39|mid/);
  assert.match(mornings[0].reason, /dew point/i);
  assert.match(mornings[0].basedOn.join(" "), /Air 38°F/);
  assert.match(formatWindow(mornings[0].clearStart, mornings[0].clearEnd), /am/);
  assert.equal(radiationalDepressionF(10, 2), 4);
});

test("air at freezing is likely frost, and a mild night is none", () => {
  const cold = predictFrostMornings({
    nowLocal: "2026-01-05T04:00",
    sunrises: [{ date: "2026-01-05", sunrise: "2026-01-05T07:30" }],
    hours: overnight("2026-01-05", { tempF: 29, dewPointF: 27, cloudCover: 90, windMph: 12, soilTempF: 33 }),
  });
  assert.equal(cold[0].label, "This morning");
  assert.equal(cold[0].likelihood, "likely");

  const mild = predictFrostMornings({
    nowLocal: "2026-03-02T22:00",
    sunrises: [{ date: "2026-03-03", sunrise: "2026-03-03T06:40" }],
    hours: overnight("2026-03-03", { tempF: 48, dewPointF: 40, cloudCover: 20, windMph: 3, soilTempF: 46 }),
  });
  assert.equal(mild[0].likelihood, "none");
  assert.equal(mild[0].clearStart, null);
});

test("wind and cloud cover stop a mid-30s radiational frost call", () => {
  const mornings = predictFrostMornings({
    nowLocal: "2026-12-14T20:00",
    sunrises: [{ date: "2026-12-15", sunrise: "2026-12-15T07:20" }],
    hours: overnight("2026-12-15", { tempF: 38, dewPointF: 33, cloudCover: 95, windMph: 14, soilTempF: 40 }),
  });
  assert.equal(mornings[0].likelihood, "none");
});

test("missing wind or cloud cover does not become an all-clear in the 30s", () => {
  const mornings = predictFrostMornings({
    nowLocal: "2026-12-14T20:00",
    sunrises: [{ date: "2026-12-15", sunrise: null }],
    hours: overnight("2026-12-15", { tempF: 37, dewPointF: null, cloudCover: null, windMph: null, soilTempF: null }),
  });
  assert.equal(mornings[0].likelihood, "possible");
  assert.match(mornings[0].reason, /missing|not reported/i);
  assert.match(mornings[0].reason, /sunrise/i);
  assert.equal(mornings[0].clearStart, null);
});

test("missing hourly temperatures stay unknown", () => {
  const mornings = predictFrostMornings({
    nowLocal: "2026-12-14T20:00",
    sunrises: [],
    hours: [],
  });
  assert.equal(mornings[0].likelihood, "unknown");
});

test("heavy rain closes play and a wetting rain is cart path only", () => {
  const closure = predictRainDelay({
    nowLocal: "2026-06-01T12:00",
    hours: [0, 1, 2, 3].map(offset => hour(`2026-06-01T${12 + offset}:00`, {
      precipInches: offset === 1 ? 0.22 : 0.01,
      precipProbability: 80,
      weatherCode: 63,
    })),
  });
  assert.equal(closure.status, "closure");
  assert.ok(closure.periods[0]);
  assert.notEqual(closure.periods[0].start, closure.periods[0].end);

  const paths = predictRainDelay({
    nowLocal: "2026-06-02T08:00",
    hours: [8, 9, 10, 11, 12, 13].map(clock => hour(`2026-06-02T${String(clock).padStart(2, "0")}:00`, {
      precipInches: 0.05,
      precipProbability: 60,
      weatherCode: 51,
    })),
  });
  assert.equal(paths.status, "cart-path");
  assert.match(paths.headline, /Cart path/i);
});

test("thunderstorm codes suspend play and the all-clear is 30 minutes, as a range", () => {
  const rain = predictRainDelay({
    nowLocal: "2026-07-04T13:00",
    hours: [13, 14, 15, 16].map(clock => hour(`2026-07-04T${clock}:00`, {
      precipInches: clock === 14 ? 0.4 : 0.02,
      precipProbability: 90,
      weatherCode: clock === 14 || clock === 15 ? 95 : 80,
      capeJkg: 2200,
    })),
  });
  assert.equal(rain.status, "lightning");
  assert.match(rain.reason, /30 minutes/);
  assert.ok(rain.lightningAllClear);
  assert.match(rain.lightningAllClear, /–/);
  assert.notEqual(rain.lightningAllClear.split("–")[0], rain.lightningAllClear.split("–")[1]);
});

test("high CAPE without showers does not suspend play, and a dry forecast does", () => {
  const hot = predictRainDelay({
    nowLocal: "2026-07-10T15:00",
    hours: [15, 16, 17].map(clock => hour(`2026-07-10T${clock}:00`, {
      precipInches: 0,
      precipProbability: 5,
      weatherCode: 0,
      capeJkg: 1800,
    })),
  });
  assert.equal(hot.status, "play");

  const dry = predictRainDelay({
    nowLocal: "2026-09-01T09:00",
    hours: [9, 10, 11].map(clock => hour(`2026-09-01T${clock}:00`, {
      precipInches: 0,
      precipProbability: 10,
      weatherCode: 1,
      capeJkg: 200,
    })),
  });
  assert.equal(dry.status, "play");
  assert.equal(dry.maintenance.mowingHold, false);
  assert.equal(dry.maintenance.sprayHold, false);
});

test("a wet morning holds mowing and a likely rain holds sprays", () => {
  const rain = predictRainDelay({
    nowLocal: "2026-04-12T05:00",
    hours: [5, 6, 7, 8, 14].map(clock => hour(`2026-04-12T${String(clock).padStart(2, "0")}:00`, {
      precipInches: 0.01,
      precipProbability: clock < 9 ? 70 : 10,
      weatherCode: 51,
    })),
  });
  assert.equal(rain.maintenance.mowingHold, true);
  assert.equal(rain.maintenance.sprayHold, true);
  assert.match(rain.maintenance.detail, /mowing/i);
  assert.match(rain.maintenance.detail, /spray/i);
});

test("missing precipitation does not invent a delay", () => {
  const rain = predictRainDelay({
    nowLocal: "2026-04-12T05:00",
    hours: [hour("2026-04-12T06:00", { precipInches: null, precipProbability: null, weatherCode: null, capeJkg: null })],
  });
  assert.equal(rain.status, "unknown");
});

test("an evening minimum is labeled as the evening before, not as morning", () => {
  const mornings = predictFrostMornings({
    nowLocal: "2026-12-13T15:00",
    sunrises: [{ date: "2026-12-14", sunrise: "2026-12-14T07:10" }],
    hours: [
      hour("2026-12-13T21:00", { tempF: 39, dewPointF: 30, cloudCover: 100, windMph: 12, soilTempF: 40 }),
      ...overnight("2026-12-14", { tempF: 44, dewPointF: 34, cloudCover: 80, windMph: 8, soilTempF: 42 }),
    ],
  });
  assert.equal(mornings[0].likelihood, "none");
  assert.match(mornings[0].reason, /evening before/);
  assert.match(mornings[0].basedOn.join(" "), /evening before/);
});

test("afternoon local time forecasts the next morning, not a browser clock", () => {
  const outlook = predictDelays({
    nowLocal: "2026-12-13T15:00",
    timezoneLabel: "America/New_York",
    sunrises: [{ date: "2026-12-14", sunrise: "2026-12-14T07:24" }],
    hours: [
      ...overnight("2026-12-13", { tempF: 28 }),
      ...overnight("2026-12-14", { tempF: 31, dewPointF: 28, cloudCover: 5, windMph: 3, soilTempF: 33 }),
    ],
  });
  assert.match(outlook.timezoneNote, /America\/New_York/);
  assert.equal(outlook.frost[0].date, "2026-12-14");
  assert.equal(outlook.frost[0].likelihood, "likely");
  assert.doesNotMatch(outlook.frost.map(morning => morning.date).join(","), /2026-12-13/);
});
