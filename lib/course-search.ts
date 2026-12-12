export type Course = {
  id: string;
  name: string;
  city: string;
  state: string;
  zip: string;
  lat: number;
  lon: number;
};

export type ZipPlace = {
  city: string;
  state: string;
  lat: number;
  lon: number;
};

export type SearchHit = Course & { miles?: number };

export type SearchKind =
  | 'empty'
  | 'hint'
  | 'zip'
  | 'zip_prefix'
  | 'city'
  | 'city_state'
  | 'state'
  | 'name'
  | 'nearby'
  | 'none';

export type CourseSearchResult = {
  query: string;
  kind: SearchKind;
  label: string;
  total: number;
  results: SearchHit[];
};

const RESULT_LIMIT = 25;
const NEARBY_MILES = 40;

const STATE_NAMES: Array<[string, string]> = [
  ['Alabama', 'AL'],
  ['Alaska', 'AK'],
  ['Arizona', 'AZ'],
  ['Arkansas', 'AR'],
  ['California', 'CA'],
  ['Colorado', 'CO'],
  ['Connecticut', 'CT'],
  ['Delaware', 'DE'],
  ['District of Columbia', 'DC'],
  ['Florida', 'FL'],
  ['Georgia', 'GA'],
  ['Hawaii', 'HI'],
  ['Idaho', 'ID'],
  ['Illinois', 'IL'],
  ['Indiana', 'IN'],
  ['Iowa', 'IA'],
  ['Kansas', 'KS'],
  ['Kentucky', 'KY'],
  ['Louisiana', 'LA'],
  ['Maine', 'ME'],
  ['Maryland', 'MD'],
  ['Massachusetts', 'MA'],
  ['Michigan', 'MI'],
  ['Minnesota', 'MN'],
  ['Mississippi', 'MS'],
  ['Missouri', 'MO'],
  ['Montana', 'MT'],
  ['Nebraska', 'NE'],
  ['Nevada', 'NV'],
  ['New Hampshire', 'NH'],
  ['New Jersey', 'NJ'],
  ['New Mexico', 'NM'],
  ['New York', 'NY'],
  ['North Carolina', 'NC'],
  ['North Dakota', 'ND'],
  ['Ohio', 'OH'],
  ['Oklahoma', 'OK'],
  ['Oregon', 'OR'],
  ['Pennsylvania', 'PA'],
  ['Rhode Island', 'RI'],
  ['South Carolina', 'SC'],
  ['South Dakota', 'SD'],
  ['Tennessee', 'TN'],
  ['Texas', 'TX'],
  ['Utah', 'UT'],
  ['Vermont', 'VT'],
  ['Virginia', 'VA'],
  ['Washington', 'WA'],
  ['West Virginia', 'WV'],
  ['Wisconsin', 'WI'],
  ['Wyoming', 'WY'],
];

export function normalizePlace(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.'’]/g, '')
    .replace(/\bst\b/g, 'saint')
    .replace(/\bmt\b/g, 'mount')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STATE_NAME_TO_ABBR: Record<string, string> = {};
const ABBR_TO_NAME: Record<string, string> = {};

for (const [name, abbr] of STATE_NAMES) {
  STATE_NAME_TO_ABBR[normalizePlace(name)] = abbr;
  ABBR_TO_NAME[abbr] = name;
}

STATE_NAME_TO_ABBR['washington dc'] = 'DC';

const STATE_NAME_KEYS = Object.keys(STATE_NAME_TO_ABBR).sort((a, b) => b.length - a.length);

export function resolveState(value: string): { abbr: string; name: string } | null {
  const compact = value.trim().replace(/\./g, '').replace(/\s+/g, ' ');
  if (/^[A-Za-z]{2}$/.test(compact)) {
    const abbr = compact.toUpperCase();
    const name = ABBR_TO_NAME[abbr];
    return name ? { abbr, name } : null;
  }
  const abbr = STATE_NAME_TO_ABBR[normalizePlace(compact)];
  if (!abbr) return null;
  return { abbr, name: ABBR_TO_NAME[abbr] };
}

function distanceMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const earth = 3958.8;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) ** 2;
  return 2 * earth * Math.asin(Math.min(1, Math.sqrt(h)));
}

function sortByPlace(list: Course[]): Course[] {
  return [...list].sort(
    (a, b) => a.state.localeCompare(b.state) || a.city.localeCompare(b.city) || a.name.localeCompare(b.name),
  );
}

function dedupe(list: Course[]): Course[] {
  const seen = new Set<string>();
  const unique: Course[] = [];
  for (const course of list) {
    if (seen.has(course.id)) continue;
    seen.add(course.id);
    unique.push(course);
  }
  return unique;
}

function emptyResult(query: string, kind: SearchKind, label: string): CourseSearchResult {
  return { query, kind, label, total: 0, results: [] };
}

function finish(query: string, kind: SearchKind, label: string, matches: Course[]): CourseSearchResult {
  const sorted = sortByPlace(matches);
  const results = sorted.slice(0, RESULT_LIMIT);
  const summary =
    sorted.length > results.length ? `${label} Showing ${results.length} of ${sorted.length}.` : label;
  return { query, kind, label: summary, total: sorted.length, results };
}

export function courseHref(course: Pick<Course, 'name' | 'city' | 'state' | 'zip' | 'lat' | 'lon'>): string {
  const params = new URLSearchParams({
    lat: String(course.lat),
    lon: String(course.lon),
    course: course.name,
    city: course.city,
    state: course.state,
    zip: course.zip,
  });
  return `/dashboard?${params.toString()}`;
}

function usableCourses(courses: Course[], zips: Record<string, ZipPlace>): Course[] {
  const cleaned: Course[] = [];
  const seen = new Set<string>();
  for (const course of courses) {
    let city = course.city.trim();
    let zip = (course.zip ?? "").trim();
    const embedded = city.match(/^[A-Za-z]{2}\s+(\d{5})$/);
    if (embedded) {
      const place = zips[embedded[1]];
      if (!place) continue;
      city = place.city;
      zip = embedded[1];
    } else if (/^\d{5}$/.test(city)) {
      // Some records store the ZIP in the city field ("31764, GA 31764").
      const place = (zip && zips[zip]) || zips[city];
      if (!place) continue;
      if (!zip || !zips[zip]) zip = zips[city] ? city : zip;
      city = place.city;
    }
    if (zip && !zips[zip]) zip = '';
    const record = { ...course, city, zip };
    const key = `${normalizePlace(record.name)}|${record.state}|${record.zip}|${record.lat.toFixed(2)}|${record.lon.toFixed(2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(record);
  }
  return cleaned;
}

export function createCourseIndex(courses: Course[], zips: Record<string, ZipPlace>) {
  courses = usableCourses(courses, zips);
  const byZip = new Map<string, Course[]>();
  const byCity = new Map<string, Course[]>();
  const byState = new Map<string, Course[]>();
  const byCityState = new Map<string, Map<string, Course[]>>();

  for (const course of courses) {
    if (course.zip) {
      const zipList = byZip.get(course.zip) ?? [];
      zipList.push(course);
      byZip.set(course.zip, zipList);
    }
    const cityKey = normalizePlace(course.city);
    const cityList = byCity.get(cityKey) ?? [];
    cityList.push(course);
    byCity.set(cityKey, cityList);

    const stateList = byState.get(course.state) ?? [];
    stateList.push(course);
    byState.set(course.state, stateList);

    const stateCities = byCityState.get(course.state) ?? new Map<string, Course[]>();
    const cityStateList = stateCities.get(cityKey) ?? [];
    cityStateList.push(course);
    stateCities.set(cityKey, cityStateList);
    byCityState.set(course.state, stateCities);
  }

  const placesByCity = new Map<string, Array<ZipPlace & { zip: string }>>();
  for (const [zip, place] of Object.entries(zips)) {
    const key = normalizePlace(place.city);
    const list = placesByCity.get(key) ?? [];
    list.push({ ...place, zip });
    placesByCity.set(key, list);
  }

  function nearest(lat: number, lon: number, radiusMiles: number): SearchHit[] {
    const hits: SearchHit[] = [];
    for (const course of courses) {
      const miles = distanceMiles(lat, lon, course.lat, course.lon);
      if (miles <= radiusMiles) {
        hits.push({ ...course, miles: Math.round(miles * 10) / 10 });
      }
    }
    hits.sort((a, b) => (a.miles ?? 0) - (b.miles ?? 0) || a.name.localeCompare(b.name));
    return hits;
  }

  function nameMatches(normalized: string, state?: string): Course[] {
    if (normalized.length < 3) return [];
    const tokens = normalized.split(' ').filter(Boolean);
    if (!tokens.length) return [];
    const hits: Course[] = [];
    for (const course of courses) {
      if (state && course.state !== state) continue;
      const name = normalizePlace(course.name);
      if (tokens.every((token) => name.includes(token))) hits.push(course);
    }
    return hits;
  }

  function cityMatches(normalized: string, state?: string): { exact: Course[]; prefix: Course[] } {
    const exact: Course[] = [];
    const prefix: Course[] = [];
    if (state) {
      const cities = byCityState.get(state);
      if (!cities) return { exact, prefix };
      for (const [cityKey, list] of cities) {
        if (cityKey === normalized) exact.push(...list);
        else if (normalized.length >= 3 && cityKey.startsWith(normalized)) prefix.push(...list);
      }
      return { exact, prefix };
    }
    for (const [cityKey, list] of byCity) {
      if (cityKey === normalized) exact.push(...list);
      else if (normalized.length >= 3 && cityKey.startsWith(normalized)) prefix.push(...list);
    }
    return { exact, prefix };
  }

  function searchZip(query: string, zip: string): CourseSearchResult {
    const exact = byZip.get(zip) ?? [];
    if (exact.length) {
      const cities = [...new Set(exact.map((course) => `${course.city}, ${course.state}`))];
      const where = cities.length === 1 ? `${cities[0]} ${zip}` : `ZIP ${zip}`;
      const noun = exact.length === 1 ? 'golf course' : 'golf courses';
      return finish(query, 'zip', `${exact.length} ${noun} in ${where}.`, exact);
    }

    const place = zips[zip];
    if (!place) {
      return emptyResult(query, 'none', `No golf courses found for ZIP ${zip}.`);
    }

    const inCity = byCityState.get(place.state)?.get(normalizePlace(place.city)) ?? [];
    if (inCity.length) {
      const noun = inCity.length === 1 ? 'golf course' : 'golf courses';
      return finish(
        query,
        'city',
        `No courses are listed in ZIP ${zip}. Showing ${inCity.length} ${noun} in ${place.city}, ${place.state}.`,
        inCity,
      );
    }

    const nearby = nearest(place.lat, place.lon, NEARBY_MILES);
    if (nearby.length) {
      return {
        query,
        kind: 'nearby',
        label: `No courses are listed in ${place.city}, ${place.state} ${zip}. Showing the nearest courses.`,
        total: nearby.length,
        results: nearby.slice(0, RESULT_LIMIT),
      };
    }

    return emptyResult(query, 'none', `No golf courses found near ${place.city}, ${place.state} ${zip}.`);
  }

  function searchZipPrefix(query: string): CourseSearchResult {
    const matches = courses.filter((course) => course.zip.startsWith(query));
    if (!matches.length) {
      return emptyResult(query, 'none', `No golf courses found for ZIP codes starting with ${query}.`);
    }
    return finish(query, 'zip_prefix', `Golf courses in ZIP codes starting with ${query}.`, matches);
  }

  function searchState(query: string, state: { abbr: string; name: string }): CourseSearchResult {
    const matches = byState.get(state.abbr) ?? [];
    if (!matches.length) {
      return emptyResult(query, 'none', `No golf courses found in ${state.name}.`);
    }
    return finish(
      query,
      'state',
      `Golf courses in ${state.name}. Add a city or ZIP to narrow the list.`,
      matches,
    );
  }

  function searchCityState(query: string, cityRaw: string, stateAbbr: string): CourseSearchResult {
    const normalized = normalizePlace(cityRaw);
    const stateName = ABBR_TO_NAME[stateAbbr] ?? stateAbbr;
    if (!normalized) return searchState(query, { abbr: stateAbbr, name: stateName });

    const { exact, prefix } = cityMatches(normalized, stateAbbr);
    const named = nameMatches(normalized, stateAbbr);
    const combined = dedupe([...sortByPlace(exact), ...sortByPlace(prefix), ...sortByPlace(named)]);
    if (combined.length) {
      const displayCity = exact[0]?.city ?? prefix[0]?.city ?? cityRaw;
      const noun = combined.length === 1 ? 'golf course' : 'golf courses';
      return finish(query, 'city_state', `${combined.length} ${noun} matching ${displayCity}, ${stateAbbr}.`, combined);
    }

    const places = (placesByCity.get(normalized) ?? []).filter((place) => place.state === stateAbbr);
    if (places.length) {
      const place = places[0];
      const nearby = nearest(place.lat, place.lon, NEARBY_MILES).filter((course) => course.state === stateAbbr);
      if (nearby.length) {
        return {
          query,
          kind: 'nearby',
          label: `No courses are listed in ${place.city}, ${stateAbbr}. Showing the nearest courses.`,
          total: nearby.length,
          results: nearby.slice(0, RESULT_LIMIT),
        };
      }
    }

    return emptyResult(query, 'none', `No golf courses found for ${cityRaw}, ${stateAbbr}.`);
  }

  function searchCityOrName(query: string, normalized: string): CourseSearchResult {
    const { exact, prefix } = cityMatches(normalized);
    const named = nameMatches(normalized);
    const combined = dedupe([...sortByPlace(exact), ...sortByPlace(prefix), ...sortByPlace(named)]);
    if (combined.length) {
      const states = new Set(exact.map((course) => course.state));
      let label: string;
      if (exact.length && states.size === 1 && exact.length === combined.length) {
        const noun = exact.length === 1 ? 'golf course' : 'golf courses';
        label = `${exact.length} ${noun} in ${exact[0].city}, ${exact[0].state}.`;
      } else if (exact.length && states.size > 1 && exact.length === combined.length) {
        label = `${exact.length} golf courses in cities named ${exact[0].city}.`;
      } else {
        const noun = combined.length === 1 ? 'golf course' : 'golf courses';
        label = `${combined.length} ${noun} matching “${query}”.`;
      }
      return finish(query, exact.length ? 'city' : prefix.length ? 'city' : 'name', label, combined);
    }

    if (normalized.length >= 3) {
      const places = placesByCity.get(normalized) ?? [];
      if (places.length) {
        const place = places[0];
        const nearby = nearest(place.lat, place.lon, NEARBY_MILES);
        if (nearby.length) {
          const stateNote = places.length > 1 ? ' Add a state to pick a specific city.' : '';
          return {
            query,
            kind: 'nearby',
            label: `No courses are listed in ${place.city}, ${place.state}. Showing the nearest courses.${stateNote}`,
            total: nearby.length,
            results: nearby.slice(0, RESULT_LIMIT),
          };
        }
      }
    }

    return emptyResult(query, 'none', `No golf courses found for “${query}”. Try a ZIP code, city, or state.`);
  }

  function peelCityState(normalized: string): { city: string; state: string } | null {
    for (const name of STATE_NAME_KEYS) {
      if (normalized.endsWith(` ${name}`)) {
        const city = normalized.slice(0, -name.length).trim();
        if (city) return { city, state: STATE_NAME_TO_ABBR[name] };
      }
    }
    const parts = normalized.split(' ');
    const last = parts[parts.length - 1];
    if (last && ABBR_TO_NAME[last.toUpperCase()] && parts.length > 1) {
      return { city: parts.slice(0, -1).join(' '), state: last.toUpperCase() };
    }
    return null;
  }

  function search(rawQuery: string): CourseSearchResult {
    const query = rawQuery.trim().replace(/\s+/g, ' ');
    if (!query) {
      return emptyResult('', 'empty', 'Enter a ZIP code, city, or state.');
    }

    if (/^\d{1,2}$/.test(query)) {
      return emptyResult(query, 'hint', 'Keep typing the ZIP code.');
    }

    const zipExact = query.match(/^(\d{5})(?:-\d{4})?$/);
    if (zipExact) return searchZip(query, zipExact[1]);

    if (/^\d{3,4}$/.test(query)) return searchZipPrefix(query);

    if (query.length < 2) {
      return emptyResult(query, 'hint', 'Keep typing a ZIP code, city, or state.');
    }

    const comma = query.lastIndexOf(',');
    if (comma !== -1) {
      const city = query.slice(0, comma).trim();
      const state = resolveState(query.slice(comma + 1));
      if (state && city) return searchCityState(query, city, state.abbr);
    }

    const state = resolveState(query);
    if (state) return searchState(query, state);

    const normalized = normalizePlace(query);
    const peeled = peelCityState(normalized);
    if (peeled) return searchCityState(query, peeled.city, peeled.state);

    return searchCityOrName(query, normalized);
  }

  function nearestTo(lat: number, lon: number, limit = 8): CourseSearchResult {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return emptyResult('', 'none', 'That location could not be used.');
    }
    const ranked: SearchHit[] = courses
      .map((course) => ({
        ...course,
        miles: Math.round(distanceMiles(lat, lon, course.lat, course.lon) * 10) / 10,
      }))
      .sort((a, b) => (a.miles ?? 0) - (b.miles ?? 0) || a.name.localeCompare(b.name));
    return {
      query: '',
      kind: 'nearby',
      label: 'Nearest golf courses',
      total: ranked.length,
      results: ranked.slice(0, limit),
    };
  }

  return { search, nearest: nearestTo };
}
