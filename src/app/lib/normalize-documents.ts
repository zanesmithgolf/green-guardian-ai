import { USER_DATA_KEYS, type UserDataKey, type UserDocuments } from "./user-documents.ts";

export const DEFAULT_COURSE_SETTINGS = {
  targetStimp: 10.5,
  playVolume: "medium" as const,
  mowingHeightGreens: 7,
  rollingFrequency: "every-other" as const,
  soilType: "sandy-loam" as const,
  climateZone: "transition" as const,
};

export const DEFAULT_COURSE_LOCATION = {
  lat: 39.5,
  lon: -98.35,
  label: "United States (not set — update in Settings)",
};

const TASK_TYPES = ["daily", "weekly", "seasonal", "chemical", "special"] as const;
const TASK_AREAS = ["greens", "fairways", "rough", "tees", "bunkers", "all"] as const;
const TASK_STATUSES = ["pending", "in-progress", "completed"] as const;
const PRIORITIES = ["low", "medium", "high"] as const;
const NOTICE_TYPES = ["cart", "general", "warning"] as const;
const ACCESS = ["admin", "staff"] as const;
const PRESCRIPTION_STATUSES = ["active", "completed"] as const;
const EVENT_TYPES = ["event", "tournament", "outing", "league"] as const;
const NOTE_CATEGORIES = ["disease", "spray", "conditions", "maintenance", "general"] as const;
const SPEED_DIRECTIONS = ["am", "pm"] as const;
const MOISTURE_METHODS = ["TDR", "capacitance", "visual", "other"] as const;
const PLAY_VOLUMES = ["low", "medium", "high", "tournament"] as const;
const ROLLING = ["daily", "every-other", "3x-week", "as-needed"] as const;
const SOILS = ["sand", "sandy-loam", "loam", "clay"] as const;
const CLIMATES = ["cool-humid", "cool-arid", "transition", "warm-humid", "warm-arid"] as const;

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function choice<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? value as T : fallback;
}

function texts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function list<T>(value: unknown, normalize: (item: unknown, index: number) => T | null, fallback: T[]): T[] {
  if (!Array.isArray(value)) return fallback;
  return value.flatMap((item, index) => {
    const normalized = normalize(item, index);
    return normalized == null ? [] : [normalized];
  });
}

export function normalizeCourseSettings(value: unknown) {
  const row = record(value) ?? {};
  const soil = choice(row.soilType, SOILS, DEFAULT_COURSE_SETTINGS.soilType);
  const climate = choice(row.climateZone, CLIMATES, DEFAULT_COURSE_SETTINGS.climateZone);
  return {
    targetStimp: finiteNumber(row.targetStimp, DEFAULT_COURSE_SETTINGS.targetStimp),
    playVolume: choice(row.playVolume, PLAY_VOLUMES, DEFAULT_COURSE_SETTINGS.playVolume),
    mowingHeightGreens: finiteNumber(row.mowingHeightGreens, DEFAULT_COURSE_SETTINGS.mowingHeightGreens),
    rollingFrequency: choice(row.rollingFrequency, ROLLING, DEFAULT_COURSE_SETTINGS.rollingFrequency),
    soilType: soil,
    climateZone: climate,
  };
}

export function normalizeCourseLocation(value: unknown, fallback = DEFAULT_COURSE_LOCATION) {
  const row = record(value);
  if (!row) return { ...fallback };
  return {
    lat: finiteNumber(row.lat, fallback.lat),
    lon: finiteNumber(row.lon, fallback.lon),
    label: text(row.label, fallback.label || DEFAULT_COURSE_LOCATION.label),
  };
}

export function normalizeFiniteNumber(value: unknown, fallback: number): number {
  return finiteNumber(value, fallback);
}

function normalizeTask(value: unknown, index: number) {
  const row = record(value);
  if (!row) return null;
  return {
    ...row,
    id: text(row.id, `task-${index}`),
    title: text(row.title, "Untitled task"),
    date: text(row.date),
    type: choice(row.type, TASK_TYPES, "daily"),
    area: choice(row.area, TASK_AREAS, "all"),
    assignedTo: texts(row.assignedTo),
    status: choice(row.status, TASK_STATUSES, "pending"),
    notes: text(row.notes),
    priority: choice(row.priority, PRIORITIES, "medium"),
  };
}

function normalizeNotice(value: unknown, index: number) {
  const row = record(value);
  if (!row) return null;
  return {
    ...row,
    id: text(row.id, `notice-${index}`),
    text: text(row.text),
    type: choice(row.type, NOTICE_TYPES, "general"),
    active: row.active !== false,
  };
}

function normalizeStaff(value: unknown, index: number) {
  const row = record(value);
  if (!row) return null;
  return {
    ...row,
    id: text(row.id, `staff-${index}`),
    name: text(row.name, "Staff member"),
    role: text(row.role),
    email: text(row.email),
    access: choice(row.access, ACCESS, "staff"),
    color: text(row.color, "#1c4428"),
  };
}

function normalizePrescription(value: unknown, index: number) {
  const row = record(value);
  if (!row) return null;
  return {
    ...row,
    id: text(row.id, `prescription-${index}`),
    problem: text(row.problem),
    area: text(row.area),
    product: text(row.product),
    rate: text(row.rate),
    timing: text(row.timing),
    method: text(row.method),
    createdAt: text(row.createdAt),
    status: choice(row.status, PRESCRIPTION_STATUSES, "active"),
  };
}

function normalizeChemical(value: unknown, index: number) {
  const row = record(value);
  if (!row) return null;
  return {
    ...row,
    id: text(row.id, `application-${index}`),
    date: text(row.date),
    location: text(row.location),
    product: text(row.product),
    rate: text(row.rate),
    applicator: text(row.applicator),
    notes: text(row.notes),
  };
}

function normalizeBudget(value: unknown, index: number) {
  const row = record(value);
  if (!row) return null;
  return {
    ...row,
    id: text(row.id, `budget-${index}`),
    category: text(row.category),
    description: text(row.description),
    amount: finiteNumber(row.amount, 0),
    date: text(row.date),
  };
}

function normalizeGrass(value: unknown, index: number) {
  const row = record(value);
  if (!row) return null;
  return {
    ...row,
    area: text(row.area, `Area ${index + 1}`),
    grassType: text(row.grassType),
    notes: text(row.notes),
  };
}

function normalizeEvent(value: unknown, index: number) {
  const row = record(value);
  if (!row) return null;
  return {
    ...row,
    id: text(row.id, `event-${index}`),
    title: text(row.title, "Course event"),
    date: text(row.date),
    golferCount: finiteNumber(row.golferCount, 0),
    type: choice(row.type, EVENT_TYPES, "event"),
    notes: text(row.notes),
  };
}

function normalizeNote(value: unknown, index: number) {
  const row = record(value);
  if (!row) return null;
  return {
    ...row,
    id: text(row.id, `note-${index}`),
    content: text(row.content),
    date: text(row.date),
    category: choice(row.category, NOTE_CATEGORIES, "general"),
    tags: texts(row.tags),
    area: text(row.area, "all"),
    influencesRecs: row.influencesRecs === true,
  };
}

function normalizeSpeed(value: unknown, index: number) {
  const row = record(value);
  if (!row) return null;
  return {
    ...row,
    id: text(row.id, `speed-${index}`),
    date: text(row.date),
    value: finiteNumber(row.value, 0),
    area: text(row.area, "All Greens"),
    notes: text(row.notes),
    direction: choice(row.direction, SPEED_DIRECTIONS, "am"),
  };
}

function normalizeMoisture(value: unknown, index: number) {
  const row = record(value);
  if (!row) return null;
  const humidity = finiteNumber(row.humidity, Number.NaN);
  return {
    ...row,
    id: text(row.id, `moisture-${index}`),
    date: text(row.date),
    value: finiteNumber(row.value, 0),
    area: text(row.area, "Greens"),
    method: choice(row.method, MOISTURE_METHODS, "TDR"),
    notes: text(row.notes),
    ...(Number.isFinite(humidity) ? { humidity } : {}),
  };
}

/** Fill missing fields on one saved document. A wrong shape uses `fallback` when that shape is a list or number. */
export function normalizeDocumentValue(key: UserDataKey, value: unknown, fallback?: unknown): unknown {
  switch (key) {
    case "tasks":
      return list(value, normalizeTask, Array.isArray(fallback) ? fallback : []);
    case "notices":
      return list(value, normalizeNotice, Array.isArray(fallback) ? fallback : []);
    case "staff":
      return list(value, normalizeStaff, Array.isArray(fallback) ? fallback : []);
    case "prescriptions":
      return list(value, normalizePrescription, Array.isArray(fallback) ? fallback : []);
    case "chemicalApplications":
      return list(value, normalizeChemical, Array.isArray(fallback) ? fallback : []);
    case "budgetEntries":
      return list(value, normalizeBudget, Array.isArray(fallback) ? fallback : []);
    case "grassConfig":
      return list(value, normalizeGrass, Array.isArray(fallback) ? fallback : []);
    case "events":
      return list(value, normalizeEvent, Array.isArray(fallback) ? fallback : []);
    case "smartNotes":
      return list(value, normalizeNote, Array.isArray(fallback) ? fallback : []);
    case "greenSpeedLogs":
      return list(value, normalizeSpeed, Array.isArray(fallback) ? fallback : []);
    case "moistureLogs":
      return list(value, normalizeMoisture, Array.isArray(fallback) ? fallback : []);
    case "courseSettings":
      return normalizeCourseSettings(value);
    case "courseLocation":
      return normalizeCourseLocation(value, record(fallback) ? {
        lat: finiteNumber((fallback as { lat?: unknown }).lat, DEFAULT_COURSE_LOCATION.lat),
        lon: finiteNumber((fallback as { lon?: unknown }).lon, DEFAULT_COURSE_LOCATION.lon),
        label: text((fallback as { label?: unknown }).label, DEFAULT_COURSE_LOCATION.label),
      } : DEFAULT_COURSE_LOCATION);
    case "annualBudget":
      return finiteNumber(value, finiteNumber(fallback, 0));
    case "weeklyRounds":
      return finiteNumber(value, finiteNumber(fallback, 350));
    default:
      return value;
  }
}

/** Normalize only the keys that are already present, so an empty cloud account stays empty. */
export function normalizeUserDocuments(docs: UserDocuments, fallbacks: Partial<Record<UserDataKey, unknown>> = {}): UserDocuments {
  const normalized: UserDocuments = {};
  for (const key of USER_DATA_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(docs, key)) continue;
    normalized[key] = normalizeDocumentValue(key, docs[key], fallbacks[key]);
  }
  return normalized;
}
