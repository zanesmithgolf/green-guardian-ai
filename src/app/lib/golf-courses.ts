import {
  createCourseIndex,
  type Course,
  type CourseSearchResult,
  type ZipPlace,
} from "../../../lib/course-search.ts";

export type CoursePick = {
  id: string;
  name: string;
  city: string;
  state: string;
  zip: string;
  lat: number;
  lon: number;
  /** Saved on the course so weather uses this point. */
  label: string;
  place: string;
};

export type CourseSearch = {
  query: string;
  kind: CourseSearchResult["kind"];
  label: string;
  total: number;
  results: CoursePick[];
};

let indexPromise: Promise<ReturnType<typeof createCourseIndex>> | null = null;

function loadIndex() {
  if (!indexPromise) {
    indexPromise = Promise.all([
      import("../../../data/courses.json"),
      import("../../../data/zips.json"),
    ]).then(([courseModule, zipModule]) => {
      const courses = courseModule.default as Course[];
      const zips = zipModule.default as Record<string, ZipPlace>;
      return createCourseIndex(courses, zips);
    });
  }
  return indexPromise;
}

export async function searchGolfCourses(query: string): Promise<CourseSearch> {
  const index = await loadIndex();
  const found = index.search(query);
  return {
    query: found.query,
    kind: found.kind,
    label: found.label,
    total: found.total,
    results: found.results.map((course) => ({
      id: course.id,
      name: course.name,
      city: course.city,
      state: course.state,
      zip: course.zip,
      lat: course.lat,
      lon: course.lon,
      place: `${course.city}, ${course.state}${course.zip ? ` ${course.zip}` : ""}`,
      label: `${course.name} · ${course.city}, ${course.state}${course.zip ? ` ${course.zip}` : ""}`,
    })),
  };
}
