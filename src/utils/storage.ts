/**
 * Safe versioned localStorage utilities for non-sensitive client workspace data.
 * Never store auth tokens, passwords, API keys, or privileged role flags here.
 */

export interface StoredEnvelope<T> {
  v: number;
  updatedAt: string;
  data: T;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readJsonStorage<T>(
  key: string,
  version: number,
  fallback: T,
  validator?: (value: unknown) => value is T
): T {
  const storage = getStorage();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);

    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      'v' in parsed &&
      'data' in parsed
    ) {
      const envelope = parsed as StoredEnvelope<unknown>;
      if (envelope.v !== version) return fallback;
      if (validator && !validator(envelope.data)) return fallback;
      return envelope.data as T;
    }

    // Legacy un-enveloped fallback only if validator explicitly accepts it
    if (validator && validator(parsed)) {
      return parsed;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function writeJsonStorage<T>(key: string, version: number, data: T): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const envelope: StoredEnvelope<T> = {
      v: version,
      updatedAt: new Date().toISOString(),
      data,
    };
    storage.setItem(key, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function removeStorageKey(key: string): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export const RECENT_TOOLS_STORAGE_KEY = 'master_toolkit_recent_tools';
export const RECENT_TOOLS_MAX = 8;

export interface RecentToolEntry {
  viewId: string;
  openedAt: string;
  count: number;
}

function isRecentToolArray(value: unknown): value is RecentToolEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as RecentToolEntry).viewId === 'string' &&
        typeof (item as RecentToolEntry).openedAt === 'string' &&
        typeof (item as RecentToolEntry).count === 'number'
    )
  );
}

export function readRecentTools(): RecentToolEntry[] {
  return readJsonStorage<RecentToolEntry[]>(
    RECENT_TOOLS_STORAGE_KEY,
    1,
    [],
    isRecentToolArray
  );
}

export function recordRecentTool(viewId: string): RecentToolEntry[] {
  const current = readRecentTools();
  const existing = current.find((entry) => entry.viewId === viewId);
  const next: RecentToolEntry[] = [
    {
      viewId,
      openedAt: new Date().toISOString(),
      count: existing ? existing.count + 1 : 1,
    },
    ...current.filter((entry) => entry.viewId !== viewId),
  ].slice(0, RECENT_TOOLS_MAX);
  writeJsonStorage(RECENT_TOOLS_STORAGE_KEY, 1, next);
  return next;
}
