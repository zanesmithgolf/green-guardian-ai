import { readFileSync } from 'fs';
import path from 'path';
import assert from 'node:assert/strict';
import { createCourseIndex, type Course, type ZipPlace } from './course-search.ts';

const directory = path.join(process.cwd(), 'data');
const courses = JSON.parse(readFileSync(path.join(directory, 'courses.json'), 'utf8')) as Course[];
const zips = JSON.parse(readFileSync(path.join(directory, 'zips.json'), 'utf8')) as Record<string, ZipPlace>;
const index = createCourseIndex(courses, zips);

function names(query: string): string[] {
  return index.search(query).results.map((course) => course.name);
}

const zip = index.search('30517');
assert.equal(zip.kind, 'zip');
assert.ok(zip.total >= 4, `expected Braselton courses, got ${zip.total}`);
assert.ok(names('30517').some((name) => name.includes('Chateau Elan')));
assert.ok(zip.results.every((course) => course.zip === '30517'));
assert.ok(zip.results.every((course) => course.state === 'GA'));

const zipPlus4 = index.search('30517-1234');
assert.equal(zipPlus4.kind, 'zip');
assert.deepEqual(
  zipPlus4.results.map((course) => course.id),
  zip.results.map((course) => course.id),
);

const city = index.search('Braselton');
assert.ok(city.results.some((course) => course.city === 'Braselton' && course.state === 'GA'));
assert.ok(city.results.some((course) => course.name.includes('Chateau Elan')));

const cityState = index.search('Braselton, GA');
assert.equal(cityState.kind, 'city_state');
assert.ok(cityState.results.every((course) => course.state === 'GA'));
assert.ok(cityState.results.some((course) => course.city === 'Braselton'));

const spaced = index.search('braselton georgia');
assert.ok(spaced.results.some((course) => course.city === 'Braselton' && course.state === 'GA'));

for (const query of ['Georgia', 'georgia', 'GA', 'ga']) {
  const state = index.search(query);
  assert.equal(state.kind, 'state', query);
  assert.ok(state.total > 25, `${query} total ${state.total}`);
  assert.equal(state.results.length, 25);
  assert.ok(state.results.every((course) => course.state === 'GA'), query);
}

const washington = index.search('Washington');
assert.equal(washington.kind, 'state');
assert.ok(washington.results.every((course) => course.state === 'WA'));

const washingtonPa = index.search('Washington, PA');
assert.ok(washingtonPa.results.every((course) => course.state === 'PA'));
assert.notEqual(washingtonPa.kind, 'state');

assert.equal(index.search('').kind, 'empty');
assert.equal(index.search('3').kind, 'hint');
assert.equal(index.search('zzzznotaplace').kind, 'none');
assert.equal(index.search('zzzznotaplace').results.length, 0);
assert.equal(index.search('99999').kind, 'none');
assert.equal(index.search('99999').results.length, 0);

const brickyard = index.search('Ditches Waters Brickyard').results.find((course) =>
  course.name.startsWith('Ditches Waters'),
);
assert.ok(brickyard, 'expected Ditches Waters at Brickyard Plantation');
assert.equal(brickyard.city, 'Leslie');
assert.equal(brickyard.state, 'GA');
assert.equal(/^\d{5}$/.test(brickyard.city), false);

const alpharetta = index.search('30004');
assert.equal(alpharetta.kind, 'zip');
assert.ok(alpharetta.results.some((course) => course.city === 'Alpharetta'));

const prefix = index.search('3051');
assert.equal(prefix.kind, 'zip_prefix');
assert.ok(prefix.results.every((course) => course.zip.startsWith('3051')));

const courseZips = new Set(courses.map((course) => course.zip).filter(Boolean));
const courseCities = new Set(courses.map((course) => `${course.city.toLowerCase()}|${course.state}`));
const cityFallbackZip = Object.entries(zips).find(([zipCode, place]) => {
  return !courseZips.has(zipCode) && courseCities.has(`${place.city.toLowerCase()}|${place.state}`);
});
assert.ok(cityFallbackZip, 'expected a ZIP whose city has courses');
const [fallbackZip, fallbackPlace] = cityFallbackZip;
const fallback = index.search(fallbackZip);
assert.ok(fallback.results.length > 0, fallbackZip);
assert.ok(
  fallback.results.every((course) => course.city.toLowerCase() === fallbackPlace.city.toLowerCase()),
  `${fallbackZip} -> ${fallback.results.map((course) => course.city).join(', ')}`,
);

console.log('course search tests passed');
console.log({
  zip30517: zip.total,
  braselton: city.total,
  georgia: index.search('Georgia').total,
  fallbackZip,
  fallbackCity: fallbackPlace.city,
});
