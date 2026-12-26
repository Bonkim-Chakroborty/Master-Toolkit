import { useCallback, useEffect, useState } from 'react';
import { togglePinnedToolId } from '../utils/toolFilters';

const PINNED_KEY = 'master_toolkit_pinned_tools_v1';
const SIDEBAR_KEY = 'master_toolkit_sidebar_collapsed_v1';
const DENSITY_KEY = 'master_toolkit_density_v1';

export type DisplayDensity = 'comfortable' | 'compact';

const DEFAULT_PINNED: string[] = ['api-route-blueprint', 'shortcut-reference'];

function readPinned(): string[] {
  if (typeof window === 'undefined') return DEFAULT_PINNED;
  try {
    const raw = window.localStorage.getItem(PINNED_KEY);
    if (!raw) return DEFAULT_PINNED;
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) {
      return parsed;
    }
  } catch {
    // Fallback to defaults if corrupted
  }
  return DEFAULT_PINNED;
}

function readSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === 'true';
  } catch {
    return false;
  }
}

function readDensity(): DisplayDensity {
  if (typeof window === 'undefined') return 'comfortable';
  try {
    const raw = window.localStorage.getItem(DENSITY_KEY);
    return raw === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
}

export function useWorkspacePreferences() {
  const [pinnedToolIds, setPinnedToolIds] = useState<string[]>(readPinned);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readSidebarCollapsed);
  const [density, setDensity] = useState<DisplayDensity>(readDensity);

  useEffect(() => {
    try {
      window.localStorage.setItem(PINNED_KEY, JSON.stringify(pinnedToolIds));
    } catch {
      // Ignore storage errors
    }
  }, [pinnedToolIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_KEY, String(sidebarCollapsed));
    } catch {
      // Ignore storage errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DENSITY_KEY, density);
    } catch {
      // Ignore storage errors
    }
  }, [density]);

  const togglePin = useCallback((toolId: string) => {
    setPinnedToolIds((prev) => togglePinnedToolId(prev, toolId));
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  return {
    pinnedToolIds,
    togglePin,
    sidebarCollapsed,
    toggleSidebar,
    density,
    setDensity,
  };
}
