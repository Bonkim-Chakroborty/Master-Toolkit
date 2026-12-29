import type { WorkspaceViewId } from '../types/navigation';

export interface ArtifactRouteTarget {
  supported: boolean;
  view: WorkspaceViewId | null;
  opensInQuickBuilder: boolean;
  reason?: {
    en: string;
    bn: string;
  };
}

export interface ArtifactRouteInput {
  artifact_type: string;
  tool_slug: string;
  payload: unknown;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Resolves the exact editor workbench capable of reloading a saved artifact.
 * Never routes an incompatible payload into an unrelated editor.
 */
export function resolveArtifactEditor(artifact: ArtifactRouteInput): ArtifactRouteTarget {
  const payload = asRecord(artifact.payload);

  if (artifact.artifact_type === 'seo_audit') {
    return { supported: true, view: 'seo_audit', opensInQuickBuilder: false };
  }

  if (artifact.artifact_type === 'woo_catalog') {
    return { supported: true, view: 'woocommerce', opensInQuickBuilder: false };
  }

  if (artifact.artifact_type === 'ai_copy') {
    return { supported: true, view: 'ai_copy', opensInQuickBuilder: false };
  }

  if (artifact.artifact_type === 'client_report') {
    const kind = typeof payload?.kind === 'string' ? payload.kind : '';
    const slug = artifact.tool_slug;

    if (kind === 'seo_brief' || slug === 'seo-brief-keyword-planner') {
      if (asRecord(payload?.briefData)) {
        return { supported: true, view: 'seo_brief', opensInQuickBuilder: false };
      }
      return {
        supported: false,
        view: null,
        opensInQuickBuilder: false,
        reason: {
          en: 'This saved SEO Brief is missing structured editor data (`briefData`). You can still export it below.',
          bn: 'সংরক্ষিত এই SEO ব্রিফে এডিটরে লোড করার মতো কাঠামোগত ডেটা (briefData) নেই। নিচ থেকে এক্সপোর্ট করতে পারবেন।',
        },
      };
    }

    if (kind === 'quiz_rubric' || slug === 'trainer-quiz-rubric') {
      if (Array.isArray(payload?.questions)) {
        return { supported: true, view: 'quiz_builder', opensInQuickBuilder: false };
      }
      return {
        supported: false,
        view: null,
        opensInQuickBuilder: false,
        reason: {
          en: 'This saved Quiz artifact is missing a questions list and cannot be reloaded in the Quiz Builder.',
          bn: 'সংরক্ষিত এই কুইজ আর্টিফ্যাক্টে প্রশ্নের তালিকা নেই, তাই কুইজ বিল্ডারে খোলা যাবে না।',
        },
      };
    }

    if (kind === 'checklist') {
      const filenameBase =
        typeof payload?.filenameBase === 'string' ? payload.filenameBase : '';
      if (!Array.isArray(payload?.items)) {
        return {
          supported: false,
          view: null,
          opensInQuickBuilder: false,
          reason: {
            en: 'This saved Checklist artifact is missing checklist items and cannot be reloaded.',
            bn: 'সংরক্ষিত এই চেকলিস্ট আর্টিফ্যাক্টে আইটেম তালিকা নেই, তাই এডিটরে খোলা যাবে না।',
          },
        };
      }
      if (slug === 'launch-web-vitals-audit' || filenameBase === 'web-vitals-launch-audit') {
        return { supported: true, view: 'web_vitals', opensInQuickBuilder: false };
      }
      if (
        slug === 'computer-fundamentals-syllabus' ||
        filenameBase === 'computer-fundamentals-syllabus'
      ) {
        return {
          supported: true,
          view: 'fundamentals_syllabus',
          opensInQuickBuilder: false,
        };
      }
      return {
        supported: false,
        view: null,
        opensInQuickBuilder: false,
        reason: {
          en: 'This checklist artifact does not match an installed checklist editor. You can still export it.',
          bn: 'এই চেকলিস্ট আর্টিফ্যাক্টের জন্য কোনো নির্দিষ্ট এডিটর পাওয়া যায়নি। নিচ থেকে এক্সপোর্ট করতে পারবেন।',
        },
      };
    }

    if (slug === 'export-report-center' || Array.isArray(payload?.sections)) {
      return { supported: true, view: 'exports', opensInQuickBuilder: true };
    }

    return {
      supported: false,
      view: null,
      opensInQuickBuilder: false,
      reason: {
        en: 'This report format cannot be reopened in a specialized editor. Export it as CSV, JSON, TXT, DOCX, or PDF.',
        bn: 'এই রিপোর্ট ফরম্যাটটি কোনো নির্দিষ্ট এডিটরে পুনরায় খোলা যায় না। CSV, JSON, TXT, DOCX বা PDF হিসেবে এক্সপোর্ট করুন।',
      },
    };
  }

  return {
    supported: false,
    view: null,
    opensInQuickBuilder: false,
    reason: {
      en: 'Unsupported artifact type for in-app editing. Use export actions below.',
      bn: 'এই আর্টিফ্যাক্ট ধরনটি অ্যাপের ভেতর এডিট করার উপযোগী নয়। নিচ থেকে এক্সপোর্ট করুন।',
    },
  };
}
