// Pure client/Node-safe utilities for the 7 new Web Development tools:
// Code Snippet Hub, Live Code Preview, Robots.txt Validator, Sitemap Validator,
// Schema JSON-LD Generator, CSS Grid Generator, Flexbox Generator.

export type SnippetLanguage = 'html' | 'css' | 'bootstrap' | 'tailwind' | 'javascript' | 'php';

export interface CodeSnippet {
  id: string;
  title: string;
  description: string;
  category: string;
  language: SnippetLanguage;
  code: string;
  tags: string[];
  favorite: boolean;
  isBuiltIn?: boolean;
  updatedAt: string;
}

export const BUILT_IN_SNIPPETS: CodeSnippet[] = [
  {
    id: 'builtin-html-semantic',
    title: 'Accessible Semantic Page Shell',
    description: 'HTML5 page landmark layout with skip link, header, main, and footer.',
    category: 'Layout',
    language: 'html',
    code: `<a href="#main-content" class="skip-link">Skip to content</a>\n<header>\n  <nav aria-label="Primary">\n    <a href="/">Brand</a>\n  </nav>\n</header>\n<main id="main-content">\n  <h1>Page Heading</h1>\n  <p>Accessible starter section.</p>\n</main>\n<footer>\n  <p>&copy; 2026 Your Organization</p>\n</footer>`,
    tags: ['html5', 'a11y', 'semantic', 'skip-link'],
    favorite: true,
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'builtin-css-card-grid',
    title: 'Fluid Auto-Fit Card Grid',
    description: 'Responsive CSS Grid that adapts columns automatically with zero media queries.',
    category: 'Layout',
    language: 'css',
    code: `.card-grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));\n  gap: 1.25rem;\n  align-items: stretch;\n}\n.card {\n  padding: 1.25rem;\n  border: 1px solid #e2e8f0;\n  border-radius: 0.75rem;\n  background: #ffffff;\n}`,
    tags: ['css', 'grid', 'responsive'],
    favorite: false,
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'builtin-bootstrap-navbar',
    title: 'Bootstrap 5 Responsive Navbar',
    description: 'Collapsible navigation bar with brand, links, and call-to-action button.',
    category: 'Navigation',
    language: 'bootstrap',
    code: `<nav class="navbar navbar-expand-lg bg-light border-bottom">\n  <div class="container">\n    <a class="navbar-brand fw-semibold" href="#">Brand</a>\n    <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav">\n      <span class="navbar-toggler-icon"></span>\n    </button>\n    <div class="collapse navbar-collapse" id="mainNav">\n      <ul class="navbar-nav ms-auto mb-2 mb-lg-0">\n        <li class="nav-item"><a class="nav-link active" href="#">Home</a></li>\n        <li class="nav-item"><a class="nav-link" href="#">Features</a></li>\n        <li class="nav-item"><a class="btn btn-primary ms-lg-3" href="#">Get Started</a></li>\n      </ul>\n    </div>\n  </div>\n</nav>`,
    tags: ['bootstrap', 'navbar', 'responsive'],
    favorite: false,
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'builtin-tailwind-cta',
    title: 'Tailwind SaaS Feature Card',
    description: 'Clean white bordered card with subtle hover state and crisp typography.',
    category: 'Components',
    language: 'tailwind',
    code: `<article class="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300">\n  <span class="text-xs font-semibold uppercase tracking-wide text-blue-700">Module</span>\n  <h3 class="mt-2 text-lg font-semibold text-slate-900">Automated Reporting</h3>\n  <p class="mt-1.5 text-sm leading-6 text-slate-600">Export structured client reports to CSV, JSON, and PDF in one click.</p>\n</article>`,
    tags: ['tailwind', 'card', 'ui'],
    favorite: true,
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'builtin-js-debounce',
    title: 'Typed Debounce Helper',
    description: 'Prevents excessive calls during live search input or window resizing.',
    category: 'Utilities',
    language: 'javascript',
    code: `export function debounce(fn, delay = 250) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), delay);\n  };\n}\n\nconst onSearch = debounce((query) => {\n  console.log('Searching for:', query);\n}, 300);`,
    tags: ['javascript', 'performance', 'debounce'],
    favorite: false,
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'builtin-php-pdo-prepared',
    title: 'Safe PHP PDO Prepared Query',
    description: 'Parameterized SQL query preventing SQL injection in PHP applications.',
    category: 'Security',
    language: 'php',
    code: `<?php\n$stmt = $pdo->prepare('SELECT id, name FROM users WHERE email = :email LIMIT 1');\n$stmt->execute(['email' => trim($_POST['email'] ?? '')]);\n$user = $stmt->fetch(PDO::FETCH_ASSOC);\n\nif ($user) {\n  echo htmlspecialchars($user['name'], ENT_QUOTES, 'UTF-8');\n}`,
    tags: ['php', 'pdo', 'security', 'sql'],
    favorite: true,
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
];

export function filterAndSortSnippets(
  snippets: CodeSnippet[],
  options: {
    query: string;
    language: 'all' | SnippetLanguage;
    category: string;
    favoritesOnly: boolean;
    sortBy: 'title' | 'recent' | 'favorites';
  }
): CodeSnippet[] {
  const q = options.query.trim().toLowerCase();
  const filtered = snippets.filter((s) => {
    if (options.language !== 'all' && s.language !== options.language) return false;
    if (options.category !== 'all' && s.category !== options.category) return false;
    if (options.favoritesOnly && !s.favorite) return false;
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.language.toLowerCase().includes(q) ||
      s.tags.some((t) => t.toLowerCase().includes(q)) ||
      s.code.toLowerCase().includes(q)
    );
  });
  return [...filtered].sort((a, b) => {
    if (options.sortBy === 'favorites') {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
    }
    if (options.sortBy === 'recent') {
      return b.updatedAt.localeCompare(a.updatedAt);
    }
    return a.title.localeCompare(b.title);
  });
}

export function validateSnippetImportJson(raw: string): {
  ok: boolean;
  snippets: CodeSnippet[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { ok: false, snippets: [], error: 'JSON root must be an array of snippets.' };
    }
    const validLangs = new Set<SnippetLanguage>(['html', 'css', 'bootstrap', 'tailwind', 'javascript', 'php']);
    const normalized: CodeSnippet[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const title = String(obj.title ?? '').trim();
      const code = String(obj.code ?? '');
      const language = String(obj.language ?? '').toLowerCase() as SnippetLanguage;
      if (!title || !code || !validLangs.has(language)) continue;
      normalized.push({
        id: String(obj.id || `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
        title: title.slice(0, 120),
        description: String(obj.description ?? '').slice(0, 400),
        category: String(obj.category ?? 'General').slice(0, 40) || 'General',
        language,
        code,
        tags: Array.isArray(obj.tags) ? obj.tags.map((t) => String(t).slice(0, 30)).slice(0, 10) : [],
        favorite: Boolean(obj.favorite),
        isBuiltIn: false,
        updatedAt: new Date().toISOString().slice(0, 10),
      });
    }
    if (!normalized.length) {
      return { ok: false, snippets: [], error: 'No valid snippets found in JSON file.' };
    }
    return { ok: true, snippets: normalized };
  } catch (err) {
    return { ok: false, snippets: [], error: err instanceof Error ? err.message : 'Invalid JSON.' };
  }
}

export interface CodeToken {
  text: string;
  kind: 'plain' | 'comment' | 'string' | 'keyword' | 'tag' | 'number';
}

const JS_PHP_KEYWORDS = new Set([
  'function', 'const', 'let', 'var', 'return', 'if', 'else', 'for', 'while',
  'export', 'import', 'from', 'new', 'async', 'await', 'try', 'catch', 'echo',
  'class', 'public', 'private', 'static', 'true', 'false', 'null', '<?php',
]);

/** Safe pure-data tokenizer for syntax highlighting (never emits raw HTML). */
export function tokenizeCodeLine(line: string, language: SnippetLanguage): CodeToken[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('<!--')) {
    return [{ text: line, kind: 'comment' }];
  }
  const tokens: CodeToken[] = [];
  const pattern =
    language === 'html' || language === 'bootstrap' || language === 'tailwind'
      ? /(<\/?[a-zA-Z0-9-]+|\/?>|"[^"]*"|'[^']*')/g
      : /("[^"]*"|'[^']*'|`[^`]*`|\b\d+(?:\.\d+)?(?:px|rem|em|%|fr|ms)?\b|<\?php|\b[a-zA-Z_][a-zA-Z0-9_]*\b)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: line.slice(lastIndex, match.index), kind: 'plain' });
    }
    const word = match[0];
    if (word.startsWith('"') || word.startsWith("'") || word.startsWith('`')) {
      tokens.push({ text: word, kind: 'string' });
    } else if (word.startsWith('<') || word === '>' || word === '/>') {
      tokens.push({ text: word, kind: 'tag' });
    } else if (/^\d/.test(word)) {
      tokens.push({ text: word, kind: 'number' });
    } else if (JS_PHP_KEYWORDS.has(word)) {
      tokens.push({ text: word, kind: 'keyword' });
    } else {
      tokens.push({ text: word, kind: 'plain' });
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < line.length) {
    tokens.push({ text: line.slice(lastIndex), kind: 'plain' });
  }
  return tokens;
}

// =============================================================================
// Robots.txt Validator
// =============================================================================

export interface ValidationIssue {
  level: 'error' | 'warning' | 'info';
  line: number;
  message: string;
}

export interface RobotsValidationResult {
  valid: boolean;
  directivesCount: number;
  userAgents: string[];
  sitemaps: string[];
  issues: ValidationIssue[];
}

const SUPPORTED_ROBOTS_DIRECTIVES = new Set([
  'user-agent',
  'allow',
  'disallow',
  'sitemap',
  'crawl-delay',
  'host',
  'clean-param',
]);

export function validateRobotsTxt(content: string): RobotsValidationResult {
  const lines = content.split(/\r?\n/);
  const issues: ValidationIssue[] = [];
  const userAgents: string[] = [];
  const sitemaps: string[] = [];
  let directivesCount = 0;
  let currentAgents: string[] = [];
  let sawRuleInGroup = false;
  const groupAllows = new Set<string>();
  const groupDisallows = new Set<string>();

  lines.forEach((rawLine, index) => {
    const lineNum = index + 1;
    const withoutComment = rawLine.split('#')[0].trim();
    if (!withoutComment) return;

    const colonIdx = withoutComment.indexOf(':');
    if (colonIdx === -1) {
      issues.push({
        level: 'error',
        line: lineNum,
        message: `Missing colon separator in directive "${withoutComment}".`,
      });
      return;
    }

    const directive = withoutComment.slice(0, colonIdx).trim().toLowerCase();
    const value = withoutComment.slice(colonIdx + 1).trim();
    directivesCount += 1;

    if (!SUPPORTED_ROBOTS_DIRECTIVES.has(directive)) {
      issues.push({
        level: 'warning',
        line: lineNum,
        message: `Unsupported or non-standard directive "${directive}". Search engines may ignore it.`,
      });
      return;
    }

    if (directive === 'user-agent') {
      if (!value) {
        issues.push({ level: 'error', line: lineNum, message: 'User-agent directive cannot be empty.' });
        return;
      }
      if (sawRuleInGroup) {
        currentAgents = [];
        sawRuleInGroup = false;
        groupAllows.clear();
        groupDisallows.clear();
      }
      currentAgents.push(value);
      userAgents.push(value);
      return;
    }

    if (directive === 'sitemap') {
      if (!/^https?:\/\/\S+$/i.test(value)) {
        issues.push({ level: 'error', line: lineNum, message: `Sitemap URL "${value}" must be a valid absolute http/https URL.` });
      } else {
        sitemaps.push(value);
      }
      return;
    }

    if (currentAgents.length === 0) {
      issues.push({
        level: 'error',
        line: lineNum,
        message: `"${directive}" appears before any User-agent directive.`,
      });
    }

    if (directive === 'crawl-delay') {
      const n = Number(value);
      if (Number.isNaN(n) || n < 0) {
        issues.push({ level: 'error', line: lineNum, message: `Invalid Crawl-delay "${value}". Must be a non-negative number.` });
      } else if (n > 30) {
        issues.push({ level: 'warning', line: lineNum, message: `Crawl-delay of ${n}s is very high and may slow down crawling.` });
      }
      return;
    }

    if (directive === 'allow' || directive === 'disallow') {
      sawRuleInGroup = true;
      if (value && !value.startsWith('/') && !value.startsWith('*')) {
        issues.push({
          level: 'warning',
          line: lineNum,
          message: `Path "${value}" should start with "/" (or "*").`,
        });
      }
      if (directive === 'disallow' && value === '/') {
        issues.push({
          level: 'warning',
          line: lineNum,
          message: `Rule "Disallow: /" requests blocking all crawling for ${currentAgents.join(', ') || 'this group'}. Verify intent.`,
        });
      }
      if (directive === 'allow') {
        groupAllows.add(value);
        if (value && groupDisallows.has(value)) {
          issues.push({
            level: 'warning',
            line: lineNum,
            message: `Conflicting Allow and Disallow rules for exact path "${value}". Google favors Allow on equal length, but other crawlers may differ.`,
          });
        }
      } else {
        groupDisallows.add(value);
        if (value && groupAllows.has(value)) {
          issues.push({
            level: 'warning',
            line: lineNum,
            message: `Conflicting Disallow and Allow rules for exact path "${value}".`,
          });
        }
      }
    }
  });

  if (directivesCount === 0) {
    issues.push({ level: 'warning', line: 1, message: 'No directives found in robots.txt content.' });
  }
  if (userAgents.length === 0 && directivesCount > 0) {
    issues.push({ level: 'error', line: 1, message: 'No User-agent group declared.' });
  }
  if (sitemaps.length === 0 && directivesCount > 0) {
    issues.push({ level: 'info', line: 1, message: 'No Sitemap directive declared (recommended for discoverability).' });
  }

  return {
    valid: !issues.some((i) => i.level === 'error'),
    directivesCount,
    userAgents: Array.from(new Set(userAgents)),
    sitemaps: Array.from(new Set(sitemaps)),
    issues,
  };
}

// =============================================================================
// XML Sitemap Validator (Node & Browser safe structural parser)
// =============================================================================

export interface SitemapValidationResult {
  valid: boolean;
  type: 'urlset' | 'sitemapindex' | 'unknown';
  namespacePresent: boolean;
  urlCount: number;
  duplicateUrls: string[];
  nestedSitemaps: string[];
  issues: ValidationIssue[];
}

const VALID_CHANGEFREQ = new Set(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never']);

function isValidIsoDate(val: string): boolean {
  return /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(val);
}

export function validateSitemapXml(xml: string): SitemapValidationResult {
  const issues: ValidationIssue[] = [];
  const trimmed = xml.trim();
  if (!trimmed) {
    return {
      valid: false,
      type: 'unknown',
      namespacePresent: false,
      urlCount: 0,
      duplicateUrls: [],
      nestedSitemaps: [],
      issues: [{ level: 'error', line: 1, message: 'XML content is empty.' }],
    };
  }

  if (!trimmed.startsWith('<?xml') && !trimmed.startsWith('<urlset') && !trimmed.startsWith('<sitemapindex')) {
    issues.push({ level: 'error', line: 1, message: 'Document does not start with an XML declaration, <urlset>, or <sitemapindex>.' });
  }

  const isUrlset = /<urlset\b/i.test(trimmed);
  const isIndex = /<sitemapindex\b/i.test(trimmed);
  const type: SitemapValidationResult['type'] = isIndex ? 'sitemapindex' : isUrlset ? 'urlset' : 'unknown';

  if (type === 'unknown') {
    issues.push({ level: 'error', line: 1, message: 'Missing root <urlset> or <sitemapindex> element.' });
  } else if (type === 'urlset' && !/<\/urlset\s*>/i.test(trimmed)) {
    issues.push({ level: 'error', line: 1, message: 'Unclosed <urlset> tag.' });
  } else if (type === 'sitemapindex' && !/<\/sitemapindex\s*>/i.test(trimmed)) {
    issues.push({ level: 'error', line: 1, message: 'Unclosed <sitemapindex> tag.' });
  }

  const namespacePresent = /xmlns\s*=\s*["']https?:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9["']/i.test(trimmed);
  if (!namespacePresent) {
    issues.push({
      level: 'warning',
      line: 1,
      message: 'Missing standard sitemap namespace (http://www.sitemaps.org/schemas/sitemap/0.9).',
    });
  }

  const seenUrls = new Set<string>();
  const duplicates = new Set<string>();
  const nestedSitemaps: string[] = [];
  const blockRegex = type === 'sitemapindex' ? /<sitemap\b[^>]*>([\s\S]*?)<\/sitemap>/gi : /<url\b[^>]*>([\s\S]*?)<\/url>/gi;
  let blockMatch: RegExpExecArray | null;
  let urlCount = 0;

  while ((blockMatch = blockRegex.exec(trimmed)) !== null) {
    urlCount += 1;
    const body = blockMatch[1];
    const lineApprox = trimmed.slice(0, blockMatch.index).split('\n').length;

    const locMatch = /<loc>\s*([\s\S]*?)\s*<\/loc>/i.exec(body);
    if (!locMatch || !locMatch[1].trim()) {
      issues.push({ level: 'error', line: lineApprox, message: `Entry #${urlCount} is missing a <loc> value.` });
    } else {
      const loc = locMatch[1].trim();
      try {
        const parsed = new URL(loc);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          issues.push({ level: 'error', line: lineApprox, message: `Invalid URL protocol in <loc>: "${loc}".` });
        }
      } catch {
        issues.push({ level: 'error', line: lineApprox, message: `Malformed URL in <loc>: "${loc}".` });
      }
      if (seenUrls.has(loc)) {
        duplicates.add(loc);
        issues.push({ level: 'warning', line: lineApprox, message: `Duplicate URL detected: "${loc}".` });
      } else {
        seenUrls.add(loc);
      }
      if (type === 'sitemapindex') {
        nestedSitemaps.push(loc);
      }
    }

    const lastmodMatch = /<lastmod>\s*([\s\S]*?)\s*<\/lastmod>/i.exec(body);
    if (lastmodMatch && lastmodMatch[1].trim() && !isValidIsoDate(lastmodMatch[1].trim())) {
      issues.push({
        level: 'warning',
        line: lineApprox,
        message: `Invalid <lastmod> date format "${lastmodMatch[1].trim()}". Use ISO 8601 (YYYY-MM-DD).`,
      });
    }

    const cfMatch = /<changefreq>\s*([\s\S]*?)\s*<\/changefreq>/i.exec(body);
    if (cfMatch && cfMatch[1].trim() && !VALID_CHANGEFREQ.has(cfMatch[1].trim().toLowerCase())) {
      issues.push({
        level: 'warning',
        line: lineApprox,
        message: `Invalid <changefreq> value "${cfMatch[1].trim()}".`,
      });
    }

    const prMatch = /<priority>\s*([\s\S]*?)\s*<\/priority>/i.exec(body);
    if (prMatch && prMatch[1].trim()) {
      const pr = Number(prMatch[1].trim());
      if (Number.isNaN(pr) || pr < 0 || pr > 1) {
        issues.push({
          level: 'warning',
          line: lineApprox,
          message: `Invalid <priority> value "${prMatch[1].trim()}". Must be between 0.0 and 1.0.`,
        });
      }
    }
  }

  if (type !== 'unknown' && urlCount === 0) {
    issues.push({ level: 'warning', line: 1, message: 'No <url> or <sitemap> entries found.' });
  }

  return {
    valid: !issues.some((i) => i.level === 'error'),
    type,
    namespacePresent,
    urlCount,
    duplicateUrls: Array.from(duplicates),
    nestedSitemaps,
    issues,
  };
}

// =============================================================================
// Schema JSON-LD Generator (14 Types — never fabricates factual details)
// =============================================================================

export type SchemaType =
  | 'Organization'
  | 'LocalBusiness'
  | 'Person'
  | 'WebSite'
  | 'WebPage'
  | 'Article'
  | 'BlogPosting'
  | 'Product'
  | 'Service'
  | 'Event'
  | 'Course'
  | 'FAQPage'
  | 'BreadcrumbList'
  | 'JobPosting';

export const SCHEMA_TYPES: SchemaType[] = [
  'Organization',
  'LocalBusiness',
  'Person',
  'WebSite',
  'WebPage',
  'Article',
  'BlogPosting',
  'Product',
  'Service',
  'Event',
  'Course',
  'FAQPage',
  'BreadcrumbList',
  'JobPosting',
];

export function buildSchemaJsonLd(type: SchemaType, fields: Record<string, string>): Record<string, unknown> {
  const clean = (key: string) => (fields[key] ?? '').trim();
  const base: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': type,
  };

  if (type === 'FAQPage') {
    const pairs = clean('faqItems')
      .split('\n')
      .map((line) => line.split('|').map((s) => s.trim()))
      .filter(([q, a]) => Boolean(q && a));
    base.mainEntity = pairs.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    }));
    return base;
  }

  if (type === 'BreadcrumbList') {
    const items = clean('breadcrumbItems')
      .split('\n')
      .map((line) => line.split('|').map((s) => s.trim()))
      .filter(([name, url]) => Boolean(name && url));
    base.itemListElement = items.map(([name, item], idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name,
      item,
    }));
    return base;
  }

  const mapSimple = (jsonKey: string, fieldKey: string) => {
    const val = clean(fieldKey);
    if (val) base[jsonKey] = val;
  };

  mapSimple('name', 'name');
  mapSimple('url', 'url');
  mapSimple('description', 'description');

  if (type === 'Organization' || type === 'LocalBusiness') {
    mapSimple('logo', 'logo');
    mapSimple('telephone', 'telephone');
    if (clean('address')) {
      base.address = { '@type': 'PostalAddress', streetAddress: clean('address') };
    }
  } else if (type === 'Person') {
    mapSimple('jobTitle', 'jobTitle');
    mapSimple('worksFor', 'organization');
  } else if (type === 'Article' || type === 'BlogPosting') {
    mapSimple('headline', 'headline');
    mapSimple('datePublished', 'datePublished');
    mapSimple('dateModified', 'dateModified');
    if (clean('authorName')) base.author = { '@type': 'Person', name: clean('authorName') };
    mapSimple('image', 'image');
  } else if (type === 'Product') {
    mapSimple('sku', 'sku');
    mapSimple('image', 'image');
    if (clean('price') || clean('currency')) {
      base.offers = {
        '@type': 'Offer',
        ...(clean('price') ? { price: clean('price') } : {}),
        ...(clean('currency') ? { priceCurrency: clean('currency') } : {}),
        ...(clean('url') ? { url: clean('url') } : {}),
      };
    }
  } else if (type === 'Service') {
    mapSimple('serviceType', 'serviceType');
    mapSimple('areaServed', 'areaServed');
    if (clean('provider')) base.provider = { '@type': 'Organization', name: clean('provider') };
  } else if (type === 'Event') {
    mapSimple('startDate', 'startDate');
    mapSimple('endDate', 'endDate');
    if (clean('location')) base.location = { '@type': 'Place', name: clean('location') };
  } else if (type === 'Course') {
    if (clean('provider')) base.provider = { '@type': 'Organization', name: clean('provider') };
  } else if (type === 'JobPosting') {
    mapSimple('title', 'title');
    mapSimple('datePosted', 'datePosted');
    mapSimple('validThrough', 'validThrough');
    mapSimple('employmentType', 'employmentType');
    if (clean('hiringOrganization')) {
      base.hiringOrganization = { '@type': 'Organization', name: clean('hiringOrganization') };
    }
    if (clean('location')) {
      base.jobLocation = { '@type': 'Place', address: clean('location') };
    }
  }

  return base;
}

// =============================================================================
// CSS Grid & Flexbox Code Generators
// =============================================================================

export interface GridConfig {
  columns: number;
  rows: number;
  colTemplate: string;
  rowTemplate: string;
  gap: number;
  justifyItems: 'stretch' | 'start' | 'center' | 'end';
  alignItems: 'stretch' | 'start' | 'center' | 'end';
  mobileColumns: number;
  tabletColumns: number;
}

export function generateCssGridCode(cfg: GridConfig): { html: string; css: string } {
  const itemCount = Math.max(1, cfg.columns * cfg.rows);
  const items = Array.from({ length: itemCount }, (_, i) => `  <div class="grid-item">Item ${i + 1}</div>`).join('\n');
  const html = `<div class="custom-grid">\n${items}\n</div>`;
  const css = `.custom-grid {\n  display: grid;\n  grid-template-columns: ${cfg.colTemplate || `repeat(${cfg.columns}, 1fr)`};\n  grid-template-rows: ${cfg.rowTemplate || `repeat(${cfg.rows}, minmax(80px, auto))`};\n  gap: ${cfg.gap}px;\n  justify-items: ${cfg.justifyItems};\n  align-items: ${cfg.alignItems};\n}\n\n@media (max-width: 1024px) {\n  .custom-grid {\n    grid-template-columns: repeat(${cfg.tabletColumns}, 1fr);\n  }\n}\n\n@media (max-width: 640px) {\n  .custom-grid {\n    grid-template-columns: repeat(${cfg.mobileColumns}, 1fr);\n  }\n}`;
  return { html, css };
}

export interface FlexItemConfig {
  label: string;
  grow: number;
  shrink: number;
  basis: string;
}

export interface FlexConfig {
  direction: 'row' | 'row-reverse' | 'column' | 'column-reverse';
  wrap: 'nowrap' | 'wrap' | 'wrap-reverse';
  justifyContent: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around' | 'space-evenly';
  alignItems: 'stretch' | 'flex-start' | 'center' | 'flex-end' | 'baseline';
  alignContent: 'stretch' | 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around';
  gap: number;
  items: FlexItemConfig[];
}

export function generateFlexboxCode(cfg: FlexConfig): { html: string; css: string } {
  const htmlItems = cfg.items
    .map((item, i) => `  <div class="flex-item flex-item-${i + 1}">${item.label}</div>`)
    .join('\n');
  const itemRules = cfg.items
    .map(
      (item, i) =>
        `.flex-item-${i + 1} {\n  flex: ${item.grow} ${item.shrink} ${item.basis || 'auto'};\n}`
    )
    .join('\n');
  const html = `<div class="custom-flex">\n${htmlItems}\n</div>`;
  const css = `.custom-flex {\n  display: flex;\n  flex-direction: ${cfg.direction};\n  flex-wrap: ${cfg.wrap};\n  justify-content: ${cfg.justifyContent};\n  align-items: ${cfg.alignItems};\n  align-content: ${cfg.alignContent};\n  gap: ${cfg.gap}px;\n}\n\n${itemRules}`;
  return { html, css };
}
