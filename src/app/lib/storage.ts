// ── Per-user localStorage persistence ────────────────────────────────────────

const PFX = "gg_";
const ACCOUNTS_KEY = `${PFX}accounts`;

/** Load a typed value for a specific user, falling back to a default. */
export function loadUserData<T>(username: string, key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${PFX}${username}_${key}`);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Persist a typed value for a specific user. */
export function saveUserData<T>(username: string, key: string, data: T): void {
  try {
    localStorage.setItem(`${PFX}${username}_${key}`, JSON.stringify(data));
  } catch {}
}

// ── Account storage ───────────────────────────────────────────────────────────

export interface StoredAccount {
  username: string;
  password: string;
  name: string;
  role: string;
  course: string;
  email: string;
  /** "admin" = full superintendent access; "staff" = task-only view */
  accessLevel?: "admin" | "staff";
  /** Set when the account is signed in through Supabase Auth. */
  userId?: string;
}

const SEED: StoredAccount[] = [
  {
    username: "hgraylegends",
    password: "thelegendsclub",
    name: "Hal Gray",
    role: "Head Superintendent",
    course: "The Legends at Chateau Elan",
    email: "hal@chateauelan.com",
  },
];

// ── Course location ───────────────────────────────────────────────────────────
export interface CourseLocation {
  lat: number;
  lon: number;
  label: string; // human-readable place name
}

export const DEFAULT_LOCATION: CourseLocation = {
  lat: 34.12, lon: -83.82, label: "Braselton, GA",
};

// Null-safe default used for new users before they geocode their course
export const UNSET_LOCATION: CourseLocation = {
  lat: 39.5, lon: -98.35, label: "United States (not set — update in Settings)",
};

// ── Hal's seed data ───────────────────────────────────────────────────────────
// Called once at app boot. Writes Hal's rich demo data into his localStorage
// namespace so new users always start with empty defaults.
export function seedHalIfNeeded(halUsername: string, initialData: Record<string, unknown>): void {
  Object.entries(initialData).forEach(([key, value]) => {
    const lsKey = `${PFX}${halUsername}_${key}`;
    if (localStorage.getItem(lsKey) === null) {
      try { localStorage.setItem(lsKey, JSON.stringify(value)); } catch {}
    }
  });
}

export function loadAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return SEED;
    const parsed: StoredAccount[] = JSON.parse(raw);
    // Always ensure seed account is present
    const hasSeed = parsed.some(a => a.username === SEED[0].username);
    return hasSeed ? parsed : [SEED[0], ...parsed];
  } catch {
    return SEED;
  }
}

export function saveAccounts(accounts: StoredAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {}
}

export function findAccount(username: string, password: string): StoredAccount | null {
  const accounts = loadAccounts();
  return accounts.find(
    a => a.username.toLowerCase() === username.toLowerCase() && a.password === password
  ) ?? null;
}

export function createAccount(account: StoredAccount): { ok: boolean; error?: string } {
  const accounts = loadAccounts();
  if (accounts.some(a => a.username.toLowerCase() === account.username.toLowerCase())) {
    return { ok: false, error: "That username is already taken." };
  }
  saveAccounts([...accounts, account]);
  return { ok: true };
}
