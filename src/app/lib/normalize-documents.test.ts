import assert from "node:assert/strict";
import test from "node:test";
import { computeRecommendations } from "../utils/recommendations.ts";
import { findRelatedNotes } from "../utils/smartNotes.ts";
import type { WeatherData } from "../hooks/useWeather.ts";
import {
  normalizeCourseSettings,
  normalizeDocumentValue,
  normalizeUserDocuments,
} from "./normalize-documents.ts";
import type { SmartNote } from "../App.tsx";

const weather = {
  current: null,
  hourly: [],
  daily: [],
  loading: false,
  error: null,
} as WeatherData;

test("course settings missing targetStimp still have a number the screens can format", () => {
  const settings = normalizeCourseSettings({ playVolume: "high" });
  assert.equal(settings.targetStimp.toFixed(1), "10.5");
  assert.equal(settings.playVolume, "high");
  assert.equal(settings.mowingHeightGreens, 7);
  assert.equal(normalizeCourseSettings(null).rollingFrequency, "every-other");
});

test("a note missing its date and tags can be sorted and searched", () => {
  const notes = normalizeDocumentValue("smartNotes", [
    { content: "Dollar spot on the practice green", influencesRecs: true },
    null,
    "not a note",
  ]) as SmartNote[];
  assert.equal(notes.length, 1);
  assert.equal(notes[0]?.date, "");
  assert.deepEqual(notes[0]?.tags, []);
  assert.doesNotThrow(() => notes[0]?.date.localeCompare("2026-01-01"));
  assert.doesNotThrow(() => notes[0]?.tags.includes("dollar spot"));
  assert.doesNotThrow(() => findRelatedNotes(notes, "dollar spot on greens", "greens"));
});

test("partial saved documents for every stored type keep required fields", () => {
  const docs = normalizeUserDocuments({
    tasks: [{ title: "Mow" }],
    notices: [{ text: "Cart path only" }],
    staff: [{ name: "Ada" }],
    prescriptions: [{ product: "Heritage TL" }],
    chemicalApplications: [{ product: "Heritage TL" }],
    budgetEntries: [{ description: "Fertilizer", amount: "12" }],
    grassConfig: [{ grassType: "bentgrass" }],
    events: [{ title: "Member guest" }],
    greenSpeedLogs: [{ value: "10.2" }],
    moistureLogs: [{ area: "Greens" }],
    annualBudget: null,
    weeklyRounds: undefined,
    courseLocation: { label: "Braselton" },
    courseSettings: {},
  });

  const task = (docs.tasks as { title: string; date: string; assignedTo: string[] }[])[0];
  assert.equal(task.title, "Mow");
  assert.equal(task.date, "");
  assert.deepEqual(task.assignedTo, []);
  assert.equal((docs.notices as { active: boolean }[])[0]?.active, true);
  assert.equal((docs.staff as { access: string; email: string }[])[0]?.access, "staff");
  assert.equal((docs.staff as { email: string }[])[0]?.email, "");
  assert.equal((docs.prescriptions as { createdAt: string; status: string }[])[0]?.createdAt, "");
  assert.equal((docs.chemicalApplications as { date: string }[])[0]?.date, "");
  assert.equal((docs.budgetEntries as { amount: number; date: string }[])[0]?.amount, 0);
  assert.equal((docs.grassConfig as { area: string }[])[0]?.area, "Area 1");
  assert.equal((docs.events as { date: string; golferCount: number }[])[0]?.date, "");
  assert.equal((docs.events as { golferCount: number }[])[0]?.golferCount, 0);
  assert.equal((docs.greenSpeedLogs as { value: number; date: string }[])[0]?.value, 0);
  assert.equal((docs.moistureLogs as { value: number; date: string; method: string }[])[0]?.method, "TDR");
  assert.equal(docs.annualBudget, 0);
  assert.equal(docs.weeklyRounds, 350);
  assert.equal((docs.courseLocation as { lat: number }).lat.toFixed(2), "39.50");
  assert.equal((docs.courseSettings as { targetStimp: number }).targetStimp, 10.5);
  assert.equal("smartNotes" in docs, false);
});

test("partial notes and settings do not throw inside recommendations", () => {
  const settings = normalizeCourseSettings({});
  const notes = normalizeDocumentValue("smartNotes", [{ content: "pythium near the collar" }]) as SmartNote[];
  assert.doesNotThrow(() => computeRecommendations(
    [{ area: "Greens", grassType: "creeping-bentgrass", notes: "" }],
    weather,
    settings,
    [{ title: "Mow greens" } as never],
    [{ title: "Outing" } as never],
    300,
    { smartNotes: notes, moistureLogs: [{ area: "Greens" } as never], now: new Date("2026-06-01T15:00:00Z") },
  ));
});
