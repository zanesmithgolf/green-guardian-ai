import React, { useState, useEffect, createContext, useContext, useRef } from "react";
import { loadUserData, saveUserData, seedHalIfNeeded, StoredAccount, CourseLocation, DEFAULT_LOCATION, UNSET_LOCATION } from "./lib/storage";
import { pullCloudDocuments, pushCloudDocuments, restoreCloudSession, signOutCloud } from "./lib/session";
import { planDocumentSync, readStoredDocuments, type UserDocuments } from "./lib/user-documents";
import { normalizeDocumentValue, normalizeUserDocuments } from "./lib/normalize-documents";
import { PageErrorBoundary } from "./components/PageErrorBoundary";
import { migrateGrassConfig } from "./lib/turfgrass";
import { useWeather, WeatherDataWithRefresh } from "./hooks/useWeather";
import {
  LayoutDashboard, CalendarDays, CloudSun, Sparkles, FlaskConical,
  Users, FileText, Settings, X, Menu,
  ClipboardList, Play, BookOpen, Plus, Gauge, Droplets, StickyNote, LogOut,
} from "lucide-react";
import { DashboardPage } from "./pages/DashboardPage";
import { CalendarPage } from "./pages/CalendarPage";
import { WeatherPage } from "./pages/WeatherPage";
import { RecommendationsPage } from "./pages/RecommendationsPage";
import { WeeklyPlanPage } from "./pages/WeeklyPlanPage";
import { ChemicalsPage } from "./pages/ChemicalsPage";
import { StaffPage } from "./pages/StaffPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { NotesPage } from "./pages/NotesPage";
import { LandingPage } from "./pages/LandingPage";
import { AuthPage } from "./pages/AuthPage";
import { GuidedDemoPage } from "./pages/GuidedDemoPage";
import { StaffDailyView } from "./pages/StaffDailyView";
import { WalkthroughTour, TourHelpButton } from "./components/WalkthroughTour";
import { OnboardingWizard } from "./components/OnboardingWizard";
import { Toaster, toast } from "sonner";
import { demoDate } from "./utils/dates";

type AppView = "landing" | "login" | "signup" | "app" | "demo";

export type Page =
  | "dashboard" | "calendar" | "weather" | "recommendations"
  | "weeklyplan" | "demo" | "chemicals" | "staff" | "reports"
  | "settings" | "notes";

// ── Core data types ───────────────────────────────────────────────────────────

export interface CourseSettings {
  targetStimp: number;
  playVolume: "low" | "medium" | "high" | "tournament";
  mowingHeightGreens: number; // in 32nds of an inch
  rollingFrequency: "daily" | "every-other" | "3x-week" | "as-needed";
  soilType?: "sand" | "sandy-loam" | "loam" | "clay";
  climateZone?: "cool-humid" | "cool-arid" | "transition" | "warm-humid" | "warm-arid";
}

export interface Task {
  id: string;
  title: string;
  date: string;
  type: "daily" | "weekly" | "seasonal" | "chemical" | "special";
  area: "greens" | "fairways" | "rough" | "tees" | "bunkers" | "all";
  assignedTo: string[];
  status: "pending" | "in-progress" | "completed";
  notes: string;
  priority: "low" | "medium" | "high";
  recurrence?: "none" | "daily" | "weekly" | "biweekly" | "monthly";
  maintenanceType?: "mowing" | "aerification" | "verticutting" | "chemical" | "fertilizer" | "irrigation" | "other";
}

export interface Notice {
  id: string;
  text: string;
  type: "cart" | "general" | "warning";
  active: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  email: string;
  access: "admin" | "staff";
  color: string;
}

export interface Prescription {
  id: string;
  problem: string;
  area: string;
  product: string;
  rate: string;
  timing: string;
  method: string;
  createdAt: string;
  status: "active" | "completed";
  intervalDays?: number;
  reasoning?: string;
}

export interface ChemicalApplication {
  id: string;
  prescriptionId?: string;
  date: string;
  location: string;
  product: string;
  rate: string;
  applicator: string;
  notes: string;
}

export interface BudgetEntry {
  id: string;
  category: string;
  description: string;
  amount: number;
  date: string;
}

export interface GrassConfig {
  area: string;
  grassType: string;
  notes: string;
}

export interface CourseEvent {
  id: string;
  title: string;
  date: string;
  golferCount: number;
  type: "event" | "tournament" | "outing" | "league";
  notes: string;
}

export interface SmartNote {
  id: string;
  content: string;
  date: string;
  category: "disease" | "spray" | "conditions" | "maintenance" | "general";
  tags: string[];
  area: string;
  influencesRecs: boolean;
}

export interface GreenSpeedLog {
  id: string;
  date: string;
  value: number;
  area: string;
  notes: string;
  direction: "am" | "pm";
}

export interface MoistureLog {
  id: string;
  date: string;
  value: number;
  area: string;
  method: "TDR" | "capacitance" | "visual" | "other";
  notes: string;
  humidity?: number;
}

// ── Context ───────────────────────────────────────────────────────────────────

interface AppContextType {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  notices: Notice[];
  setNotices: React.Dispatch<React.SetStateAction<Notice[]>>;
  staff: StaffMember[];
  setStaff: React.Dispatch<React.SetStateAction<StaffMember[]>>;
  prescriptions: Prescription[];
  setPrescriptions: React.Dispatch<React.SetStateAction<Prescription[]>>;
  chemicalApplications: ChemicalApplication[];
  setChemicalApplications: React.Dispatch<React.SetStateAction<ChemicalApplication[]>>;
  budgetEntries: BudgetEntry[];
  setBudgetEntries: React.Dispatch<React.SetStateAction<BudgetEntry[]>>;
  grassConfig: GrassConfig[];
  setGrassConfig: React.Dispatch<React.SetStateAction<GrassConfig[]>>;
  annualBudget: number;
  setAnnualBudget: React.Dispatch<React.SetStateAction<number>>;
  courseSettings: CourseSettings;
  setCourseSettings: React.Dispatch<React.SetStateAction<CourseSettings>>;
  events: CourseEvent[];
  setEvents: React.Dispatch<React.SetStateAction<CourseEvent[]>>;
  weeklyRounds: number;
  setWeeklyRounds: React.Dispatch<React.SetStateAction<number>>;
  smartNotes: SmartNote[];
  setSmartNotes: React.Dispatch<React.SetStateAction<SmartNote[]>>;
  greenSpeedLogs: GreenSpeedLog[];
  setGreenSpeedLogs: React.Dispatch<React.SetStateAction<GreenSpeedLog[]>>;
  moistureLogs: MoistureLog[];
  setMoistureLogs: React.Dispatch<React.SetStateAction<MoistureLog[]>>;
  accountName: string;
  accountCourse: string;
  accountEmail: string;
  courseLocation: CourseLocation;
  setCourseLocation: React.Dispatch<React.SetStateAction<CourseLocation>>;
  navigateTo: (page: Page) => void;
  goToLanding: () => void;
  weather: WeatherDataWithRefresh;
}

export const AppContext = createContext<AppContextType>({} as AppContextType);
export const useApp = () => useContext(AppContext);

// ── Seed data ─────────────────────────────────────────────────────────────────

function withDemoDates<T extends { date?: string; createdAt?: string }>(rows: T[]): T[] {
  return rows.map(row => ({
    ...row,
    ...(row.date ? { date: demoDate(row.date) } : {}),
    ...(row.createdAt ? { createdAt: demoDate(row.createdAt) } : {}),
  }));
}

const INITIAL_TASKS: Task[] = withDemoDates([
  { id: "t1", title: "Mow greens — 7/32\"", date: "2026-06-23", type: "daily", area: "greens", assignedTo: ["John Mercer"], status: "completed", notes: "", priority: "high", recurrence: "daily", maintenanceType: "mowing" },
  { id: "t2", title: "Roll greens", date: "2026-06-23", type: "daily", area: "greens", assignedTo: ["John Mercer"], status: "in-progress", notes: "", priority: "high", recurrence: "every-other" as any },
  { id: "t3", title: "Apply pre-emergent — Fairways 1-9", date: "2026-06-23", type: "seasonal", area: "fairways", assignedTo: ["Sarah Hobbs"], status: "pending", notes: "Use Dimension 0.15G at 2.3 lb/1000 sqft", priority: "high" },
  { id: "t4", title: "Check and clear bunker drainage", date: "2026-06-23", type: "weekly", area: "bunkers", assignedTo: ["Danny Reyes"], status: "pending", notes: "", priority: "medium", recurrence: "weekly" },
  { id: "t5", title: "Fertilize tee boxes — 10-10-10", date: "2026-06-24", type: "weekly", area: "tees", assignedTo: ["Sarah Hobbs"], status: "pending", notes: "", priority: "medium" },
  { id: "t6", title: "Verticut fairways 1-9", date: "2026-06-25", type: "seasonal", area: "fairways", assignedTo: ["John Mercer", "Danny Reyes"], status: "pending", notes: "Direction: N-S pass only", priority: "medium" },
  { id: "t7", title: "Inspect irrigation heads — Back 9", date: "2026-06-26", type: "weekly", area: "all", assignedTo: ["Hal Gray"], status: "pending", notes: "", priority: "low", recurrence: "weekly" },
  { id: "t8", title: "Aerify greens — all 18", date: "2026-07-02", type: "seasonal", area: "greens", assignedTo: ["John Mercer", "Sarah Hobbs", "Danny Reyes"], status: "pending", notes: "Core aerification — 1/2\" tines, 2\" spacing", priority: "high" },
  { id: "t9", title: "Apply fungicide — Greens", date: "2026-06-28", type: "chemical", area: "greens", assignedTo: ["Sarah Hobbs"], status: "pending", notes: "Heritage TL at 0.6 fl oz/1000 sqft", priority: "high" },
  { id: "t10", title: "Mow rough — full course", date: "2026-06-24", type: "weekly", area: "rough", assignedTo: ["Danny Reyes", "Hal Gray"], status: "pending", notes: "Cut to 3.5\"", priority: "low", recurrence: "weekly" },
]);

const INITIAL_NOTICES: Notice[] = [
  { id: "n1", text: "Cart path only — effective today through Friday due to rain", type: "cart", active: true },
  { id: "n2", text: "90-degree rule in effect on holes 1–9", type: "general", active: true },
  { id: "n3", text: "No carts on fairways 14–18 — overseeding in progress", type: "warning", active: true },
];

const INITIAL_STAFF: StaffMember[] = [
  { id: "s1", name: "Hal Gray", role: "Head Superintendent", email: "hal@chateauelan.com", access: "admin", color: "#1c4428" },
  { id: "s2", name: "John Mercer", role: "Assistant Super", email: "john@chateauelan.com", access: "staff", color: "#2980b9" },
  { id: "s3", name: "Sarah Hobbs", role: "Spray Technician", email: "sarah@chateauelan.com", access: "staff", color: "#8e44ad" },
  { id: "s4", name: "Danny Reyes", role: "Equipment Operator", email: "danny@chateauelan.com", access: "staff", color: "#b5870c" },
  { id: "s5", name: "Chris Webb", role: "Irrigation Tech", email: "chris@chateauelan.com", access: "staff", color: "#c0392b" },
];

const INITIAL_PRESCRIPTIONS: Prescription[] = withDemoDates([
  {
    id: "p1", problem: "Dollar Spot — Greens", area: "greens", product: "Heritage TL",
    rate: "0.6 fl oz / 1,000 sqft", timing: "Every 14 days, apply in AM before dew dries",
    method: "Backpack sprayer or boom — do not mow 24h after",
    createdAt: "2026-06-20", status: "active", intervalDays: 14,
    reasoning: "High humidity (78%) and dew point conditions favor Dollar Spot on Pencross Bent Grass. Heritage TL provides systemic curative + preventive control for 14–21 days.",
  },
  {
    id: "p2", problem: "Annual Bluegrass Weevil — Fairways 1-9", area: "fairways", product: "Acelepryn SC",
    rate: "6.0 fl oz / acre", timing: "Single application, reapply after 60 days if needed",
    method: "Boom sprayer — water in with 0.25\" irrigation",
    createdAt: "2026-06-18", status: "active", intervalDays: 60,
    reasoning: "Spring emergence timing aligns with current Bermuda growth stage on Fairways 1–9. Acelepryn SC provides residual control without bee toxicity concerns.",
  },
]);

const INITIAL_BUDGET_ENTRIES: BudgetEntry[] = withDemoDates([
  { id: "b1", category: "Chemicals", description: "Heritage TL fungicide — 1 gal", amount: 485, date: "2026-06-20" },
  { id: "b2", category: "Fertilizer", description: "Lebanon 30-0-4 — 50 bags", amount: 1240, date: "2026-06-15" },
  { id: "b3", category: "Equipment", description: "Triplex greens mower blade set", amount: 890, date: "2026-06-10" },
  { id: "b4", category: "Seed & Sod", description: "Bent grass seed — 25 lbs", amount: 620, date: "2026-06-05" },
  { id: "b5", category: "Irrigation", description: "Hunter MP Rotator heads — 48 units", amount: 384, date: "2026-05-28" },
  { id: "b6", category: "Labor", description: "Overtime — tournament prep week", amount: 3200, date: "2026-05-20" },
  { id: "b7", category: "Sand & Topdressing", description: "USGA spec sand — 10 tons", amount: 1100, date: "2026-05-15" },
  { id: "b8", category: "Chemicals", description: "Dimension 0.15G pre-emergent — 4 bags", amount: 560, date: "2026-05-10" },
]);

const INITIAL_GRASS_CONFIG: GrassConfig[] = [
  { area: "Greens", grassType: "creeping-bent-penncross", notes: "Stimpmeter target: 10–11" },
  { area: "Tees", grassType: "bermuda-tifway-419", notes: "Overseeded with Perennial Rye in fall" },
  { area: "Fairways (1–9)", grassType: "bermuda-tifway-419", notes: "Standard bermuda program" },
  { area: "Fairways (10–18)", grassType: "zoysia-zenith", notes: "Slower recovery — apply less N" },
  { area: "Rough", grassType: "tall-fescue-rebel-iv", notes: "3.5\" cut height" },
  { area: "Surrounds", grassType: "creeping-bent-penncross", notes: "Match greens program" },
];

const INITIAL_SMART_NOTES: SmartNote[] = withDemoDates([
  {
    id: "sn1", date: "2026-06-20", category: "disease", area: "greens", influencesRecs: true,
    tags: ["dollar spot", "fungicide", "greens"],
    content: "Noticed early dollar spot activity on 3, 7, and 12 greens. Small silvery spots visible in AM dew. Humidity has been high all week — ideal conditions. Need to get Heritage TL on greens ASAP.",
  },
  {
    id: "sn2", date: "2026-06-15", category: "maintenance", area: "fairways", influencesRecs: true,
    tags: ["verticut", "zoysia", "fairways"],
    content: "Fairways 10–18 (Zoysia Zenith) showing significant grain buildup. Last verticutted in April. Ball sitting up but not stopping well. Verticut overdue — schedule before next event.",
  },
  {
    id: "sn3", date: "2026-06-22", category: "conditions", area: "greens", influencesRecs: true,
    tags: ["stimpmeter", "green speed", "rolling", "tournament prep"],
    content: "Green speeds reading 10.2 this morning on holes 1–9. Member-Guest is next weekend — need to push to 10.5. Will increase rolling to daily and drop mow height to 6/32\".",
  },
  {
    id: "sn4", date: "2026-06-18", category: "maintenance", area: "fairways", influencesRecs: false,
    tags: ["irrigation", "fairways"],
    content: "Irrigation heads on 14 fairway showing uneven coverage — head #14-F3 spraying short. Created work order for Chris. Monitoring for dry spots.",
  },
  {
    id: "sn5", date: "2026-06-21", category: "spray", area: "greens", influencesRecs: true,
    tags: ["fungicide", "Heritage TL", "greens", "dollar spot"],
    content: "Applied Heritage TL to all greens at 0.6 fl oz/1000 sqft this morning. Good conditions — light dew, low wind. Minimal stress noted. Monitoring for phytotoxicity over next 48h.",
  },
]);

const INITIAL_SPEED_LOGS: GreenSpeedLog[] = withDemoDates([
  { id: "gs1", date: "2026-06-22", value: 10.2, area: "All Greens", notes: "Morning read, light dew", direction: "am" },
  { id: "gs2", date: "2026-06-19", value: 9.8, area: "All Greens", notes: "After light rain — slower", direction: "pm" },
  { id: "gs3", date: "2026-06-15", value: 10.5, area: "All Greens", notes: "Post tournament — excellent conditions", direction: "am" },
  { id: "gs4", date: "2026-06-10", value: 9.5, area: "All Greens", notes: "Before aerification window", direction: "am" },
  { id: "gs5", date: "2026-06-05", value: 9.9, area: "All Greens", notes: "Routine check", direction: "am" },
]);

const INITIAL_MOISTURE_LOGS: MoistureLog[] = withDemoDates([
  { id: "ml1", date: "2026-06-22", value: 28, area: "Greens", method: "TDR", notes: "Slightly dry on back 9 greens — hand-watered 15, 16" },
  { id: "ml2", date: "2026-06-20", value: 35, area: "Fairways", method: "TDR", notes: "Good moisture after last rain event" },
  { id: "ml3", date: "2026-06-18", value: 24, area: "Greens", method: "TDR", notes: "Dry — hand-watered 12, 15, 17 spots" },
  { id: "ml4", date: "2026-06-15", value: 38, area: "Rough", method: "visual", notes: "Saturated after 1.2\" rain — cart path only called" },
]);

const EMPTY_TASKS: Task[] = [];
const EMPTY_NOTICES: Notice[] = [];
const EMPTY_PRESCRIPTIONS: Prescription[] = [];
const EMPTY_BUDGET_ENTRIES: BudgetEntry[] = [];
const EMPTY_STAFF: StaffMember[] = [];
const EMPTY_GRASS_CONFIG: GrassConfig[] = [
  { area: "Greens", grassType: "creeping-bent-penncross", notes: "" },
  { area: "Fairways", grassType: "bermuda-tifway-419", notes: "" },
  { area: "Rough", grassType: "tall-fescue-rebel-iv", notes: "" },
  { area: "Tees", grassType: "bermuda-tifway-419", notes: "" },
];

const DEFAULT_CS: CourseSettings = {
  targetStimp: 10.5, playVolume: "medium", mowingHeightGreens: 7, rollingFrequency: "every-other",
  soilType: "sandy-loam", climateZone: "transition",
};

// ── Navigation ────────────────────────────────────────────────────────────────

const navItems: { id: Page; label: string; icon: React.ElementType }[] = [
  { id: "dashboard",       label: "Dashboard",        icon: LayoutDashboard },
  { id: "calendar",        label: "Calendar",          icon: CalendarDays },
  { id: "weather",         label: "Forecast & Advice", icon: CloudSun },
  { id: "recommendations", label: "Recommendations",   icon: Sparkles },
  { id: "weeklyplan",      label: "Weekly Plan",       icon: ClipboardList },
  { id: "notes",           label: "Notes & Tracking",  icon: BookOpen },
  { id: "chemicals",       label: "Chemicals",         icon: FlaskConical },
  { id: "staff",           label: "Team",              icon: Users },
  { id: "reports",         label: "Reports",           icon: FileText },
  { id: "settings",        label: "Settings",          icon: Settings },
];

// ── Routing shell ─────────────────────────────────────────────────────────────

export default function App() {
  const [view, setView] = useState<AppView | "booting">("booting");
  const [activeAccount, setActiveAccount] = useState<{ account: StoredAccount; isNew: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    restoreCloudSession()
      .then(account => {
        if (cancelled) return;
        if (account) {
          setActiveAccount({ account, isNew: false });
          setView("app");
          return;
        }
        setView(current => current === "booting" ? "landing" : current);
      })
      .catch(() => {
        if (!cancelled) setView(current => current === "booting" ? "landing" : current);
      });
    return () => { cancelled = true; };
  }, []);

  const leaveApp = () => {
    void signOutCloud().finally(() => {
      setActiveAccount(null);
      setView("landing");
      window.scrollTo(0, 0);
    });
  };

  if (view === "booting") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <p className="text-sm font-semibold" style={{ fontFamily: "'Libre Baskerville', serif", color: "#228B22" }}>
          Green Guardian AI
        </p>
      </div>
    );
  }

  if (view === "landing") return (
    <>
      <Toaster position="top-right" />
      <LandingPage
        onEnterApp={() => setView("login")}
        onSignUp={() => setView("signup")}
        onViewDemo={() => setView("demo")}
      />
    </>
  );

  if (view === "demo") return (
    <>
      <Toaster position="top-right" />
      <GuidedDemoPage
        onSignUp={() => setView("signup")}
        onSignIn={() => setView("login")}
        onBack={() => setView("landing")}
      />
    </>
  );

  if (view === "login" || view === "signup") return (
    <>
      <Toaster position="top-right" />
      <AuthPage
        initialMode={view}
        onSuccess={(isNew, _username, account) => { setActiveAccount({ account, isNew }); setView("app"); }}
        onBack={() => setView("landing")}
      />
    </>
  );

  if (view === "app" && activeAccount) {
    const isStaff = activeAccount.account.accessLevel === "staff";
    return (
      <AppShell
        key={activeAccount.account.username}
        account={activeAccount.account}
        isNewUser={activeAccount.isNew}
        startPage={isStaff ? "calendar" : "dashboard"}
        onGoToLanding={leaveApp}
        staffOnly={isStaff}
      />
    );
  }

  return null;
}

// ── App shell ─────────────────────────────────────────────────────────────────

function CloudSyncNotice({ phase }: { phase: "local" | "loading" | "ready" | "error" }) {
  if (phase === "loading") {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80">
        <p className="text-sm font-medium">Loading your course data…</p>
      </div>
    );
  }
  if (phase === "error") {
    return (
      <div className="fixed top-14 lg:top-0 left-0 lg:left-60 right-0 z-[60] px-4 py-2 text-sm" style={{ background: "#fef2f2", color: "#991b1b" }}>
        Cloud data did not load. You can keep working on this device. Reload the page to try the cloud connection again.
      </div>
    );
  }
  return null;
}

interface AppShellProps {
  account: StoredAccount;
  isNewUser: boolean;
  startPage?: Page;
  onGoToLanding: () => void;
  staffOnly?: boolean;
}

function AppShell({ account, isNewUser, startPage = "dashboard", onGoToLanding, staffOnly = false }: AppShellProps) {
  const u = account.username;
  const isHal = u === "hgraylegends";

  seedHalIfNeeded("hgraylegends", {
    tasks: INITIAL_TASKS, notices: INITIAL_NOTICES, staff: INITIAL_STAFF,
    prescriptions: INITIAL_PRESCRIPTIONS, budgetEntries: INITIAL_BUDGET_ENTRIES,
    chemicalApplications: [],
    grassConfig: INITIAL_GRASS_CONFIG, annualBudget: 180000,
    courseSettings: DEFAULT_CS,
    courseLocation: { lat: 34.12, lon: -83.82, label: "Braselton, GA" },
    smartNotes: INITIAL_SMART_NOTES,
    greenSpeedLogs: INITIAL_SPEED_LOGS,
    moistureLogs: INITIAL_MOISTURE_LOGS,
  });

  const [activePage, setActivePage] = useState<Page>(startPage);
  const [showOnboarding, setShowOnboarding] = useState(isNewUser && !account.userId);
  const [showTour, setShowTour] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const cloudUserId = account.userId ?? null;
  const [cloudPhase, setCloudPhase] = useState<"local" | "loading" | "ready" | "error">(cloudUserId ? "loading" : "local");
  const lastCloudError = useRef("");

  const [tasks, setTasks]                       = useState<Task[]>(() => normalizeDocumentValue("tasks", loadUserData(u, "tasks", isHal ? INITIAL_TASKS : EMPTY_TASKS), isHal ? INITIAL_TASKS : EMPTY_TASKS) as Task[]);
  const [notices, setNotices]                   = useState<Notice[]>(() => normalizeDocumentValue("notices", loadUserData(u, "notices", isHal ? INITIAL_NOTICES : EMPTY_NOTICES), isHal ? INITIAL_NOTICES : EMPTY_NOTICES) as Notice[]);
  const [staff, setStaff]                       = useState<StaffMember[]>(() => normalizeDocumentValue("staff", loadUserData(u, "staff", isHal ? INITIAL_STAFF : EMPTY_STAFF), isHal ? INITIAL_STAFF : EMPTY_STAFF) as StaffMember[]);
  const [prescriptions, setPrescriptions]       = useState<Prescription[]>(() => normalizeDocumentValue("prescriptions", loadUserData(u, "prescriptions", isHal ? INITIAL_PRESCRIPTIONS : EMPTY_PRESCRIPTIONS), isHal ? INITIAL_PRESCRIPTIONS : EMPTY_PRESCRIPTIONS) as Prescription[]);
  const [chemicalApplications, setChemicalApplications] = useState<ChemicalApplication[]>(() => normalizeDocumentValue("chemicalApplications", loadUserData(u, "chemicalApplications", []), []) as ChemicalApplication[]);
  const [budgetEntries, setBudgetEntries]       = useState<BudgetEntry[]>(() => normalizeDocumentValue("budgetEntries", loadUserData(u, "budgetEntries", isHal ? INITIAL_BUDGET_ENTRIES : EMPTY_BUDGET_ENTRIES), isHal ? INITIAL_BUDGET_ENTRIES : EMPTY_BUDGET_ENTRIES) as BudgetEntry[]);
  const [grassConfig, setGrassConfig]           = useState<GrassConfig[]>(() => migrateGrassConfig(normalizeDocumentValue("grassConfig", loadUserData(u, "grassConfig", isHal ? INITIAL_GRASS_CONFIG : EMPTY_GRASS_CONFIG), isHal ? INITIAL_GRASS_CONFIG : EMPTY_GRASS_CONFIG) as GrassConfig[]));
  const [annualBudget, setAnnualBudget]         = useState<number>(() => normalizeDocumentValue("annualBudget", loadUserData(u, "annualBudget", isHal ? 180000 : 0), isHal ? 180000 : 0) as number);
  const [courseSettings, setCourseSettings]     = useState<CourseSettings>(() => normalizeDocumentValue("courseSettings", loadUserData(u, "courseSettings", DEFAULT_CS)) as CourseSettings);
  const [events, setEvents]                     = useState<CourseEvent[]>(() => normalizeDocumentValue("events", loadUserData(u, "events", []), []) as CourseEvent[]);
  const [weeklyRounds, setWeeklyRounds]         = useState<number>(() => normalizeDocumentValue("weeklyRounds", loadUserData(u, "weeklyRounds", 350), 350) as number);
  const [courseLocation, setCourseLocation]     = useState<CourseLocation>(() => normalizeDocumentValue("courseLocation", loadUserData(u, "courseLocation", isHal ? DEFAULT_LOCATION : UNSET_LOCATION), isHal ? DEFAULT_LOCATION : UNSET_LOCATION) as CourseLocation);
  const [smartNotes, setSmartNotes]             = useState<SmartNote[]>(() => normalizeDocumentValue("smartNotes", loadUserData(u, "smartNotes", isHal ? INITIAL_SMART_NOTES : []), isHal ? INITIAL_SMART_NOTES : []) as SmartNote[]);
  const [greenSpeedLogs, setGreenSpeedLogs]     = useState<GreenSpeedLog[]>(() => normalizeDocumentValue("greenSpeedLogs", loadUserData(u, "greenSpeedLogs", isHal ? INITIAL_SPEED_LOGS : []), isHal ? INITIAL_SPEED_LOGS : []) as GreenSpeedLog[]);
  const [moistureLogs, setMoistureLogs]         = useState<MoistureLog[]>(() => normalizeDocumentValue("moistureLogs", loadUserData(u, "moistureLogs", isHal ? INITIAL_MOISTURE_LOGS : []), isHal ? INITIAL_MOISTURE_LOGS : []) as MoistureLog[]);

  const weather = useWeather(courseLocation.lat, courseLocation.lon);

  useEffect(() => { saveUserData(u, "tasks", tasks); }, [tasks, u]);
  useEffect(() => { saveUserData(u, "notices", notices); }, [notices, u]);
  useEffect(() => { saveUserData(u, "staff", staff); }, [staff, u]);
  useEffect(() => { saveUserData(u, "prescriptions", prescriptions); }, [prescriptions, u]);
  useEffect(() => { saveUserData(u, "chemicalApplications", chemicalApplications); }, [chemicalApplications, u]);
  useEffect(() => { saveUserData(u, "budgetEntries", budgetEntries); }, [budgetEntries, u]);
  useEffect(() => { saveUserData(u, "grassConfig", grassConfig); }, [grassConfig, u]);
  useEffect(() => { saveUserData(u, "annualBudget", annualBudget); }, [annualBudget, u]);
  useEffect(() => { saveUserData(u, "courseSettings", courseSettings); }, [courseSettings, u]);
  useEffect(() => { saveUserData(u, "events", events); }, [events, u]);
  useEffect(() => { saveUserData(u, "weeklyRounds", weeklyRounds); }, [weeklyRounds, u]);
  useEffect(() => { saveUserData(u, "courseLocation", courseLocation); }, [courseLocation, u]);
  useEffect(() => { saveUserData(u, "smartNotes", smartNotes); }, [smartNotes, u]);
  useEffect(() => { saveUserData(u, "greenSpeedLogs", greenSpeedLogs); }, [greenSpeedLogs, u]);
  useEffect(() => { saveUserData(u, "moistureLogs", moistureLogs); }, [moistureLogs, u]);

  useEffect(() => {
    if (!cloudUserId) return;
    let cancelled = false;
    (async () => {
      const remote = await pullCloudDocuments(cloudUserId);
      if (cancelled) return;
      if ("error" in remote) {
        setCloudPhase("error");
        toast.error("Could not load your course data from the cloud", {
          description: `${remote.error} Changes on this device stay here until the connection succeeds.`,
        });
        return;
      }
      const local = normalizeUserDocuments(readStoredDocuments(u, localStorage));
      const plan = planDocumentSync(local, remote.docs);
      applyCloudDocuments(plan.hydrate);
      if (Object.keys(plan.upload).length > 0) {
        const pushed = await pushCloudDocuments(cloudUserId, plan.upload);
        if (!pushed.ok && !cancelled) {
          toast.error("Could not copy this device's saved data to the cloud", { description: pushed.error });
        }
      }
      if (!cancelled) {
        setCloudPhase("ready");
        if (isNewUser) setShowOnboarding(true);
      }
    })();
    return () => { cancelled = true; };
  }, [cloudUserId, u, isNewUser]);

  useEffect(() => {
    if (cloudPhase !== "ready" || !cloudUserId) return;
    const docs: UserDocuments = {
      tasks, notices, staff, prescriptions, chemicalApplications, budgetEntries,
      grassConfig, annualBudget, courseSettings, events, weeklyRounds, courseLocation,
      smartNotes, greenSpeedLogs, moistureLogs,
    };
    const timer = window.setTimeout(() => {
      void pushCloudDocuments(cloudUserId, docs).then(result => {
        if (!result.ok && lastCloudError.current !== result.error) {
          lastCloudError.current = result.error;
          toast.error("Changes were not saved to the cloud", { description: result.error });
        }
        if (result.ok) lastCloudError.current = "";
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    cloudPhase, cloudUserId, tasks, notices, staff, prescriptions, chemicalApplications,
    budgetEntries, grassConfig, annualBudget, courseSettings, events, weeklyRounds,
    courseLocation, smartNotes, greenSpeedLogs, moistureLogs,
  ]);

  function applyCloudDocuments(docs: UserDocuments) {
    const normalized = normalizeUserDocuments(docs);
    if ("tasks" in normalized) setTasks(normalized.tasks as Task[]);
    if ("notices" in normalized) setNotices(normalized.notices as Notice[]);
    if ("staff" in normalized) setStaff(normalized.staff as StaffMember[]);
    if ("prescriptions" in normalized) setPrescriptions(normalized.prescriptions as Prescription[]);
    if ("chemicalApplications" in normalized) setChemicalApplications(normalized.chemicalApplications as ChemicalApplication[]);
    if ("budgetEntries" in normalized) setBudgetEntries(normalized.budgetEntries as BudgetEntry[]);
    if ("grassConfig" in normalized) setGrassConfig(migrateGrassConfig(normalized.grassConfig as GrassConfig[]));
    if ("annualBudget" in normalized) setAnnualBudget(normalized.annualBudget as number);
    if ("courseSettings" in normalized) setCourseSettings(normalized.courseSettings as CourseSettings);
    if ("events" in normalized) setEvents(normalized.events as CourseEvent[]);
    if ("weeklyRounds" in normalized) setWeeklyRounds(normalized.weeklyRounds as number);
    if ("courseLocation" in normalized) setCourseLocation(normalized.courseLocation as CourseLocation);
    if ("smartNotes" in normalized) setSmartNotes(normalized.smartNotes as SmartNote[]);
    if ("greenSpeedLogs" in normalized) setGreenSpeedLogs(normalized.greenSpeedLogs as GreenSpeedLog[]);
    if ("moistureLogs" in normalized) setMoistureLogs(normalized.moistureLogs as MoistureLog[]);
  }

  const navigateTo = (page: Page) => { setActivePage(page); setSidebarOpen(false); window.scrollTo(0, 0); };
  const goToLanding = onGoToLanding;

  const ctx: AppContextType = {
    tasks, setTasks, notices, setNotices, staff, setStaff,
    prescriptions, setPrescriptions, chemicalApplications, setChemicalApplications,
    budgetEntries, setBudgetEntries,
    grassConfig, setGrassConfig, annualBudget, setAnnualBudget,
    courseSettings, setCourseSettings,
    events, setEvents, weeklyRounds, setWeeklyRounds,
    smartNotes, setSmartNotes,
    greenSpeedLogs, setGreenSpeedLogs,
    moistureLogs, setMoistureLogs,
    accountName: account.name,
    accountCourse: account.course,
    accountEmail: account.email ?? "",
    courseLocation, setCourseLocation,
    navigateTo, goToLanding, weather,
  };

  const renderPage = () => {
    switch (activePage) {
      case "dashboard":       return <DashboardPage />;
      case "calendar":        return <CalendarPage />;
      case "weather":         return <WeatherPage />;
      case "recommendations": return <RecommendationsPage />;
      case "weeklyplan":      return <WeeklyPlanPage />;
      case "chemicals":       return <ChemicalsPage />;
      case "staff":           return <StaffPage />;
      case "reports":         return <ReportsPage />;
      case "settings":        return <SettingsPage />;
      case "notes":           return <NotesPage />;
      default:                return <DashboardPage />;
    }
  };

  const initials = account.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();

  // ── Staff-only view ─────────────────────────────────────────────────────────
  if (staffOnly) {
    return (
      <AppContext.Provider value={ctx}>
        <CloudSyncNotice phase={cloudPhase} />
        <Toaster position="top-right" />
        <PageErrorBoundary resetKey="staff">
          <StaffDailyView
            staffName={account.name}
            courseName={account.course}
            onSignOut={onGoToLanding}
          />
        </PageErrorBoundary>
        {showOnboarding && <OnboardingWizard account={account} onComplete={() => setShowOnboarding(false)} />}
      </AppContext.Provider>
    );
  }

  return (
    <AppContext.Provider value={ctx}>
      <CloudSyncNotice phase={cloudPhase} />
      <div className="min-h-screen bg-background font-sans" style={{ fontFamily: "'Inter', sans-serif" }}>
        <Toaster position="top-right" />

        {sidebarOpen && (
          <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed top-0 left-0 h-full w-60 z-50 flex flex-col transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}
          style={{ background: "var(--sidebar)", color: "var(--sidebar-foreground)" }}>

          <div className="px-5 py-5 flex items-center justify-between border-b" style={{ borderColor: "var(--sidebar-border)" }}>
            <button onClick={goToLanding} className="text-left hover:opacity-80 transition-opacity">
              <div className="text-lg font-bold tracking-tight" style={{ fontFamily: "'Libre Baskerville', serif", color: "var(--sidebar-foreground)" }}>Green Guardian AI</div>
              <div className="text-xs opacity-60 mt-0.5 truncate max-w-[160px]">{account.course}</div>
            </button>
            <button className="lg:hidden opacity-70 hover:opacity-100" onClick={() => setSidebarOpen(false)}>
              <X size={18} />
            </button>
          </div>

          <nav className="flex-1 py-3 overflow-y-auto">
            {navItems.map(item => {
              const Icon = item.icon;
              const active = activePage === item.id;
              return (
                <button key={item.id} onClick={() => navigateTo(item.id)}
                  className={`w-full flex items-center gap-3 px-5 py-2.5 text-sm transition-all text-left ${active ? "font-semibold" : "opacity-70 hover:opacity-100"}`}
                  style={{
                    background: active ? "var(--sidebar-accent)" : "transparent",
                    color: "var(--sidebar-foreground)",
                    borderLeft: active ? "3px solid var(--sidebar-foreground)" : "3px solid transparent",
                  }}>
                  <Icon size={16} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <TourHelpButton onClick={() => setShowTour(true)} />

          <div className="px-5 py-4 border-t" style={{ borderColor: "var(--sidebar-border)" }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                style={{ background: "rgba(255,255,255,0.15)", color: "var(--sidebar-foreground)" }}>{initials}</div>
              <div className="min-w-0">
                <div className="text-sm font-medium truncate" style={{ color: "var(--sidebar-foreground)" }}>{account.name}</div>
                <div className="text-xs opacity-50">{account.role}</div>
              </div>
            </div>
            <button type="button" onClick={goToLanding}
              className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-colors hover:bg-white/10"
              style={{ color: "var(--sidebar-foreground)", border: "1px solid var(--sidebar-border)" }}>
              <LogOut size={14} /> Log out
            </button>
          </div>
        </aside>

        {/* Mobile top bar */}
        <header className="lg:hidden fixed top-0 left-0 right-0 h-14 flex items-center justify-between px-4 z-30 border-b border-border bg-card">
          <button onClick={() => setSidebarOpen(true)} className="p-2 -ml-1">
            <Menu size={20} className="text-foreground" />
          </button>
          <button onClick={goToLanding} className="font-bold text-sm hover:opacity-70 transition-opacity" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            Green Guardian AI
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={goToLanding} className="text-xs font-semibold text-muted-foreground hover:text-foreground" aria-label="Log out">
              Log out
            </button>
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-primary-foreground" style={{ background: "var(--primary)" }}>{initials}</div>
          </div>
        </header>

        <main className="lg:pl-60 pt-14 lg:pt-0 min-h-screen">
          <PageErrorBoundary resetKey={activePage}>
            {renderPage()}
          </PageErrorBoundary>
        </main>

        {/* Mobile bottom nav */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 border-t border-border bg-card flex z-30">
          {navItems.slice(0, 5).map(item => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button key={item.id} onClick={() => navigateTo(item.id)}
                className="flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs transition-colors"
                style={{ color: active ? "var(--primary)" : "var(--muted-foreground)" }}>
                <Icon size={18} />
                <span className={`text-[10px] ${active ? "font-semibold" : ""}`}>{item.label.split(" ")[0]}</span>
              </button>
            );
          })}
        </nav>

        {/* Floating Smart Assist button */}
        <FloatingSmartAssist navigateTo={navigateTo} />

        {showTour && (
          <WalkthroughTour
            onClose={() => setShowTour(false)}
            onNavigate={(page) => { setActivePage(page as Page); window.scrollTo(0, 0); }}
          />
        )}

        {showOnboarding && (
          <OnboardingWizard
            account={account}
            onComplete={(cfg) => {
              if (cfg.grassConfig)    setGrassConfig(cfg.grassConfig);
              if (cfg.annualBudget)   setAnnualBudget(cfg.annualBudget);
              if (cfg.courseSettings) setCourseSettings(prev => ({ ...prev, ...cfg.courseSettings }));
              if (cfg.staff)          setStaff(cfg.staff);
              if (cfg.location)       setCourseLocation(cfg.location);
              setShowOnboarding(false);
              setShowTour(true);
            }}
          />
        )}
      </div>
    </AppContext.Provider>
  );
}

// ── Floating Smart Assist FAB ─────────────────────────────────────────────────

function FloatingSmartAssist({ navigateTo }: { navigateTo: (p: Page) => void }) {
  const { setGreenSpeedLogs, setMoistureLogs, setSmartNotes, courseSettings } = useApp();
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState<"speed" | "moisture" | "note" | null>(null);

  const [speedVal, setSpeedVal]       = useState("");
  const [speedArea, setSpeedArea]     = useState("All Greens");
  const [speedDir, setSpeedDir]       = useState<"am" | "pm">("am");
  const [speedNotes, setSpeedNotes]   = useState("");

  const [moistVal, setMoistVal]       = useState("");
  const [moistArea, setMoistArea]     = useState("Greens");
  const [moistMethod, setMoistMethod] = useState<MoistureLog["method"]>("TDR");
  const [moistNotes, setMoistNotes]   = useState("");

  const [noteContent, setNoteContent] = useState("");
  const [noteCategory, setNoteCategory] = useState<SmartNote["category"]>("general");
  const [noteArea, setNoteArea]       = useState("greens");

  const target = courseSettings?.targetStimp ?? 10.5;

  const today = new Date().toISOString().slice(0, 10);

  function saveSpeed() {
    if (!speedVal) return;
    const v = parseFloat(speedVal);
    setGreenSpeedLogs(prev => [{ id: `gs${Date.now()}`, date: today, value: v, area: speedArea, notes: speedNotes, direction: speedDir }, ...prev]);
    const diff = v - target;
    toast.success(`Green speed logged: ${v} ft`, {
      description: diff > 0.2 ? `${diff.toFixed(1)} above target — consider raising height` : diff < -0.2 ? `${Math.abs(diff).toFixed(1)} below target — more rolling or lower height` : "On target!",
    });
    setSpeedVal(""); setSpeedNotes(""); setModal(null); setOpen(false);
  }

  function saveMoisture() {
    if (!moistVal) return;
    const v = parseFloat(moistVal);
    setMoistureLogs(prev => [{ id: `ml${Date.now()}`, date: today, value: v, area: moistArea, method: moistMethod, notes: moistNotes }, ...prev]);
    toast.success(`Moisture logged: ${v}%`, {
      description: v < 22 ? "Dry — consider hand-watering spots" : v > 38 ? "Wet — watch for disease pressure" : "Good moisture level",
    });
    setMoistVal(""); setMoistNotes(""); setModal(null); setOpen(false);
  }

  function saveNote() {
    if (!noteContent.trim()) return;
    const tags = extractNoteTags(noteContent);
    setSmartNotes(prev => [{ id: `sn${Date.now()}`, content: noteContent, date: today, category: noteCategory, tags, area: noteArea, influencesRecs: tags.length > 0 }, ...prev]);
    toast.success("Smart Note saved", { description: tags.length > 0 ? `Tagged: ${tags.slice(0, 3).join(", ")}` : "Note saved — add keywords for AI matching" });
    setNoteContent(""); setModal(null); setOpen(false);
  }

  const actions = [
    { icon: Gauge, label: "Log Green Speed", color: "#228B22", onClick: () => setModal("speed") },
    { icon: Droplets, label: "Log Moisture", color: "#2980b9", onClick: () => setModal("moisture") },
    { icon: StickyNote, label: "Add Smart Note", color: "#8e44ad", onClick: () => setModal("note") },
    { icon: ClipboardList, label: "Generate Smart Plan", color: "#b5870c", onClick: () => { navigateTo("weeklyplan"); setOpen(false); } },
  ];

  return (
    <>
      {/* FAB area */}
      <div className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 flex flex-col items-end gap-2">
        {open && (
          <div className="flex flex-col gap-2 items-end mb-1">
            {actions.map((a) => {
              const Icon = a.icon;
              return (
                <button key={a.label} onClick={a.onClick}
                  className="flex items-center gap-2 px-3 py-2 rounded-full shadow-lg text-white text-sm font-medium whitespace-nowrap transition-all hover:scale-105"
                  style={{ background: a.color }}>
                  <Icon size={14} />
                  {a.label}
                </button>
              );
            })}
          </div>
        )}
        <button
          onClick={() => setOpen(o => !o)}
          className="w-14 h-14 rounded-full shadow-xl flex items-center justify-center transition-all hover:scale-105 active:scale-95"
          style={{ background: "var(--primary)" }}>
          {open ? <X size={22} className="text-white" /> : <Sparkles size={22} className="text-white" />}
        </button>
      </div>

      {/* Speed log modal */}
      {modal === "speed" && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border w-full max-w-sm p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold flex items-center gap-2"><Gauge size={16} style={{ color: "#228B22" }} /> Log Green Speed</h3>
              <button onClick={() => setModal(null)}><X size={18} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Stimpmeter Reading (ft)</label>
                <input type="number" step="0.1" min="6" max="15" value={speedVal} onChange={e => setSpeedVal(e.target.value)}
                  placeholder={`Target: ${target} ft`}
                  className="w-full mt-1 px-3 py-3 rounded-lg border border-border bg-background text-lg font-bold focus:outline-none focus:ring-2 focus:ring-primary/30 tabular-nums" />
                {speedVal && (
                  <div className={`text-xs mt-1 font-medium ${parseFloat(speedVal) >= target - 0.2 && parseFloat(speedVal) <= target + 0.2 ? "text-green-600" : "text-amber-600"}`}>
                    {parseFloat(speedVal) >= target - 0.2 && parseFloat(speedVal) <= target + 0.2 ? "✓ On target" : parseFloat(speedVal) < target ? `↑ ${(target - parseFloat(speedVal)).toFixed(1)} ft below target` : `↓ ${(parseFloat(speedVal) - target).toFixed(1)} ft above target`}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Area</label>
                  <select value={speedArea} onChange={e => setSpeedArea(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    {["All Greens", "Front 9", "Back 9", "Practice Green"].map(a => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Time</label>
                  <select value={speedDir} onChange={e => setSpeedDir(e.target.value as "am" | "pm")}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    <option value="am">AM</option>
                    <option value="pm">PM</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Notes (optional)</label>
                <input value={speedNotes} onChange={e => setSpeedNotes(e.target.value)}
                  placeholder="e.g. After morning dew, pre-roll"
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-lg border border-border text-sm hover:bg-muted">Cancel</button>
              <button onClick={saveSpeed} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: "#228B22" }}>Save Reading</button>
            </div>
          </div>
        </div>
      )}

      {/* Moisture log modal */}
      {modal === "moisture" && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border w-full max-w-sm p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold flex items-center gap-2"><Droplets size={16} style={{ color: "#2980b9" }} /> Log Soil Moisture</h3>
              <button onClick={() => setModal(null)}><X size={18} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Moisture Reading (%)</label>
                <input type="number" step="1" min="0" max="100" value={moistVal} onChange={e => setMoistVal(e.target.value)}
                  placeholder="e.g. 28"
                  className="w-full mt-1 px-3 py-3 rounded-lg border border-border bg-background text-lg font-bold focus:outline-none focus:ring-2 focus:ring-primary/30 tabular-nums" />
                {moistVal && (
                  <div className={`text-xs mt-1 font-medium ${parseFloat(moistVal) < 22 ? "text-amber-600" : parseFloat(moistVal) > 38 ? "text-blue-600" : "text-green-600"}`}>
                    {parseFloat(moistVal) < 22 ? "⚠ Dry — consider irrigation" : parseFloat(moistVal) > 38 ? "💧 Wet — watch for disease" : "✓ Optimal range (22–38%)"}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Area</label>
                  <select value={moistArea} onChange={e => setMoistArea(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    {["Greens", "Tees", "Fairways", "Rough", "All Areas"].map(a => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Method</label>
                  <select value={moistMethod} onChange={e => setMoistMethod(e.target.value as MoistureLog["method"])}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    <option value="TDR">TDR Probe</option>
                    <option value="capacitance">Capacitance</option>
                    <option value="visual">Visual</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Notes (optional)</label>
                <input value={moistNotes} onChange={e => setMoistNotes(e.target.value)}
                  placeholder="e.g. Dry spots on 7, 12 collars"
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-lg border border-border text-sm hover:bg-muted">Cancel</button>
              <button onClick={saveMoisture} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: "#2980b9" }}>Save Reading</button>
            </div>
          </div>
        </div>
      )}

      {/* Note modal */}
      {modal === "note" && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border w-full max-w-sm p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold flex items-center gap-2"><StickyNote size={16} style={{ color: "#8e44ad" }} /> Add Smart Note</h3>
              <button onClick={() => setModal(null)}><X size={18} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Note</label>
                <textarea value={noteContent} onChange={e => setNoteContent(e.target.value)} rows={3}
                  placeholder="What did you observe? Disease? Conditions? Spray application?"
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
                {noteContent && (() => { const tags = extractNoteTags(noteContent); return tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {tags.map(t => <span key={t} className="text-xs px-1.5 py-0.5 rounded-full" style={{ background: "#8e44ad15", color: "#8e44ad" }}>{t}</span>)}
                  </div>
                ) : null; })()}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Category</label>
                  <select value={noteCategory} onChange={e => setNoteCategory(e.target.value as SmartNote["category"])}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    <option value="disease">Disease/Pest</option>
                    <option value="spray">Spray Applied</option>
                    <option value="conditions">Conditions</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="general">General</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Area</label>
                  <select value={noteArea} onChange={e => setNoteArea(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    {["greens", "fairways", "tees", "rough", "all"].map(a => <option key={a} value={a}>{a.charAt(0).toUpperCase() + a.slice(1)}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-lg border border-border text-sm hover:bg-muted">Cancel</button>
              <button onClick={saveNote} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: "#8e44ad" }}>Save Note</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Utility: extract note tags ────────────────────────────────────────────────

export function extractNoteTags(content: string): string[] {
  const KEYWORDS = [
    "dollar spot", "brown patch", "pythium", "anthracnose", "fairy ring", "grubs",
    "fungicide", "herbicide", "insecticide", "pre-emergent", "fertilizer",
    "aerify", "aeration", "verticut", "topdress", "overseed", "overseeding",
    "irrigation", "drainage", "cart path",
    "stimpmeter", "green speed", "rolling",
    "bermuda", "bentgrass", "zoysia", "fescue", "rye",
    "greens", "fairways", "tees", "rough", "bunkers",
    "tournament", "event", "league",
    "moisture", "drought", "wet", "dry",
    "frost", "heat stress",
    "heritage tl", "headway", "daconil", "acelepryn", "dimension", "subdue",
  ];
  const lower = content.toLowerCase();
  return KEYWORDS.filter(kw => lower.includes(kw));
}
