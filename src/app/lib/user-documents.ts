export const USER_DATA_KEYS = [
  "tasks",
  "notices",
  "staff",
  "prescriptions",
  "chemicalApplications",
  "budgetEntries",
  "grassConfig",
  "annualBudget",
  "courseSettings",
  "events",
  "weeklyRounds",
  "courseLocation",
  "smartNotes",
  "greenSpeedLogs",
  "moistureLogs",
] as const;

export type UserDataKey = (typeof USER_DATA_KEYS)[number];
export type UserDocuments = Partial<Record<UserDataKey, unknown>>;

export function isUserDataKey(value: string): value is UserDataKey {
  return (USER_DATA_KEYS as readonly string[]).includes(value);
}

export interface KeyValueStore {
  getItem(key: string): string | null;
}

/** Remote rows win. A brand-new cloud account receives the on-device copy. */
export function planDocumentSync(local: UserDocuments, remote: UserDocuments): {
  hydrate: UserDocuments;
  upload: UserDocuments;
} {
  const remoteKeys = USER_DATA_KEYS.filter(key => Object.prototype.hasOwnProperty.call(remote, key));
  if (remoteKeys.length === 0) {
    const upload: UserDocuments = {};
    for (const key of USER_DATA_KEYS) {
      if (Object.prototype.hasOwnProperty.call(local, key)) upload[key] = local[key];
    }
    return { hydrate: {}, upload };
  }

  const hydrate: UserDocuments = {};
  const upload: UserDocuments = {};
  for (const key of remoteKeys) hydrate[key] = remote[key];
  for (const key of USER_DATA_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(remote, key) && Object.prototype.hasOwnProperty.call(local, key)) {
      upload[key] = local[key];
    }
  }
  return { hydrate, upload };
}

export function readStoredDocuments(username: string, storage: KeyValueStore): UserDocuments {
  const docs: UserDocuments = {};
  for (const key of USER_DATA_KEYS) {
    const raw = storage.getItem(`gg_${username}_${key}`);
    if (raw === null) continue;
    try {
      docs[key] = JSON.parse(raw) as unknown;
    } catch {
      // Leave corrupt values on the device instead of uploading them.
    }
  }
  return docs;
}
