import { hasPermission, meetsMinimumRole } from '../config/roles.ts';
import type { UserRole } from '../types/auth.ts';
import type { ToolDescriptor, ToolFilterCriteria } from '../types/tools.ts';

export interface ToolAccessResult {
  tool: ToolDescriptor;
  canAccess: boolean;
}

export function canRoleAccessTool(role: UserRole, tool: ToolDescriptor): boolean {
  return (
    hasPermission(role, tool.requiredPermission) &&
    meetsMinimumRole(role, tool.minimumRole)
  );
}

export interface ToolDescriptorWithAccess extends ToolDescriptor {
  accessible: boolean;
  access: {
    accessible: boolean;
    minimumRole: UserRole;
    requiredPermission: ToolDescriptor['requiredPermission'];
    evaluatedForRole: UserRole;
  };
}

export function annotateToolsWithAccess(
  tools: readonly ToolDescriptor[],
  role: UserRole
): ToolDescriptorWithAccess[] {
  return tools.map((tool) => {
    const accessible = canRoleAccessTool(role, tool);
    return {
      ...tool,
      accessible,
      access: {
        accessible,
        minimumRole: tool.minimumRole,
        requiredPermission: tool.requiredPermission,
        evaluatedForRole: role,
      },
    };
  });
}

export function filterTools(
  tools: readonly ToolDescriptor[],
  criteria: ToolFilterCriteria,
  activeRole: UserRole,
  pinnedToolIds: readonly string[]
): ToolDescriptor[] {
  const normalizedQuery = criteria.query.trim().toLowerCase();
  const pinnedSet = new Set(pinnedToolIds);

  return tools.filter((tool) => {
    if (criteria.category !== 'all' && tool.category !== criteria.category) {
      return false;
    }

    if (criteria.phase !== 'all' && tool.phase !== criteria.phase) {
      return false;
    }

    if (criteria.onlyPinned && !pinnedSet.has(tool.id)) {
      return false;
    }

    const accessible = canRoleAccessTool(activeRole, tool);
    if (criteria.accessScope === 'accessible' && !accessible) {
      return false;
    }
    if (criteria.accessScope === 'restricted' && accessible) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const haystack = [
      tool.name.en,
      tool.name.bn,
      tool.shortDescription.en,
      tool.shortDescription.bn,
      tool.slug,
      tool.category,
      ...tool.keywords,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

export function summarizeToolRegistry(
  tools: readonly ToolDescriptor[],
  activeRole: UserRole
): {
  total: number;
  foundationReady: number;
  activeCount: number;
  planned: number;
  accessibleCount: number;
  restrictedCount: number;
  byCategory: {
    web_dev: number;
    marketing: number;
    training: number;
  };
} {
  let foundationReady = 0;
  let activeCount = 0;
  let planned = 0;
  let accessibleCount = 0;
  let restrictedCount = 0;
  const byCategory = { web_dev: 0, marketing: 0, training: 0 };

  for (const tool of tools) {
    byCategory[tool.category] += 1;
    if (tool.status === 'active') {
      activeCount += 1;
    } else if (tool.status === 'foundation_ready') {
      foundationReady += 1;
    } else {
      planned += 1;
    }
    if (canRoleAccessTool(activeRole, tool)) {
      accessibleCount += 1;
    } else {
      restrictedCount += 1;
    }
  }

  return {
    total: tools.length,
    foundationReady,
    activeCount,
    planned,
    accessibleCount,
    restrictedCount,
    byCategory,
  };
}

export function togglePinnedToolId(
  currentIds: readonly string[],
  toolId: string
): string[] {
  if (currentIds.includes(toolId)) {
    return currentIds.filter((id) => id !== toolId);
  }
  return [...currentIds, toolId];
}

export function safeExternalUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
