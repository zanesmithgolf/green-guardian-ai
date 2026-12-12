import assert from "node:assert/strict";
import test from "node:test";
import { assembleForecast, courseLocalStamp } from "./weather-parse.ts";

test("past days stay out of daily[0] and ET0 is converted to inches", () => {
  const times = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"];
  const parsed = assembleForecast({
    now: new Date("2026-12-12T18:00:00Z"),
    archiveMeanTempsF: [40, 55],
    forecast: {
      utc_offset_seconds: -5 * 3600,
      current: {
        temperature_2m: 48,
        apparent_temperature: 46,
        relative_humidity_2m: 70,
        dew_point_2m: 40,
        wind_speed_10m: 6,
        wind_direction_10m: 180,
        cloud_cover: 20,
        pressure_msl: 1013,
        weather_code: 1,
        is_day: 1,
      },
      daily: {
        time: times,
        temperature_2m_max: times.map(() => 60),
        temperature_2m_min: times.map(() => 40),
        precipitation_probability_max: times.map(() => 10),
        relative_humidity_2m_mean: times.map(() => 75),
        wind_speed_10m_max: times.map(() => 8),
        et0_fao_evapotranspiration: times.map(() => 2.54),
        weather_code: times.map(() => 1),
      },
      hourly: {
        time: ["2026-12-12T12:00", "2026-12-12T13:00", "2026-12-13T00:00"],
        temperature_2m: [50, 51, 45],
        precipitation_probability: [10, 80, 5],
        relative_humidity_2m: [60, 70, 80],
      },
    },
    soilHourly: {
      time: ["2026-12-12T12:00", "2026-12-12T13:00"],
      soil_temperature_0cm: [44, 45],
      soil_temperature_6cm: [50, 51],
    },
  });

  assert.equal(courseLocalStamp(new Date("2026-12-12T18:00:00Z"), -5 * 3600), "2026-12-12T13:00");
  assert.equal(parsed.daily[0].date, "2026-12-12");
  assert.equal(parsed.daily[0].day, "Today");
  assert.equal(parsed.daily[0].et0Inches, 0.1);
  assert.equal(parsed.history.at(-1)?.date, "2026-12-12");
  assert.equal(parsed.history[0].date, "2026-12-08");
  assert.equal(parsed.current?.soilTemp, 45);
  assert.equal(parsed.current?.soilTemp6cm, 51);
  assert.equal(parsed.precipNext24, 80);
  assert.ok((parsed.gdd50 ?? 0) > 0);
  assert.equal(parsed.hourly[0].time, "1pm");
});
