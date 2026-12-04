'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { courseHref, type CourseSearchResult, type SearchHit } from '@/lib/course-search';

type LocationSearchProps = {
  variant: 'hero' | 'header';
  initialQuery?: string;
};

const EMPTY_RESULT: CourseSearchResult = {
  query: '',
  kind: 'empty',
  label: 'Enter a ZIP code, city, or state.',
  total: 0,
  results: [],
};

export default function LocationSearch({ variant, initialQuery = '' }: LocationSearchProps) {
  const router = useRouter();
  const inputId = useId();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const skipNextQuery = useRef(false);
  const [query, setQuery] = useState(initialQuery);
  const [data, setData] = useState<CourseSearchResult>(EMPTY_RESULT);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(Boolean(initialQuery.trim()));
  const [error, setError] = useState<string | null>(null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [open, setOpen] = useState(variant === 'hero');

  useEffect(() => {
    if (skipNextQuery.current) {
      skipNextQuery.current = false;
      return;
    }

    const trimmed = query.trim();
    if (!trimmed) {
      setData(EMPTY_RESULT);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/courses?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Search failed (${response.status})`);
        const body = (await response.json()) as CourseSearchResult;
        setData(body);
        setSelectedIndex(0);
        setOpen(true);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? 'Search is unavailable right now. Try again.' : 'Search failed.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const selected = data.results[selectedIndex];
    if (!selected) return;
    document.getElementById(`${listId}-${selected.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex, data.results, listId]);

  useEffect(() => {
    if (variant !== 'header') return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [variant]);

  const selected = data.results[selectedIndex] ?? null;
  const showList = Boolean(open && (loading || error || query.trim().length > 0 || data.kind === 'nearby'));

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && data.results.length) {
      event.preventDefault();
      setOpen(true);
      setSelectedIndex((index) => Math.min(data.results.length - 1, index + 1));
      return;
    }
    if (event.key === 'ArrowUp' && data.results.length) {
      event.preventDefault();
      setOpen(true);
      setSelectedIndex((index) => Math.max(0, index - 1));
      return;
    }
    if (event.key === 'Enter' && selected) {
      event.preventDefault();
      router.push(courseHref(selected));
      return;
    }
    if (event.key === 'Escape') setOpen(false);
  }

  function useMyLocation() {
    setGeoMessage(null);
    if (!navigator.geolocation) {
      setGeoMessage('Location is not available in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const response = await fetch(
            `/api/courses?lat=${position.coords.latitude}&lon=${position.coords.longitude}`,
          );
          if (!response.ok) throw new Error('Nearby search failed');
          const body = (await response.json()) as CourseSearchResult;
          skipNextQuery.current = true;
          setQuery('');
          setData(body);
          setSelectedIndex(0);
          setOpen(true);
          setError(null);
        } catch {
          setGeoMessage('Could not find courses near your location.');
        }
      },
      (err) => {
        setGeoMessage(err.message || 'Unable to get your location.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  const inputClass =
    variant === 'hero'
      ? 'w-full px-5 py-4 border border-gray-200 rounded-2xl bg-white text-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-primary'
      : 'w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-[#228B22] outline-none focus:bg-white';

  const results = (
    <div
      className={
        variant === 'header'
          ? 'absolute right-0 top-full z-30 mt-2 w-full rounded-2xl border border-slate-200 bg-white p-3 shadow-xl md:w-[24rem]'
          : 'mt-4'
      }
    >
      {loading && data.results.length === 0 && (
        <p className="text-sm text-gray-500" role="status">
          Searching courses…
        </p>
      )}
      {error && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
          {error}
        </p>
      )}
      {!error && data.results.length > 0 && (
        <p className="mb-2 text-sm text-gray-500" role="status">
          {data.label}
        </p>
      )}
      {!error && data.results.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Golf courses"
          className="max-h-96 overflow-y-auto divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-white"
        >
          {data.results.map((course, index) => (
            <li key={course.id} role="presentation">
              <Link
                id={`${listId}-${course.id}`}
                role="option"
                aria-selected={index === selectedIndex}
                href={courseHref(course)}
                onMouseEnter={() => setSelectedIndex(index)}
                className={`flex items-center justify-between gap-3 px-4 py-3 text-left ${
                  index === selectedIndex ? 'bg-[#F8FAF5]' : 'bg-white'
                }`}
              >
                <CourseLine course={course} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!loading && !error && data.results.length === 0 && (data.kind === 'none' || data.kind === 'hint') && (
        <div className="rounded-2xl border border-gray-100 bg-gray-50 px-4 py-4 text-sm text-gray-600" role="status">
          {data.label}
        </div>
      )}
    </div>
  );

  return (
    <div ref={rootRef} className={variant === 'header' ? 'relative w-full md:w-80' : 'space-y-6'}>
      {variant === 'hero' ? (
        <div>
          <label htmlFor={inputId} className="mb-2 block text-sm font-medium text-gray-600">
            Location
          </label>
          <input
            id={inputId}
            name="location"
            type="text"
            role="combobox"
            aria-expanded={showList && data.results.length > 0 ? true : false}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={selected ? `${listId}-${selected.id}` : undefined}
            value={query}
            placeholder="ZIP, city, or state"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
              setGeoMessage(null);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            className={inputClass}
          />
          {showList && results}
        </div>
      ) : (
        <>
          <label htmlFor={inputId} className="sr-only">
            Search by ZIP code, city, or state
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
            id={inputId}
            name="location"
            type="text"
            role="combobox"
            aria-expanded={open && data.results.length > 0 ? true : false}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={selected ? `${listId}-${selected.id}` : undefined}
            value={query}
            placeholder="ZIP, city, or state"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            className={inputClass}
          />
          </div>
          {showList && results}
        </>
      )}

      {variant === 'hero' && (
        <>
          {selected ? (
            <Link
              href={courseHref(selected)}
              className="block w-full bg-primary hover:bg-[#1e6b1e] transition-colors text-white font-semibold py-4 rounded-2xl text-lg shadow-lg shadow-green-900/20 text-center"
            >
              Get Turf Insights
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="block w-full bg-primary text-white font-semibold py-4 rounded-2xl text-lg shadow-lg shadow-green-900/20 text-center opacity-50 cursor-not-allowed"
            >
              Get Turf Insights
            </button>
          )}
          <div className="text-center">
            <button
              type="button"
              onClick={useMyLocation}
              className="text-sm text-primary hover:underline inline-flex items-center gap-2"
            >
              📍 Use my current location
            </button>
            {geoMessage && <p className="mt-2 text-sm text-amber-800">{geoMessage}</p>}
          </div>
        </>
      )}
    </div>
  );
}

function CourseLine({ course }: { course: SearchHit }) {
  const place = [course.city, course.state].filter(Boolean).join(', ');
  const zip = course.zip ? ` ${course.zip}` : '';
  const miles = typeof course.miles === 'number' ? ` · ${course.miles} mi` : '';
  return (
    <>
      <span className="min-w-0">
        <span className="block font-semibold text-gray-900 break-words">{course.name}</span>
        <span className="block text-sm text-gray-500">
          {place}
          {zip}
          {miles}
        </span>
      </span>
      <span className="shrink-0 text-sm font-semibold text-primary">View</span>
    </>
  );
}
