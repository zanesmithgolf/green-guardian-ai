/**
 * Morning frost delays and rain delays from an hourly forecast.
 *
 * Times in this module are course-local stamps ("YYYY-MM-DDTHH:mm"),
 * the form Open-Meteo returns when timezone=auto. Nothing here reads
 * the browser's time zone.
 *
 * Frost: turf can frost when the leaf reaches about 32°F. On a calm,
 * clear night the leaf runs colder than the air, so air in the mid to
 * upper 30s (about 36–39°F) with a dew point near freezing is enough.
 * The clear time is a range after sunrise, longer when the wind stays light.
 *
 * Rain: hourly amount (inches) and probability, thunder (weather codes
 * 95–99) or convective potential (CAPE) with showers, and accumulated
 * rain for cart-path-only versus a closure. Lightning all-clear is 30
 * minutes after the last thunder hour, shown as a range because the
 * forecast is hourly.
 */

export type FrostLikelihood = "none" | "possible" | "likely" | "unknown";
export type PlayStatus = "play" | "cart-path" | "closure" | "lightning" | "unknown";

export interface DelayHour {
  /** Course-local "YYYY-MM-DDTHH:mm". */
  time: string;
  tempF: number | null;
  dewPointF: number | null;
  humidity: number | null;
  /** 0–100. */
  cloudCover: number | null;
  windMph: number | null;
  soilTempF: number | null;
  /** Forecast precipitation for the hour, inches. */
  precipInches: number | null;
  /** 0–100. */
  precipProbability: number | null;
  weatherCode: number | null;
  /** Convective available potential energy, J/kg. */
  capeJkg: number | null;
}

export interface CourseSunrise {
  date: string;
  /** Course-local stamp, or null when the forecast omitted sunrise. */
  sunrise: string | null;
}

export interface FrostMorning {
  date: string;
  label: string;
  likelihood: FrostLikelihood;
  /** Course-local stamps. Null when the morning has no frost window. */
  windowStart: string | null;
  windowEnd: string | null;
  clearStart: string | null;
  clearEnd: string | null;
  sunrise: string | null;
  reason: string;
  basedOn: string[];
}

export interface RainPeriod {
  status: Exclude<PlayStatus, "play" | "unknown">;
  start: string;
  end: string;
  detail: string;
}

export interface RainDelayForecast {
  status: PlayStatus;
  headline: string;
  reason: string;
  basedOn: string[];
  periods: RainPeriod[];
  /** 30 minutes after the last thunder hour, as a range. */
  lightningAllClear: string | null;
  maintenance: {
    mowingHold: boolean;
    sprayHold: boolean;
    detail: string;
  };
}

export interface DelayOutlook {
  timezoneNote: string;
  frost: FrostMorning[];
  rain: RainDelayForecast;
}

const FROST_AIR_RADIATIONAL_MIN = 36;
const FROST_AIR_RADIATIONAL_MAX = 39;
const CART_PATH_INCHES_6H = 0.25;
const CLOSURE_HOUR_INCHES = 0.15;
const CLOSURE_3H_INCHES = 0.4;
const LIGHTNING_CAPE = 1000;

function finite(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function dateOf(stamp: string): string {
  return stamp.slice(0, 10);
}

export function minutesOfDay(stamp: string): number {
  const hour = Number(stamp.slice(11, 13));
  const minute = Number(stamp.slice(14, 16) || "0");
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return 0;
  return hour * 60 + minute;
}

export function shiftDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(year, (month || 1) - 1, day || 1));
  utc.setUTCDate(utc.getUTCDate() + days);
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addMinutes(stamp: string, minutes: number): string {
  let date = dateOf(stamp);
  let total = minutesOfDay(stamp) + minutes;
  while (total < 0) {
    total += 1440;
    date = shiftDate(date, -1);
  }
  while (total >= 1440) {
    total -= 1440;
    date = shiftDate(date, 1);
  }
  const hour = String(Math.floor(total / 60)).padStart(2, "0");
  const minute = String(total % 60).padStart(2, "0");
  return `${date}T${hour}:${minute}`;
}

export function formatCourseTime(stamp: string | null): string {
  if (!stamp || stamp.length < 13) return "—";
  const hour24 = Number(stamp.slice(11, 13));
  const minute = stamp.slice(14, 16) || "00";
  if (!Number.isFinite(hour24)) return "—";
  const suffix = hour24 >= 12 ? "pm" : "am";
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour}:${minute}${suffix}`;
}

export function formatWindow(start: string | null, end: string | null): string {
  if (!start || !end) return "timing unavailable";
  return `${formatCourseTime(start)}–${formatCourseTime(end)}`;
}

function round(value: number, digits = 0): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

/** How many °F the leaf can sit below the air on a calm, clear night. */
export function radiationalDepressionF(cloudCover: number | null, windMph: number | null): number | null {
  if (cloudCover == null || windMph == null) return null;
  if (cloudCover <= 25 && windMph <= 4) return 4;
  if (cloudCover <= 40 && windMph <= 6) return 2.5;
  if (cloudCover <= 60 && windMph <= 8) return 1;
  return 0;
}

function canopyF(hour: DelayHour): { canopy: number | null; depression: number | null } {
  const air = finite(hour.tempF);
  if (air == null) return { canopy: null, depression: null };
  const depression = radiationalDepressionF(finite(hour.cloudCover), finite(hour.windMph));
  return { canopy: air - (depression ?? 0), depression };
}

function isThunderCode(code: number | null): boolean {
  return code != null && code >= 95 && code <= 99;
}

function lightningHour(hour: DelayHour): boolean {
  if (isThunderCode(finite(hour.weatherCode))) return true;
  const cape = finite(hour.capeJkg);
  const probability = finite(hour.precipProbability);
  const code = finite(hour.weatherCode);
  const amount = finite(hour.precipInches);
  const convective = cape != null && cape >= LIGHTNING_CAPE;
  const wet = (probability != null && probability >= 40) || (amount != null && amount >= 0.02) || (code != null && code >= 80 && code < 95);
  return convective && wet;
}

function hardFrost(hour: DelayHour, canopy: number | null): boolean {
  const air = finite(hour.tempF);
  const soil = finite(hour.soilTempF);
  if (canopy != null && canopy <= 32) return true;
  if (air != null && air <= 32) return true;
  if (soil != null && soil <= 32) return true;
  return false;
}

function radiationalFrost(hour: DelayHour): boolean {
  const air = finite(hour.tempF);
  const dew = finite(hour.dewPointF);
  const wind = finite(hour.windMph);
  const cloud = finite(hour.cloudCover);
  if (air == null || air < FROST_AIR_RADIATIONAL_MIN || air > FROST_AIR_RADIATIONAL_MAX) return false;
  if (wind == null || cloud == null || wind > 5 || cloud > 30) return false;
  if (dew == null) return false;
  return dew <= 36 && air - dew <= 10;
}

function uncertainCold(hour: DelayHour): boolean {
  const air = finite(hour.tempF);
  if (air == null || air < 32 || air > 40) return false;
  const wind = finite(hour.windMph);
  const cloud = finite(hour.cloudCover);
  const dew = finite(hour.dewPointF);
  return wind == null || cloud == null || (air <= FROST_AIR_RADIATIONAL_MAX && dew == null);
}

function hoursForMorning(hours: DelayHour[], morning: string): DelayHour[] {
  const previous = shiftDate(morning, -1);
  return hours.filter(hour => {
    const date = dateOf(hour.time);
    const minute = minutesOfDay(hour.time);
    if (date === previous && minute >= 18 * 60) return true;
    if (date === morning && minute <= 10 * 60) return true;
    return false;
  });
}

function upcomingMorningDates(nowLocal: string, count: number): string[] {
  const today = dateOf(nowLocal);
  const start = minutesOfDay(nowLocal) >= 11 * 60 ? shiftDate(today, 1) : today;
  return Array.from({ length: count }, (_, index) => shiftDate(start, index));
}

function morningLabel(date: string, today: string): string {
  if (date === today) return "This morning";
  if (date === shiftDate(today, 1)) return "Tomorrow morning";
  const utc = new Date(`${date}T12:00:00Z`);
  const weekday = utc.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  return `${weekday} morning`;
}

function coldest(hours: DelayHour[]): DelayHour | null {
  let best: DelayHour | null = null;
  let bestCanopy = Infinity;
  for (const hour of hours) {
    const air = finite(hour.tempF);
    const { canopy } = canopyF(hour);
    const score = canopy ?? air;
    if (score == null) continue;
    if (score < bestCanopy) {
      bestCanopy = score;
      best = hour;
    }
  }
  return best;
}

export function predictFrostMornings(input: {
  hours: DelayHour[];
  sunrises: CourseSunrise[];
  nowLocal: string;
}): FrostMorning[] {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(input.nowLocal)) {
    return [{
      date: "",
      label: "Morning forecast",
      likelihood: "unknown",
      windowStart: null,
      windowEnd: null,
      clearStart: null,
      clearEnd: null,
      sunrise: null,
      reason: "The course time zone is missing, so a morning frost time would be wrong.",
      basedOn: ["Course time zone unavailable"],
    }];
  }
  const today = dateOf(input.nowLocal);
  return upcomingMorningDates(input.nowLocal, 2).map(date => {
    const slice = hoursForMorning(input.hours, date);
    const sunrise = input.sunrises.find(day => day.date === date)?.sunrise ?? null;
    const withAir = slice.filter(hour => finite(hour.tempF) != null);
    if (withAir.length === 0) {
      return {
        date,
        label: morningLabel(date, today),
        likelihood: "unknown" as const,
        windowStart: null,
        windowEnd: null,
        clearStart: null,
        clearEnd: null,
        sunrise,
        reason: "Hourly air temperature for this morning is missing, so frost cannot be judged.",
        basedOn: ["Hourly air temperature unavailable", sunrise ? `Sunrise ${formatCourseTime(sunrise)}` : "Sunrise unavailable"],
      };
    }
    const flagged = withAir.filter(hour => {
      const { canopy } = canopyF(hour);
      return hardFrost(hour, canopy) || radiationalFrost(hour);
    });
    const uncertain = withAir.filter(uncertainCold);
    const sample = coldest(flagged.length > 0 ? flagged : withAir);
    const air = finite(sample?.tempF);
    const dew = finite(sample?.dewPointF);
    const wind = finite(sample?.windMph);
    const cloud = finite(sample?.cloudCover);
    const soil = finite(sample?.soilTempF);
    const { canopy, depression } = sample ? canopyF(sample) : { canopy: null, depression: null };
    const basedOn = [
      air == null ? "Air temperature unavailable" : `Air ${round(air)}°F${clockPhrase(sample?.time ?? null, date)}`,
      canopy == null ? "" : `Leaf estimate ${round(canopy)}°F${depression ? ` (${depression}°F below the air)` : ""}`,
      dew == null ? "Dew point unavailable" : `Dew point ${round(dew)}°F`,
      wind == null ? "Wind unavailable" : `Wind ${round(wind)} mph`,
      cloud == null ? "Cloud cover unavailable" : `Cloud cover ${round(cloud)}%`,
      soil == null ? "Surface temperature unavailable" : `Surface ${round(soil)}°F`,
      sunrise ? `Sunrise ${formatCourseTime(sunrise)}` : "Sunrise unavailable",
    ].filter(Boolean);

    let likelihood: FrostLikelihood = "none";
    if (flagged.some(hour => hardFrost(hour, canopyF(hour).canopy))) likelihood = "likely";
    else if (flagged.some(radiationalFrost)) {
      const radiationalAir = Math.min(...flagged.filter(radiationalFrost).map(hour => finite(hour.tempF) ?? 99));
      likelihood = radiationalAir <= 37 ? "likely" : "possible";
    } else if (uncertain.length > 0) likelihood = "possible";

    const windowHours = flagged.length > 0 ? flagged : uncertain;
    const windowStart = likelihood === "none" || windowHours.length === 0 ? null : windowHours[0].time;
    const windowEnd = likelihood === "none" || windowHours.length === 0 ? null : windowHours[windowHours.length - 1].time;
    const clear = likelihood === "none"
      ? { start: null, end: null, phrase: "" }
      : clearRange(withAir, sunrise, windowEnd);

    const reading = readingSentence(air, dew, wind, cloud, soil, canopy, sample?.time ?? null, date);
    const reason = likelihood === "likely"
      ? `Likely. ${reading} ${dew != null && dew <= 36 ? "The dew point is near freezing, so moisture can deposit as frost." : "A leaf at or below 32°F is treated as frost whether or not the dew point was reported."} ${clear.phrase}`
      : likelihood === "possible"
        ? `Possible. ${reading} Air in the 36–39°F range on a calm, clear night can frost turf when the dew point is near freezing. ${uncertain.length > 0 && flagged.length === 0 ? "Wind, cloud cover, or dew point is missing, so this is not called all-clear." : ""} ${clear.phrase}`.replace(/\s+/g, " ").trim()
        : `None expected. The coldest air from the evening through mid-morning is ${air == null ? "unavailable" : `${round(air)}°F${clockPhrase(sample?.time ?? null, date)}`}${wind != null ? `, wind ${round(wind)} mph` : ""}${cloud != null ? `, cloud cover ${round(cloud)}%` : ""}. That does not put the leaf at freezing.`;

    return {
      date,
      label: morningLabel(date, today),
      likelihood,
      windowStart,
      windowEnd,
      clearStart: clear.start,
      clearEnd: clear.end,
      sunrise,
      reason,
      basedOn,
    };
  });
}

function clockPhrase(time: string | null, morning: string): string {
  if (!time) return "";
  const clock = formatCourseTime(time);
  return dateOf(time) === morning ? ` at ${clock}` : ` at ${clock} the evening before`;
}

function readingSentence(
  air: number | null,
  dew: number | null,
  wind: number | null,
  cloud: number | null,
  soil: number | null,
  canopy: number | null,
  time: string | null,
  morning: string,
): string {
  const when = clockPhrase(time, morning);
  const parts = [
    air == null ? "air temperature was not reported" : `air ${round(air)}°F${when}`,
    canopy != null && air != null ? `leaf estimate ${round(canopy)}°F` : "",
    dew == null ? "dew point not reported" : `dew point ${round(dew)}°F`,
    wind == null ? "wind not reported" : `wind ${round(wind)} mph`,
    cloud == null ? "cloud cover not reported" : `cloud cover ${round(cloud)}%`,
    soil == null ? "" : `surface ${round(soil)}°F`,
  ].filter(Boolean);
  return `Based on ${parts.join(", ")}.`;
}

function clearRange(hours: DelayHour[], sunrise: string | null, windowEnd: string | null): { start: string | null; end: string | null; phrase: string } {
  if (!sunrise) {
    return {
      start: null,
      end: null,
      phrase: "A clear time is not shown because sunrise was not in the forecast. Wait until the leaf is above freezing and the frost is gone.",
    };
  }
  const warming = hours.find(hour => {
    if (hour.time < sunrise) return false;
    const air = finite(hour.tempF);
    const { canopy } = canopyF(hour);
    return air != null && air >= 38 && (canopy == null || canopy >= 35);
  });
  const anchor = warming?.time ?? sunrise;
  const wind = finite(warming?.windMph) ?? finite(hours[hours.length - 1]?.windMph);
  const lingerStart = wind != null && wind >= 8 ? 20 : wind != null && wind >= 4 ? 35 : 50;
  const lingerEnd = wind != null && wind >= 8 ? 45 : wind != null && wind >= 4 ? 70 : 110;
  const start = addMinutes(anchor, lingerStart);
  const end = addMinutes(anchor, lingerEnd);
  const windNote = wind == null ? "Wind at sunrise was not reported, so the range assumes a light wind." : wind >= 8 ? "A breeze should lift the frost sooner." : "Light wind lets frost linger after sunrise.";
  return {
    start,
    end,
    phrase: `Expected clear ${formatWindow(start, end)}, after the ${formatCourseTime(sunrise)} sunrise${windowEnd ? ` (frost window through ${formatCourseTime(windowEnd)})` : ""}. ${windNote}`,
  };
}

function sumInches(hours: DelayHour[]): number | null {
  const amounts = hours.map(hour => finite(hour.precipInches)).filter((value): value is number => value != null);
  if (amounts.length === 0) return null;
  return amounts.reduce((sum, value) => sum + value, 0);
}

export function predictRainDelay(input: {
  hours: DelayHour[];
  nowLocal: string;
  externalLightning?: boolean;
}): RainDelayForecast {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(input.nowLocal)) {
    return emptyRain("The course time zone is missing, so a rain window would be wrong.", ["Course time zone unavailable"]);
  }
  const upcoming = input.hours.filter(hour => hour.time >= input.nowLocal.slice(0, 16)).slice(0, 36);
  const amounts = upcoming.map(hour => finite(hour.precipInches)).filter((value): value is number => value != null);
  const probabilities = upcoming.map(hour => finite(hour.precipProbability)).filter((value): value is number => value != null);
  if (amounts.length === 0 && probabilities.length === 0 && !input.externalLightning) {
    return emptyRain("Hourly precipitation is missing, so a rain delay is not predicted.", ["Hourly precipitation unavailable"]);
  }

  type Tag = "lightning" | "closure" | "cart-path";
  const tagged = upcoming.map((hour, index) => {
    const tags = new Set<Tag>();
    if (lightningHour(hour) || (input.externalLightning && index < 3)) tags.add("lightning");
    const recent3 = sumInches(upcoming.slice(Math.max(0, index - 2), index + 1));
    const recent6 = sumInches(upcoming.slice(Math.max(0, index - 5), index + 1));
    const amount = finite(hour.precipInches);
    if ((amount != null && amount >= CLOSURE_HOUR_INCHES) || (recent3 != null && recent3 >= CLOSURE_3H_INCHES)) tags.add("closure");
    if ((recent6 != null && recent6 >= CART_PATH_INCHES_6H) || (amount != null && amount >= 0.1)) tags.add("cart-path");
    return { hour, tags };
  });

  const rank: Tag[] = ["lightning", "closure", "cart-path"];
  const lead = (tags: Set<Tag>): Tag | null => rank.find(tag => tags.has(tag)) ?? null;

  const periods: RainPeriod[] = [];
  for (const row of tagged) {
    const status = lead(row.tags);
    if (!status) continue;
    const previous = periods[periods.length - 1];
    if (previous && previous.status === status && addMinutes(previous.end, 90) >= row.hour.time) {
      previous.end = addMinutes(row.hour.time, 60);
    } else {
      periods.push({
        status,
        start: row.hour.time,
        end: addMinutes(row.hour.time, 60),
        detail: periodDetail(status, row.hour),
      });
    }
  }

  const horizon = tagged.slice(0, 18);
  const horizonLead = horizon.map(row => lead(row.tags)).find(status => status != null) ?? null;
  const status: PlayStatus = input.externalLightning && horizonLead == null ? "lightning" : horizonLead ?? "play";

  const thunder = tagged.filter(row => row.tags.has("lightning"));
  let lightningAllClear: string | null = null;
  if (thunder.length > 0) {
    const last = thunder[thunder.length - 1].hour.time;
    const after = addMinutes(last, 60 + 30);
    lightningAllClear = `${formatCourseTime(addMinutes(last, 60))}–${formatCourseTime(after)}`;
  } else if (input.externalLightning) {
    lightningAllClear = "30 minutes after the last thunder, once the warning expires";
  }

  const morning = upcoming.filter(hour => {
    const minute = minutesOfDay(hour.time);
    return minute >= 5 * 60 && minute <= 10 * 60;
  });
  const mowingHold = morning.some(hour => {
    const probability = finite(hour.precipProbability);
    const amount = finite(hour.precipInches);
    return (probability != null && probability >= 55) || (amount != null && amount >= 0.02);
  });
  const sprayHold = upcoming.slice(0, 24).some(hour => {
    const probability = finite(hour.precipProbability);
    const amount = finite(hour.precipInches);
    return (probability != null && probability >= 50) || (amount != null && amount >= 0.05);
  });
  const maintenanceBits = [
    mowingHold ? "Hold mowing while the leaf is wet during the morning window." : "",
    sprayHold ? "Hold sprays while rain is likely within about 24 hours." : "",
  ].filter(Boolean);

  const maxAmount = amounts.length ? Math.max(...amounts) : null;
  const maxProbability = probabilities.length ? Math.max(...probabilities) : null;
  const six = sumInches(upcoming.slice(0, 6));
  const basedOn = [
    maxAmount == null ? "Hourly rainfall amount unavailable" : `Peak hourly rain ${round(maxAmount, 2)} in`,
    six == null ? "" : `Next 6 hours ${round(six, 2)} in`,
    maxProbability == null ? "Hourly rain probability unavailable" : `Peak rain chance ${round(maxProbability)}%`,
    thunder.length > 0 ? "Thunder in the hourly weather code or CAPE" : "No thunder codes in the hourly forecast",
    input.externalLightning ? "Active thunderstorm alert" : "",
  ].filter(Boolean);

  const headline = status === "lightning"
    ? "Lightning suspension"
    : status === "closure"
      ? "Rain delay — closure likely"
      : status === "cart-path"
        ? "Cart path only"
        : mowingHold || sprayHold
          ? "Play continues — maintenance hold"
          : "Play continues";

  const first = periods[0];
  const reason = status === "play" && !mowingHold && !sprayHold
    ? `No closure, cart-path restriction, or lightning suspension in the next 18 hours. ${maxProbability == null ? "" : `The highest hourly rain chance is ${round(maxProbability)}%.`}`.trim()
    : `${headline}${first ? ` from ${formatWindow(first.start, first.end)}` : ""}. ${first?.detail ?? ""} ${lightningAllClear ? `Lightning all-clear is 30 minutes after the last thunder hour, about ${lightningAllClear}.` : ""} ${maintenanceBits.join(" ")}`.replace(/\s+/g, " ").trim();

  return {
    status,
    headline,
    reason,
    basedOn,
    periods,
    lightningAllClear,
    maintenance: {
      mowingHold,
      sprayHold,
      detail: maintenanceBits.join(" ") || "No mowing or spray hold from the hourly rain forecast.",
    },
  };
}

function periodDetail(status: RainPeriod["status"], hour: DelayHour): string {
  const amount = finite(hour.precipInches);
  const probability = finite(hour.precipProbability);
  const code = finite(hour.weatherCode);
  const cape = finite(hour.capeJkg);
  if (status === "lightning") {
    return isThunderCode(code)
      ? `Weather code ${code} is a thunderstorm.`
      : `CAPE ${cape == null ? "—" : round(cape)} J/kg with showers. Suspend play and wait 30 minutes after the last thunder.`;
  }
  if (status === "closure") {
    return `About ${amount == null ? "a heavy amount" : `${round(amount, 2)} in`} in an hour${probability == null ? "" : ` (${round(probability)}% chance)`}. That is enough to stop play, not only carts.`;
  }
  return `About ${amount == null ? "enough rain to soften fairways" : `${round(amount, 2)} in this hour`}. Carts can stay on the path while the fairways are soft.`;
}

function emptyRain(reason: string, basedOn: string[]): RainDelayForecast {
  return {
    status: "unknown",
    headline: "Rain delay unavailable",
    reason,
    basedOn,
    periods: [],
    lightningAllClear: null,
    maintenance: { mowingHold: false, sprayHold: false, detail: "Maintenance impact is not judged without an hourly forecast." },
  };
}

export function predictDelays(input: {
  hours: DelayHour[];
  sunrises: CourseSunrise[];
  nowLocal: string;
  timezoneLabel?: string | null;
  externalLightning?: boolean;
}): DelayOutlook {
  const frost = predictFrostMornings(input);
  const rain = predictRainDelay(input);
  const zone = input.timezoneLabel?.trim();
  return {
    timezoneNote: zone ? `Times are course local (${zone}).` : "Times use the course-local forecast clock.",
    frost,
    rain,
  };
}
