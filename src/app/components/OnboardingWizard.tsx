import React, { useState, useEffect } from "react";
import {
  Leaf, ChevronRight, ChevronLeft, Check, Users,
  Gauge, Scissors, RotateCcw, Sprout, MapPin, Search, Loader2, AlertCircle
} from "lucide-react";
import { StoredAccount, CourseLocation } from "../lib/storage";
import { GrassConfig, CourseSettings, StaffMember } from "../App";
import { searchGolfCourses } from "../lib/golf-courses";

interface GeoResult {
  id: string;
  lat: number;
  lon: number;
  label: string;
  name: string;
  place: string;
}

async function findCourses(query: string): Promise<{ results: GeoResult[]; message: string }> {
  const found = await searchGolfCourses(query);
  return {
    message: found.label,
    results: found.results.map((course) => ({
      id: course.id,
      lat: course.lat,
      lon: course.lon,
      label: course.label,
      name: course.name,
      place: course.place,
    })),
  };
}

const GRASS_TYPES = [
  "Pencross Bent Grass", "A-1 Bent Grass", "007 Bent Grass", "Penn A-4 Bent Grass",
  "Tifway 419 Bermuda", "TifEagle Bermuda", "Celebration Bermuda", "Latitude 36 Bermuda",
  "Zoysia — Zenith", "Zoysia — Zeon", "Empire Zoysia",
  "Kentucky Bluegrass", "Perennial Ryegrass", "Tall Fescue — Rebel IV", "Fine Fescue",
  "Paspalum SeaDwarf", "Overseeded Rye", "Bermuda / Overseeded Rye",
];

const AREAS = ["Greens", "Fairways", "Rough", "Tees", "Surrounds"] as const;

interface OnboardingResult {
  grassConfig?: GrassConfig[];
  annualBudget?: number;
  courseSettings?: Partial<CourseSettings>;
  staff?: StaffMember[];
  location?: CourseLocation;
}

interface Props {
  account: StoredAccount;
  onComplete: (result: OnboardingResult) => void;
}

interface FacilityInfo {
  holes: 9 | 18 | 27 | 36;
  courseType: "private" | "semi-private" | "public" | "resort" | "municipal";
  playVolume: CourseSettings["playVolume"];
  numStaff: number;
}

interface StaffEntry {
  name: string;
  role: string;
  email: string;
}

const STEP_LABELS = ["Facility", "Grass Types", "Standards", "Staff", "Done"];

export function OnboardingWizard({ account, onComplete }: Props) {
  const [step, setStep] = useState(0);

  // Step 0: Facility info
  const [facility, setFacility] = useState<FacilityInfo>({
    holes: 18, courseType: "private", playVolume: "medium", numStaff: 4,
  });

  // Location / geocoding
  const [locationHint, setLocationHint] = useState(""); // city, state or zip
  const [geoResults, setGeoResults] = useState<GeoResult[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<CourseLocation | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState("");

  // Auto-geocode the course name as soon as the wizard opens
  useEffect(() => {
    let cancelled = false;
    const autoGeocode = async () => {
      setGeoLoading(true);
      const found = await findCourses(account.course);
      if (cancelled) return;
      setGeoLoading(false);
      if (found.results.length > 0) setGeoResults(found.results);
    };
    autoGeocode();
    return () => { cancelled = true; };
  }, [account.course]);

  useEffect(() => {
    const trimmed = locationHint.trim();
    if (trimmed.length < 2 && !/^\d{3,}$/.test(trimmed)) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setGeoLoading(true);
      setGeoError("");
      const found = await findCourses(trimmed);
      if (cancelled) return;
      setGeoLoading(false);
      setGeoResults(found.results);
      setGeoError(found.results.length === 0 ? found.message : "");
      setSelectedLocation(prev => (prev && found.results.some(result => result.lat === prev.lat && result.lon === prev.lon && result.label === prev.label) ? prev : null));
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [locationHint]);

  const runGeocode = async () => {
    if (!locationHint.trim()) { setGeoError("Enter a ZIP code, city, or state to find your course."); return; }
    setGeoLoading(true); setGeoError("");
    const found = await findCourses(locationHint.trim());
    setGeoLoading(false);
    setGeoResults(found.results);
    if (found.results.length === 0) setGeoError(found.message);
    setSelectedLocation(prev => (prev && found.results.some(result => result.lat === prev.lat && result.lon === prev.lon && result.label === prev.label) ? prev : null));
  };

  // Step 1: Grass types
  const [grassMap, setGrassMap] = useState<Record<string, string>>({
    Greens: "Pencross Bent Grass",
    Fairways: "Tifway 419 Bermuda",
    Rough: "Tall Fescue — Rebel IV",
    Tees: "Tifway 419 Bermuda",
    Surrounds: "Pencross Bent Grass",
  });

  // Step 2: Maintenance standards
  const [budget, setBudget] = useState("");
  const [targetStimp, setTargetStimp] = useState(10.5);
  const [mowHeight, setMowHeight] = useState(7);
  const [rolling, setRolling] = useState<CourseSettings["rollingFrequency"]>("every-other");
  const [soilType, setSoilType] = useState<CourseSettings["soilType"]>("sandy-loam");
  const [climateZone, setClimateZone] = useState<CourseSettings["climateZone"]>("transition");

  // Step 3: Staff
  const [staffEntries, setStaffEntries] = useState<StaffEntry[]>([
    { name: "", role: "Assistant Superintendent", email: "" },
  ]);

  const updateStaff = (i: number, field: keyof StaffEntry, val: string) =>
    setStaffEntries(prev => prev.map((s, idx) => idx === i ? { ...s, [field]: val } : s));

  const addStaff = () => setStaffEntries(prev => [...prev, { name: "", role: "Equipment Operator", email: "" }]);
  const removeStaff = (i: number) => setStaffEntries(prev => prev.filter((_, idx) => idx !== i));

  const next = () => setStep(s => Math.min(s + 1, 4));
  const back = () => setStep(s => Math.max(s - 1, 0));

  const finish = () => {
    const grassConfig: GrassConfig[] = AREAS.map(area => ({
      area, grassType: grassMap[area] ?? "Pencross Bent Grass", notes: "",
    }));

    const colors = ["#2980b9", "#8e44ad", "#b5870c", "#c0392b", "#16a34a", "#555"];
    const staff: StaffMember[] = staffEntries
      .filter(s => s.name.trim())
      .map((s, i) => ({
        id: `staff-new-${i}`,
        name: s.name.trim(),
        role: s.role,
        email: s.email.trim(),
        access: "staff" as const,
        color: colors[i % colors.length],
      }));

    onComplete({
      grassConfig,
      annualBudget: budget ? parseFloat(budget.replace(/,/g, "")) || 0 : 0,
      courseSettings: {
        targetStimp,
        playVolume: facility.playVolume,
        mowingHeightGreens: mowHeight,
        rollingFrequency: rolling,
        soilType,
        climateZone,
      },
      staff,
      location: selectedLocation ?? undefined,
    });
  };

  const pct = ((step + 1) / STEP_LABELS.length) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)" }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="p-6 border-b border-slate-100">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "#228B22" }}>
              <Leaf size={18} className="text-white" />
            </div>
            <div>
              <div className="font-bold text-slate-900" style={{ fontFamily: "'Libre Baskerville', serif" }}>
                Welcome, {account.name.split(" ")[0]}!
              </div>
              <div className="text-xs text-slate-500">Let's set up {account.course}</div>
            </div>
          </div>

          {/* Progress */}
          <div className="flex gap-1 mb-2">
            {STEP_LABELS.map((label, i) => (
              <div key={label} className="flex-1 text-center">
                <div className="h-1.5 rounded-full mb-1" style={{ background: i <= step ? "#228B22" : "#e2e8f0" }} />
                <div className="text-[9px] font-medium" style={{ color: i <= step ? "#228B22" : "#94a3b8" }}>{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">

          {/* ── Step 0: Facility ── */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <MapPin size={15} style={{ color: "#228B22" }} />
                  <h3 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Tell us about your facility</h3>
                </div>
                <p className="text-sm text-slate-500">This helps us tailor your maintenance schedule, live weather, and agronomic recommendations to your exact location.</p>
              </div>

              {/* Location search — used for weather API coordinates */}
              <div className="p-4 rounded-xl border-2" style={{ borderColor: selectedLocation ? "#228B22" : "#e2e8f0", background: selectedLocation ? "#f0fdf4" : "#f8fafc" }}>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide block mb-2">
                  <MapPin size={10} className="inline mr-1" />Course Location (City, State or Zip)
                </label>
                <p className="text-xs text-slate-400 mb-2">Used to pull live weather, NWS alerts, and soil temperature for <strong>{account.course}</strong>.</p>
                <div className="flex gap-2">
                  <input
                    value={locationHint}
                    onChange={e => { setLocationHint(e.target.value); setGeoError(""); }}
                    onKeyDown={e => e.key === "Enter" && runGeocode()}
                    placeholder="e.g. Braselton, GA or 30517"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-label="Search golf courses by ZIP code, city, or state"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200"
                  />
                  <button onClick={runGeocode} disabled={geoLoading}
                    className="px-3 py-2 rounded-lg text-sm font-semibold text-white flex items-center gap-1.5 transition-opacity hover:opacity-90"
                    style={{ background: "#228B22" }}>
                    {geoLoading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                    Find
                  </button>
                </div>

                {geoError && (
                  <div className="flex items-center gap-1.5 mt-2 text-xs" style={{ color: "#dc2626" }}>
                    <AlertCircle size={11} /> {geoError}
                  </div>
                )}

                {/* Results list */}
                {geoResults.length > 0 && (
                  <div className="mt-2 space-y-1 max-h-48 overflow-y-auto">
                    {geoResults.map((r) => (
                      <button key={r.id} type="button" onClick={() => setSelectedLocation(r)}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs border transition-all"
                        style={selectedLocation?.lat === r.lat && selectedLocation?.lon === r.lon
                          ? { background: "#228B22", color: "white", borderColor: "#228B22" }
                          : { background: "white", borderColor: "#e2e8f0", color: "#374151" }}>
                        <div className="font-semibold">{r.name}</div>
                        <div className="opacity-70">{r.place}</div>
                      </button>
                    ))}
                  </div>
                )}

                {geoResults.length > 0 && !selectedLocation && (
                  <p className="text-xs text-slate-500 mt-2">Click a course to select it. A search does not pick one automatically.</p>
                )}

                {selectedLocation && (
                  <div className="flex items-center gap-2 mt-2 text-xs font-medium" style={{ color: "#228B22" }}>
                    <Check size={12} /> Weather data will use: <strong>{selectedLocation.label}</strong>
                    <span className="font-mono opacity-60">({selectedLocation.lat.toFixed(3)}, {selectedLocation.lon.toFixed(3)})</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Number of Holes</label>
                  <div className="flex gap-1 mt-1">
                    {([9, 18, 27, 36] as const).map(h => (
                      <button key={h} onClick={() => setFacility(f => ({ ...f, holes: h }))}
                        className="flex-1 py-2 rounded-lg text-sm font-semibold border transition-all"
                        style={facility.holes === h ? { background: "#228B22", color: "white", borderColor: "#228B22" } : { borderColor: "#e2e8f0", color: "#64748b" }}>
                        {h}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Course Type</label>
                  <select value={facility.courseType} onChange={e => setFacility(f => ({ ...f, courseType: e.target.value as any }))}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200">
                    <option value="private">Private</option>
                    <option value="semi-private">Semi-Private</option>
                    <option value="public">Public</option>
                    <option value="resort">Resort</option>
                    <option value="municipal">Municipal</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Typical Daily Play Volume</label>
                <div className="grid grid-cols-4 gap-2 mt-1">
                  {([
                    { val: "low", label: "Low", sub: "< 100 rds" },
                    { val: "medium", label: "Medium", sub: "100–200" },
                    { val: "high", label: "High", sub: "200–350" },
                    { val: "tournament", label: "Event", sub: "Tournament" },
                  ] as const).map(({ val, label, sub }) => (
                    <button key={val} onClick={() => setFacility(f => ({ ...f, playVolume: val }))}
                      className="p-2 rounded-xl border text-center text-xs transition-all"
                      style={facility.playVolume === val ? { background: "#228B22", color: "white", borderColor: "#228B22" } : { borderColor: "#e2e8f0", color: "#64748b" }}>
                      <div className="font-semibold">{label}</div>
                      <div className="opacity-70 mt-0.5">{sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Maintenance Staff Size (approx.)</label>
                <div className="flex items-center gap-3 mt-1">
                  <input type="range" min={1} max={20} value={facility.numStaff}
                    onChange={e => setFacility(f => ({ ...f, numStaff: +e.target.value }))}
                    className="flex-1" style={{ accentColor: "#228B22" }} />
                  <span className="w-8 text-center font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: "#228B22" }}>
                    {facility.numStaff}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ── Step 1: Grass Types ── */}
          {step === 1 && (
            <div className="space-y-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Sprout size={15} style={{ color: "#228B22" }} />
                  <h3 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Grass types by area</h3>
                </div>
                <p className="text-sm text-slate-500">Recommendations, chemical prescriptions, and aerification intervals all adjust based on your turf species.</p>
              </div>
              {AREAS.map(area => (
                <div key={area}>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{area}</label>
                  <select value={grassMap[area]} onChange={e => setGrassMap(m => ({ ...m, [area]: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200">
                    {GRASS_TYPES.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* ── Step 2: Maintenance Standards ── */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Gauge size={15} style={{ color: "#228B22" }} />
                  <h3 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Maintenance standards</h3>
                </div>
                <p className="text-sm text-slate-500">Set your performance targets. You can always change these later in Settings.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Climate Zone</label>
                  <select value={climateZone} onChange={e => setClimateZone(e.target.value as CourseSettings["climateZone"])}
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-slate-200 text-sm">
                    <option value="cool-humid">Cool / Humid</option>
                    <option value="cool-arid">Cool / Arid</option>
                    <option value="transition">Transition</option>
                    <option value="warm-humid">Warm / Humid</option>
                    <option value="warm-arid">Warm / Arid</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Primary Soil</label>
                  <select value={soilType} onChange={e => setSoilType(e.target.value as CourseSettings["soilType"])}
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-slate-200 text-sm">
                    <option value="sand">Sand</option>
                    <option value="sandy-loam">Sandy Loam</option>
                    <option value="loam">Loam</option>
                    <option value="clay">Clay</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Annual Maintenance Budget</label>
                <div className="relative mt-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
                  <input value={budget} onChange={e => setBudget(e.target.value)} placeholder="180,000"
                    className="w-full pl-7 pr-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200" />
                </div>
                <p className="text-xs text-slate-400 mt-1">Leave blank to set later. You can track expenses in the Budget section.</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Target Stimpmeter Reading</label>
                  <span className="font-bold tabular-nums text-sm" style={{ fontFamily: "'DM Mono', monospace", color: "#228B22" }}>{targetStimp}</span>
                </div>
                <input type="range" min="8" max="13" step="0.5" value={targetStimp}
                  onChange={e => setTargetStimp(parseFloat(e.target.value))}
                  className="w-full" style={{ accentColor: "#228B22" }} />
                <div className="flex justify-between text-xs text-slate-400 mt-0.5">
                  <span>8.0 — Member play</span><span>10.5 — Standard</span><span>13.0 — Tour</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1">
                    <Scissors size={11} /> Greens Mowing Height
                  </label>
                  <span className="font-bold tabular-nums text-sm" style={{ fontFamily: "'DM Mono', monospace", color: "#228B22" }}>{mowHeight}/32"</span>
                </div>
                <input type="range" min="4" max="8" step="1" value={mowHeight}
                  onChange={e => setMowHeight(parseInt(e.target.value))}
                  className="w-full" style={{ accentColor: "#228B22" }} />
                <div className="flex justify-between text-xs text-slate-400 mt-0.5">
                  <span>4/32" — very fast</span><span>6/32"</span><span>8/32" — slower</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1 mb-2">
                  <RotateCcw size={11} /> Rolling Frequency
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { val: "3x-week", label: "Three Times Weekly", bonus: "+0.25 Stimp" },
                    { val: "every-other", label: "Every Other Day", bonus: "+0.5" },
                    { val: "daily", label: "Daily", bonus: "+1.0" },
                  ] as const).map(({ val, label, bonus }) => (
                    <button key={val} onClick={() => setRolling(val)}
                      className="p-2.5 rounded-xl border text-center text-xs transition-all"
                      style={rolling === val ? { background: "#228B22", color: "white", borderColor: "#228B22" } : { borderColor: "#e2e8f0", color: "#64748b" }}>
                      <div className="font-semibold">{label}</div>
                      <div className="opacity-70 mt-0.5">{bonus}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Step 3: Staff ── */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Users size={15} style={{ color: "#228B22" }} />
                  <h3 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Add your crew</h3>
                </div>
                <p className="text-sm text-slate-500">Add staff now so you can assign tasks right away. You can add or remove crew members later in the Staff section.</p>
              </div>

              <div className="space-y-3">
                {staffEntries.map((s, i) => (
                  <div key={i} className="p-3 rounded-xl border border-slate-100 bg-slate-50 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">Staff Member {i + 1}</span>
                      {staffEntries.length > 1 && (
                        <button onClick={() => removeStaff(i)} className="text-xs text-red-400 hover:text-red-600">Remove</button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input value={s.name} onChange={e => updateStaff(i, "name", e.target.value)}
                        placeholder="Full name"
                        className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200" />
                      <select value={s.role} onChange={e => updateStaff(i, "role", e.target.value)}
                        className="px-2 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none">
                        {["Assistant Superintendent", "Equipment Operator", "Spray Technician", "Irrigation Tech", "Groundskeeper", "Crew Lead"].map(r => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                    <input value={s.email} onChange={e => updateStaff(i, "email", e.target.value)}
                      placeholder="Email (optional)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200" />
                  </div>
                ))}
              </div>

              <button onClick={addStaff}
                className="w-full py-2 rounded-xl border-2 border-dashed text-sm font-medium transition-colors hover:bg-green-50"
                style={{ borderColor: "#228B2240", color: "#228B22" }}>
                + Add Another Staff Member
              </button>
              <p className="text-xs text-slate-400 text-center">You can skip this step and add staff later.</p>
            </div>
          )}

          {/* ── Step 4: Done ── */}
          {step === 4 && (
            <div className="text-center py-4 space-y-4">
              <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto" style={{ background: "#f0fdf4" }}>
                <Check size={32} style={{ color: "#228B22" }} />
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900 mb-2" style={{ fontFamily: "'Libre Baskerville', serif" }}>
                  You're all set, {account.name.split(" ")[0]}!
                </h3>
                <p className="text-slate-500 text-sm leading-relaxed">
                  {account.course} is configured. Your recommendations will now be tailored to your grass types, Stimp target, and play volume.
                </p>
              </div>
              <div className="text-left space-y-1.5 p-4 rounded-xl" style={{ background: "#f8fafc" }}>
                {[
                  `${facility.holes}-hole ${facility.courseType} course`,
                  selectedLocation ? `Weather location: ${selectedLocation.label}` : "Weather location: not set — using default",
                  `Greens: ${grassMap.Greens}`,
                  `Fairways: ${grassMap.Fairways}`,
                  `Target Stimp: ${targetStimp}`,
                  `Climate / soil: ${climateZone?.replace("-", " ")} · ${soilType?.replace("-", " ")}`,
                  `Budget: ${budget ? `$${parseFloat(budget.replace(/,/g,"")).toLocaleString()}` : "Not set — add in Settings"}`,
                  `Staff added: ${staffEntries.filter(s => s.name.trim()).length}`,
                ].map(item => (
                  <div key={item} className="flex items-center gap-2 text-sm text-slate-600">
                    <Check size={12} style={{ color: "#228B22" }} className="flex-shrink-0" />
                    {item}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex items-center justify-between">
          {step > 0
            ? <button onClick={back} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 transition-colors">
                <ChevronLeft size={15} /> Back
              </button>
            : <div />}

          {step < 3 ? (
            <button onClick={next}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: "#228B22" }}>
              Continue <ChevronRight size={15} />
            </button>
          ) : step === 3 ? (
            <button onClick={next}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: "#228B22" }}>
              Finish Setup <ChevronRight size={15} />
            </button>
          ) : (
            <button onClick={finish}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: "#228B22" }}>
              Enter Dashboard <ChevronRight size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
