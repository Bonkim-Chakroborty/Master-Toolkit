export type ArtifactSortOrder = 'newest' | 'oldest' | 'title_asc' | 'title_desc';

export interface FilterableArtifact {
  title: string;
  tool_slug: string;
  artifact_type: string;
  updated_at: string;
}

export function filterAndSortArtifacts<T extends FilterableArtifact>(
  items: readonly T[],
  options: {
    artifactType: string;
    query: string;
    sortOrder: ArtifactSortOrder;
  }
): T[] {
  const q = options.query.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (options.artifactType !== 'all' && item.artifact_type !== options.artifactType) {
      return false;
    }
    if (!q) return true;
    return `${item.title} ${item.tool_slug} ${item.artifact_type}`.toLowerCase().includes(q);
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (options.sortOrder) {
      case 'oldest':
        return a.updated_at.localeCompare(b.updated_at);
      case 'title_asc':
        return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
      case 'title_desc':
        return b.title.localeCompare(a.title, undefined, { sensitivity: 'base' });
      case 'newest':
      default:
        return b.updated_at.localeCompare(a.updated_at);
    }
  });
  return sorted;
}

export type ArtifactOperationErrorCode =
  | 'unconfigured'
  | 'unauthenticated'
  | 'session_expired'
  | 'network_error'
  | 'no_workspace'
  | 'migration_missing'
  | 'forbidden'
  | 'unknown';

export function classifyArtifactError(error: { code?: string; message?: string; status?: number }): {
  errorCode: ArtifactOperationErrorCode;
  errorMessage: string;
} {
  const code = error.code ?? '';
  const msg = error.message ?? 'Database request failed.';
  if (
    error.status === 401 ||
    code === 'PGRST301' ||
    code === 'JWT_EXPIRED' ||
    /jwt expired|invalid jwt|session expired|auth session missing/i.test(msg)
  ) {
    return { errorCode: 'session_expired', errorMessage: 'Your session expired. Please sign in again.' };
  }
  if (/failed to fetch|networkerror|network request failed|timed out|abort/i.test(msg)) {
    return { errorCode: 'network_error', errorMessage: 'Network error while reaching cloud storage. Check your connection and retry.' };
  }
  if (code === 'PGRST205' || code === '42P01' || /schema cache|does not exist/i.test(msg)) {
    return { errorCode: 'migration_missing', errorMessage: msg };
  }
  if (code === '42501' || /permission denied|row-level security/i.test(msg)) {
    return { errorCode: 'forbidden', errorMessage: msg };
  }
  return { errorCode: 'unknown', errorMessage: msg };
}
