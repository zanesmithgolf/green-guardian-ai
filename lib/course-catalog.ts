import { readFileSync } from 'fs';
import path from 'path';
import { createCourseIndex, type Course, type ZipPlace } from './course-search';

type CourseIndex = ReturnType<typeof createCourseIndex>;

let cached: CourseIndex | null = null;

export function getCourseIndex(): CourseIndex {
  if (!cached) {
    const directory = path.join(process.cwd(), 'data');
    const courses = JSON.parse(readFileSync(path.join(directory, 'courses.json'), 'utf8')) as Course[];
    const zips = JSON.parse(readFileSync(path.join(directory, 'zips.json'), 'utf8')) as Record<string, ZipPlace>;
    cached = createCourseIndex(courses, zips);
  }
  return cached;
}
