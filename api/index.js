// server/app.ts
import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient as createClient3 } from "@supabase/supabase-js";
import { z as z6 } from "zod";

// src/config/toolRegistry.ts
var TOOL_REGISTRY = [
  // Web Development Tools (6)
  {
    id: "json-formatter",
    slug: "json-formatter-validator",
    category: "web_dev",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Week 3", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09E9" },
    status: "active",
    viewId: "json_formatter",
    name: { en: "JSON Formatter & Validator", bn: "JSON \u09AB\u09B0\u09AE\u09CD\u09AF\u09BE\u099F\u09BE\u09B0 \u0993 \u09AD\u09CD\u09AF\u09BE\u09B2\u09BF\u09A1\u09C7\u099F\u09B0" },
    shortDescription: {
      en: "Validate, pretty-print, minify, and inspect structured JSON payloads safely in the browser.",
      bn: "\u09AC\u09CD\u09B0\u09BE\u0989\u099C\u09BE\u09B0\u09C7\u0987 \u09A8\u09BF\u09B0\u09BE\u09AA\u09A6\u09C7 JSON \u09A1\u09C7\u099F\u09BE \u09AF\u09BE\u099A\u09BE\u0987, \u09AB\u09B0\u09AE\u09CD\u09AF\u09BE\u099F, \u09AE\u09BF\u09A8\u09BF\u09AB\u09BE\u0987 \u098F\u09AC\u0982 \u09AA\u09B0\u09BF\u09A6\u09B0\u09CD\u09B6\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Will include syntax diagnostics with line numbers, collapsible tree preview, key sorting, and one-click export without transmitting payloads to external servers.",
      bn: "\u09B2\u09BE\u0987\u09A8 \u09A8\u09AE\u09CD\u09AC\u09B0\u09B8\u09B9 \u09B8\u09BF\u09A8\u099F\u09CD\u09AF\u09BE\u0995\u09CD\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF \u09B6\u09A8\u09BE\u0995\u09CD\u09A4\u0995\u09B0\u09A3, \u0995\u09B2\u09BE\u09AA\u09B8\u09BF\u09AC\u09B2 \u099F\u09CD\u09B0\u09BF \u09AD\u09BF\u0989, \u0995\u09BF-\u09B8\u09B0\u09CD\u099F\u09BF\u0982 \u098F\u09AC\u0982 \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F \u09B8\u09C1\u09AC\u09BF\u09A7\u09BE \u09A5\u09BE\u0995\u09AC\u09C7\u0964"
    },
    iconKey: "braces",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["json", "format", "validate", "api", "payload", "developer", "\u099C\u09C7\u09B8\u09A8"],
    deliverables: [
      { en: "Client-side parser with line-level error reporting", bn: "\u09B2\u09BE\u0987\u09A8-\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F\u09BF\u0982\u09B8\u09B9 \u09AA\u09BE\u09B0\u09CD\u09B8\u09BE\u09B0" },
      { en: "Pretty-print and minify output toggle", bn: "\u09AA\u09CD\u09B0\u09BF\u099F\u09BF-\u09AA\u09CD\u09B0\u09BF\u09A8\u09CD\u099F \u0993 \u09AE\u09BF\u09A8\u09BF\u09AB\u09BE\u0987 \u099F\u0997\u09B2" }
    ]
  },
  {
    id: "meta-og-inspector",
    slug: "meta-open-graph-builder",
    category: "web_dev",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Week 3", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09E9" },
    status: "active",
    viewId: "seo_audit",
    name: { en: "Page Audit & SEO Helpers", bn: "\u09AA\u09C7\u099C \u0985\u09A1\u09BF\u099F \u0993 \u098F\u09B8\u0987\u0993 \u09B9\u09C7\u09B2\u09CD\u09AA\u09BE\u09B0" },
    shortDescription: {
      en: "Audit pages, preview Meta/OpenGraph cards, run CRO and technical SEO checklists, and export client reports.",
      bn: "\u09AA\u09C7\u099C \u0985\u09A1\u09BF\u099F, \u09AE\u09C7\u099F\u09BE/\u0993\u09AA\u09C7\u09A8 \u0997\u09CD\u09B0\u09BE\u09AB \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989, CRO \u0993 \u099F\u09C7\u0995\u09A8\u09BF\u0995\u09CD\u09AF\u09BE\u09B2 \u098F\u09B8\u0987\u0993 \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F \u098F\u09AC\u0982 \u0995\u09CD\u09B2\u09BE\u09AF\u09BC\u09C7\u09A8\u09CD\u099F \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Live Phase 2 workbench combining Page Audit, Meta title/description SERP preview, OpenGraph card preview, CRO checklist, technical SEO checks, and copy-ready HTML snippet generation.",
      bn: "\u09B8\u0995\u09CD\u09B0\u09BF\u09AF\u09BC \u09A7\u09BE\u09AA \u09E8 \u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09AC\u09C7\u099E\u09CD\u099A \u09AF\u09C7\u0996\u09BE\u09A8\u09C7 \u09AA\u09C7\u099C \u0985\u09A1\u09BF\u099F, \u09AE\u09C7\u099F\u09BE/\u0993\u09AA\u09C7\u09A8 \u0997\u09CD\u09B0\u09BE\u09AB \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989, CRO \u0993 \u099F\u09C7\u0995\u09A8\u09BF\u0995\u09CD\u09AF\u09BE\u09B2 \u098F\u09B8\u0987\u0993 \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F \u098F\u09AC\u0982 \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F \u09B8\u09C1\u09AC\u09BF\u09A7\u09BE \u09B0\u09AF\u09BC\u09C7\u099B\u09C7\u0964"
    },
    iconKey: "globe",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["html", "meta", "og", "open graph", "seo", "audit", "cro", "head", "tags", "\u098F\u09B8\u0987\u0993", "\u0985\u09A1\u09BF\u099F"],
    deliverables: [
      { en: "Live Meta SERP & OpenGraph card previews", bn: "\u09B2\u09BE\u0987\u09AD \u09AE\u09C7\u099F\u09BE SERP \u0993 \u0993\u09AA\u09C7\u09A8 \u0997\u09CD\u09B0\u09BE\u09AB \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989" },
      { en: "Weighted Page, CRO & Technical SEO checklists", bn: "\u09B8\u09CD\u0995\u09CB\u09B0\u09BF\u0982\u09B8\u09B9 \u09AA\u09C7\u099C, CRO \u0993 \u099F\u09C7\u0995\u09A8\u09BF\u0995\u09CD\u09AF\u09BE\u09B2 \u098F\u09B8\u0987\u0993 \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F" }
    ]
  },
  {
    id: "woocommerce-helpers",
    slug: "woocommerce-helpers",
    category: "web_dev",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Week 3\u20134", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09E9\u2013\u09EA" },
    status: "active",
    viewId: "woocommerce",
    name: { en: "WooCommerce Helpers", bn: "WooCommerce \u09B9\u09C7\u09B2\u09CD\u09AA\u09BE\u09B0" },
    shortDescription: {
      en: "Format product import CSV catalogs, browse hooks and shortcodes, and track staging-to-live migrations.",
      bn: "\u09AA\u09CD\u09B0\u09CB\u09A1\u09BE\u0995\u09CD\u099F CSV \u0995\u09CD\u09AF\u09BE\u099F\u09BE\u09B2\u0997 \u09AB\u09B0\u09AE\u09CD\u09AF\u09BE\u099F \u0995\u09B0\u09C1\u09A8, \u09B9\u09C1\u0995 \u0993 \u09B6\u09B0\u09CD\u099F\u0995\u09CB\u09A1 \u09A6\u09C7\u0996\u09C1\u09A8 \u098F\u09AC\u0982 \u09B8\u09CD\u099F\u09C7\u099C\u09BF\u0982-\u099F\u09C1-\u09B2\u09BE\u0987\u09AD \u09AE\u09BE\u0987\u0997\u09CD\u09B0\u09C7\u09B6\u09A8 \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0 \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Dedicated Phase 2 workbench for WooCommerce store builders with CSV schema validation, formula-safe exports, searchable action/filter hooks, shortcode examples, and deployment QA checklists.",
      bn: "WooCommerce \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09BE\u09B0\u09A6\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF CSV \u09AD\u09CD\u09AF\u09BE\u09B2\u09BF\u09A1\u09C7\u09B6\u09A8, \u09A8\u09BF\u09B0\u09BE\u09AA\u09A6 \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F, \u09B9\u09C1\u0995 \u0993 \u09B6\u09B0\u09CD\u099F\u0995\u09CB\u09A1 \u09B0\u09C7\u09AB\u09BE\u09B0\u09C7\u09A8\u09CD\u09B8 \u098F\u09AC\u0982 \u09A1\u09BF\u09AA\u09CD\u09B2\u09AF\u09BC\u09AE\u09C7\u09A8\u09CD\u099F \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F\u0964"
    },
    iconKey: "shoppingBag",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["woocommerce", "wordpress", "csv", "catalog", "hooks", "shortcode", "staging", "\u0989\u0995\u09AE\u09BE\u09B0\u09CD\u09B8"],
    deliverables: [
      { en: "Product CSV formatter with validation & export", bn: "\u09AD\u09CD\u09AF\u09BE\u09B2\u09BF\u09A1\u09C7\u09B6\u09A8 \u0993 \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F\u09B8\u09B9 \u09AA\u09CD\u09B0\u09CB\u09A1\u09BE\u0995\u09CD\u099F CSV \u09AB\u09B0\u09AE\u09CD\u09AF\u09BE\u099F\u09BE\u09B0" },
      { en: "Hooks, shortcodes & staging-to-live checklist", bn: "\u09B9\u09C1\u0995, \u09B6\u09B0\u09CD\u099F\u0995\u09CB\u09A1 \u0993 \u09B8\u09CD\u099F\u09C7\u099C\u09BF\u0982-\u099F\u09C1-\u09B2\u09BE\u0987\u09AD \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F" }
    ]
  },
  {
    id: "responsive-breakpoint-checker",
    slug: "responsive-layout-checker",
    category: "web_dev",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Week 4", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09EA" },
    status: "active",
    viewId: "breakpoint_lab",
    name: { en: "Responsive Grid & Breakpoint Lab", bn: "\u09B0\u09C7\u09B8\u09AA\u09A8\u09CD\u09B8\u09BF\u09AD \u0997\u09CD\u09B0\u09BF\u09A1 \u0993 \u09AC\u09CD\u09B0\u09C7\u0995\u09AA\u09AF\u09BC\u09C7\u09A8\u09CD\u099F \u09B2\u09CD\u09AF\u09BE\u09AC" },
    shortDescription: {
      en: "Calculate CSS grid columns, fluid type clamps, and spacing tokens across viewports.",
      bn: "\u09AC\u09BF\u09AD\u09BF\u09A8\u09CD\u09A8 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u09B8\u09BE\u0987\u099C\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF CSS \u0997\u09CD\u09B0\u09BF\u09A1 \u0995\u09B2\u09BE\u09AE, \u09AB\u09CD\u09B2\u09C1\u0987\u09A1 \u099F\u09BE\u0987\u09AA \u098F\u09AC\u0982 \u09B8\u09CD\u09AA\u09C7\u09B8\u09BF\u0982 \u099F\u09CB\u0995\u09C7\u09A8 \u09B9\u09BF\u09B8\u09BE\u09AC \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Interactive layout calculator tailored to Tailwind v4 breakpoints with copyable CSS clamp() and grid utility formulas.",
      bn: "Tailwind v4 \u09AC\u09CD\u09B0\u09C7\u0995\u09AA\u09AF\u09BC\u09C7\u09A8\u09CD\u099F \u0985\u09A8\u09C1\u09AF\u09BE\u09AF\u09BC\u09C0 \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u09C7\u0995\u09CD\u099F\u09BF\u09AD \u0997\u09CD\u09B0\u09BF\u09A1 \u0995\u09CD\u09AF\u09BE\u09B2\u0995\u09C1\u09B2\u09C7\u099F\u09B0 \u0993 CSS clamp() \u0986\u0989\u099F\u09AA\u09C1\u099F\u0964"
    },
    iconKey: "layout",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["css", "responsive", "grid", "tailwind", "breakpoint", "clamp"],
    deliverables: [
      { en: "Viewport-scaled clamp() generator", bn: "\u09AD\u09BF\u0989\u09AA\u09CB\u09B0\u09CD\u099F \u09B8\u09CD\u0995\u09C7\u09B2\u09A1 clamp() \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0" },
      { en: "Tailwind spacing & container reference", bn: "Tailwind \u09B8\u09CD\u09AA\u09C7\u09B8\u09BF\u0982 \u0993 \u0995\u09A8\u09CD\u099F\u09C7\u0987\u09A8\u09BE\u09B0 \u09B0\u09C7\u09AB\u09BE\u09B0\u09C7\u09A8\u09CD\u09B8" }
    ]
  },
  {
    id: "api-route-blueprint",
    slug: "api-endpoint-blueprint",
    category: "web_dev",
    phase: 1,
    phaseWeekLabel: { en: "Phase 1 \xB7 Week 2", bn: "\u09A7\u09BE\u09AA \u09E7 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09E8" },
    status: "active",
    viewId: "api_registry",
    name: { en: "API Contract Registry", bn: "\u098F\u09AA\u09BF\u0986\u0987 \u0995\u09A8\u09CD\u099F\u09CD\u09B0\u09BE\u0995\u09CD\u099F \u09B0\u09C7\u099C\u09BF\u09B8\u09CD\u099F\u09CD\u09B0\u09BF" },
    shortDescription: {
      en: "Searchable reference for every server-side /api/* endpoint, auth guard, validation schema, and rate limit.",
      bn: "\u09AA\u09CD\u09B0\u09A4\u09BF\u099F\u09BF \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0-\u09B8\u09BE\u0987\u09A1 /api/* \u098F\u09A8\u09CD\u09A1\u09AA\u09AF\u09BC\u09C7\u09A8\u09CD\u099F, \u0985\u09A5 \u0997\u09BE\u09B0\u09CD\u09A1, \u09AD\u09CD\u09AF\u09BE\u09B2\u09BF\u09A1\u09C7\u09B6\u09A8 \u09B8\u09CD\u0995\u09BF\u09AE\u09BE \u098F\u09AC\u0982 \u09B0\u09C7\u099F \u09B2\u09BF\u09AE\u09BF\u099F\u09C7\u09B0 \u09B8\u09BE\u09B0\u09CD\u099A\u09AF\u09CB\u0997\u09CD\u09AF \u09B0\u09C7\u09AB\u09BE\u09B0\u09C7\u09A8\u09CD\u09B8\u0964"
    },
    detailedScope: {
      en: "Dedicated workbench synced directly with our Express API routes covering system health, auth role verification, workspace members, protected AI generation, and read-only SQL migration previews.",
      bn: "Express API \u09B0\u09C1\u099F\u09C7\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09B8\u09B0\u09BE\u09B8\u09B0\u09BF \u09AF\u09C1\u0995\u09CD\u09A4 \u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09AC\u09C7\u099E\u09CD\u099A \u09AF\u09C7\u0996\u09BE\u09A8\u09C7 \u09B9\u09C7\u09B2\u09A5, \u0985\u09A5, \u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09B8\u09CD\u09AA\u09C7\u09B8 \u09B8\u09A6\u09B8\u09CD\u09AF, \u098F\u0986\u0987 \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u09B6\u09A8 \u098F\u09AC\u0982 SQL \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989 \u098F\u09A8\u09CD\u09A1\u09AA\u09AF\u09BC\u09C7\u09A8\u09CD\u099F \u09A8\u09A5\u09BF\u09AD\u09C1\u0995\u09CD\u09A4 \u0986\u099B\u09C7\u0964"
    },
    iconKey: "code",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["api", "rest", "express", "schema", "zod", "backend", "endpoint"],
    deliverables: [
      { en: "Live /api/health, /api/tools, /api/roles endpoints", bn: "\u09B2\u09BE\u0987\u09AD /api/health, /api/tools, /api/roles \u098F\u09A8\u09CD\u09A1\u09AA\u09AF\u09BC\u09C7\u09A8\u09CD\u099F" },
      { en: "Zero secret exposure boundary check", bn: "\u09B8\u09BF\u0995\u09CD\u09B0\u09C7\u099F \u09B8\u09C1\u09B0\u0995\u09CD\u09B7\u09BE \u09AC\u09BE\u0989\u09A8\u09CD\u09A1\u09BE\u09B0\u09BF \u09AF\u09BE\u099A\u09BE\u0987" }
    ]
  },
  {
    id: "performance-checklist",
    slug: "web-vitals-checklist",
    category: "web_dev",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Week 5", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09EB" },
    status: "active",
    viewId: "web_vitals",
    name: { en: "Launch & Web Vitals Audit", bn: "\u09B2\u099E\u09CD\u099A \u0993 \u0993\u09AF\u09BC\u09C7\u09AC \u09AD\u09BE\u0987\u099F\u09BE\u09B2\u09B8 \u0985\u09A1\u09BF\u099F" },
    shortDescription: {
      en: "Pre-deployment engineering checklist covering accessibility, SEO, caching, and Core Web Vitals.",
      bn: "\u09A1\u09BF\u09AA\u09CD\u09B2\u09AF\u09BC\u09AE\u09C7\u09A8\u09CD\u099F\u09C7\u09B0 \u0986\u0997\u09C7 \u0985\u09CD\u09AF\u09BE\u0995\u09CD\u09B8\u09C7\u09B8\u09BF\u09AC\u09BF\u09B2\u09BF\u099F\u09BF, \u098F\u09B8\u0987\u0993, \u0995\u09CD\u09AF\u09BE\u09B6\u09BF\u0982 \u098F\u09AC\u0982 \u09AA\u09BE\u09B0\u09AB\u09B0\u09AE\u09CD\u09AF\u09BE\u09A8\u09CD\u09B8 \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F\u0964"
    },
    detailedScope: {
      en: "Structured release sign-off workflow persisting audit passes per workspace project once Supabase PostgreSQL is connected.",
      bn: "Supabase PostgreSQL \u09B8\u0982\u09AF\u09C1\u0995\u09CD\u09A4 \u09B9\u09B2\u09C7 \u09AA\u09CD\u09B0\u099C\u09C7\u0995\u09CD\u099F-\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 \u09B0\u09BF\u09B2\u09BF\u099C \u09B8\u09BE\u0987\u09A8-\u0985\u09AB \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3\u09C7\u09B0 \u09AC\u09CD\u09AF\u09AC\u09B8\u09CD\u09A5\u09BE\u0964"
    },
    iconKey: "gauge",
    requiredPermission: "tools:web_dev",
    minimumRole: "admin_trainer",
    keywords: ["performance", "vitals", "lighthouse", "accessibility", "launch", "audit"],
    deliverables: [
      { en: "Categorized engineering QA checklist", bn: "\u09AC\u09BF\u09AD\u09BE\u0997-\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 \u0987\u099E\u09CD\u099C\u09BF\u09A8\u09BF\u09AF\u09BC\u09BE\u09B0\u09BF\u0982 QA \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F" },
      { en: "Printable sign-off summary", bn: "\u09AA\u09CD\u09B0\u09BF\u09A8\u09CD\u099F-\u0989\u09AA\u09AF\u09CB\u0997\u09C0 \u09B8\u09BE\u0987\u09A8-\u0985\u09AB \u09B8\u09BE\u09B0\u09B8\u0982\u0995\u09CD\u09B7\u09C7\u09AA" }
    ]
  },
  {
    id: "code-snippet-hub",
    slug: "code-snippet-hub",
    category: "web_dev",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Web Dev", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u0993\u09AF\u09BC\u09C7\u09AC \u09A1\u09C7\u09AD" },
    status: "active",
    viewId: "snippet_hub",
    name: { en: "Code & Snippet Hub", bn: "\u0995\u09CB\u09A1 \u0993 \u09B8\u09CD\u09A8\u09BF\u09AA\u09C7\u099F \u09B9\u09BE\u09AC" },
    shortDescription: {
      en: "Searchable library of HTML, CSS, Bootstrap, Tailwind, JavaScript, and PHP snippets with syntax highlighting and JSON import/export.",
      bn: "\u09B8\u09BF\u09A8\u099F\u09CD\u09AF\u09BE\u0995\u09CD\u09B8 \u09B9\u09BE\u0987\u09B2\u09BE\u0987\u099F\u09BF\u0982 \u0993 JSON \u0987\u09AE\u09AA\u09CB\u09B0\u09CD\u099F/\u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F\u09B8\u09B9 HTML, CSS, Bootstrap, Tailwind, JavaScript \u098F\u09AC\u0982 PHP \u09B8\u09CD\u09A8\u09BF\u09AA\u09C7\u099F \u09B2\u09BE\u0987\u09AC\u09CD\u09B0\u09C7\u09B0\u09BF\u0964"
    },
    detailedScope: {
      en: "Includes built-in starter snippets, custom add/edit/delete, favorites, category filters, sorting, and safe client-side token highlighting.",
      bn: "\u09AC\u09BF\u09B2\u09CD\u099F-\u0987\u09A8 \u0989\u09A6\u09BE\u09B9\u09B0\u09A3, \u0995\u09BE\u09B8\u09CD\u099F\u09AE \u09B8\u09CD\u09A8\u09BF\u09AA\u09C7\u099F \u09A4\u09C8\u09B0\u09BF/\u09B8\u09AE\u09CD\u09AA\u09BE\u09A6\u09A8\u09BE/\u09AE\u09C1\u099B\u09BE, \u09AB\u09C7\u09AD\u09BE\u09B0\u09BF\u099F, \u0995\u09CD\u09AF\u09BE\u099F\u09BE\u0997\u09B0\u09BF \u09AB\u09BF\u09B2\u09CD\u099F\u09BE\u09B0 \u0993 \u09A8\u09BF\u09B0\u09BE\u09AA\u09A6 \u09B8\u09BF\u09A8\u099F\u09CD\u09AF\u09BE\u0995\u09CD\u09B8 \u09B9\u09BE\u0987\u09B2\u09BE\u0987\u099F\u09BF\u0982\u0964"
    },
    iconKey: "fileCode",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["snippet", "code", "html", "css", "bootstrap", "tailwind", "javascript", "php", "\u0995\u09CB\u09A1", "\u09B8\u09CD\u09A8\u09BF\u09AA\u09C7\u099F"],
    deliverables: [
      { en: "6 language libraries with custom CRUD", bn: "\u09EC\u099F\u09BF \u09AD\u09BE\u09B7\u09BE\u09B0 \u0995\u09BE\u09B8\u09CD\u099F\u09AE \u09B8\u09CD\u09A8\u09BF\u09AA\u09C7\u099F \u09B2\u09BE\u0987\u09AC\u09CD\u09B0\u09C7\u09B0\u09BF" },
      { en: "JSON import/export & favorites", bn: "JSON \u0987\u09AE\u09AA\u09CB\u09B0\u09CD\u099F/\u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F \u0993 \u09AB\u09C7\u09AD\u09BE\u09B0\u09BF\u099F" }
    ]
  },
  {
    id: "live-code-preview",
    slug: "live-code-preview",
    category: "web_dev",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Web Dev", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u0993\u09AF\u09BC\u09C7\u09AC \u09A1\u09C7\u09AD" },
    status: "active",
    viewId: "live_preview",
    name: { en: "Live Code Preview", bn: "\u09B2\u09BE\u0987\u09AD \u0995\u09CB\u09A1 \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989" },
    shortDescription: {
      en: "Sandboxed browser playground for HTML, CSS, and JavaScript with responsive desktop, tablet, and mobile preview.",
      bn: "\u09A1\u09C7\u09B8\u09CD\u0995\u099F\u09AA, \u099F\u09CD\u09AF\u09BE\u09AC\u09B2\u09C7\u099F \u0993 \u09AE\u09CB\u09AC\u09BE\u0987\u09B2 \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989\u09B8\u09B9 HTML, CSS \u0993 JavaScript-\u098F\u09B0 \u09B8\u09CD\u09AF\u09BE\u09A8\u09CD\u09A1\u09AC\u0995\u09CD\u09B8\u09A1 \u09AA\u09CD\u09B2\u09C7\u0997\u09CD\u09B0\u09BE\u0989\u09A8\u09CD\u09A1\u0964"
    },
    detailedScope: {
      en: "Runs user code inside a restricted sandboxed iframe (allow-scripts only, no same-origin) with runtime error capture, starter templates, save/reopen, and HTML export.",
      bn: "\u09B8\u09C1\u09B0\u0995\u09CD\u09B7\u09BF\u09A4 \u09B8\u09CD\u09AF\u09BE\u09A8\u09CD\u09A1\u09AC\u0995\u09CD\u09B8\u09A1 \u0986\u0987\u09AB\u09CD\u09B0\u09C7\u09AE\u09C7 \u09B0\u09BE\u09A8\u099F\u09BE\u0987\u09AE \u098F\u09B0\u09B0 \u0995\u09CD\u09AF\u09BE\u09AA\u099A\u09BE\u09B0, \u099F\u09C7\u09AE\u09AA\u09CD\u09B2\u09C7\u099F, \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0993 \u09A1\u09BE\u0989\u09A8\u09B2\u09CB\u09A1 \u09B8\u09C1\u09AC\u09BF\u09A7\u09BE\u0964"
    },
    iconKey: "play",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["playground", "preview", "html", "css", "js", "sandbox", "live", "\u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989"],
    deliverables: [
      { en: "Isolated sandboxed iframe execution", bn: "\u09AC\u09BF\u099A\u09CD\u099B\u09BF\u09A8\u09CD\u09A8 \u09B8\u09CD\u09AF\u09BE\u09A8\u09CD\u09A1\u09AC\u0995\u09CD\u09B8\u09A1 \u0986\u0987\u09AB\u09CD\u09B0\u09C7\u09AE \u098F\u0995\u09CD\u09B8\u09BF\u0995\u09BF\u0989\u09B6\u09A8" },
      { en: "Responsive viewports & saved projects", bn: "\u09B0\u09C7\u09B8\u09AA\u09A8\u09CD\u09B8\u09BF\u09AD \u09AD\u09BF\u0989\u09AA\u09CB\u09B0\u09CD\u099F \u0993 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4 \u09AA\u09CD\u09B0\u099C\u09C7\u0995\u09CD\u099F" }
    ]
  },
  {
    id: "robots-txt-validator",
    slug: "robots-txt-validator",
    category: "web_dev",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Technical SEO", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u099F\u09C7\u0995\u09A8\u09BF\u0995\u09CD\u09AF\u09BE\u09B2 \u098F\u09B8\u0987\u0993" },
    status: "active",
    viewId: "robots_validator",
    name: { en: "Robots.txt Validator", bn: "Robots.txt \u09AD\u09CD\u09AF\u09BE\u09B2\u09BF\u09A1\u09C7\u099F\u09B0" },
    shortDescription: {
      en: "Validate robots.txt directives, detect conflicting Allow/Disallow rules, and download clean files.",
      bn: "robots.txt \u09A8\u09BF\u09B0\u09CD\u09A6\u09C7\u09B6\u09BF\u0995\u09BE \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8, Allow/Disallow \u09A6\u09CD\u09AC\u09A8\u09CD\u09A6\u09CD\u09AC \u09B6\u09A8\u09BE\u0995\u09CD\u09A4 \u0995\u09B0\u09C1\u09A8 \u098F\u09AC\u0982 \u09B8\u0982\u09B6\u09CB\u09A7\u09BF\u09A4 \u09AB\u09BE\u0987\u09B2 \u09A1\u09BE\u0989\u09A8\u09B2\u09CB\u09A1 \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Supports pasting or SSRF-safe server-side URL fetching with clear syntax diagnostics and editable export.",
      bn: "\u09AA\u09C7\u09B8\u09CD\u099F \u09AC\u09BE SSRF-\u09B8\u09C1\u09B0\u0995\u09CD\u09B7\u09BF\u09A4 URL \u09AB\u09C7\u099A, \u09B8\u09BF\u09A8\u099F\u09CD\u09AF\u09BE\u0995\u09CD\u09B8 \u09A1\u09BE\u09AF\u09BC\u09BE\u0997\u09A8\u09B8\u09CD\u099F\u09BF\u0995 \u0993 \u09A1\u09BE\u0989\u09A8\u09B2\u09CB\u09A1 \u09B8\u09C1\u09AC\u09BF\u09A7\u09BE\u0964"
    },
    iconKey: "shield",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["robots", "crawler", "seo", "disallow", "allow", "sitemap", "\u09B0\u09CB\u09AC\u099F\u09B8"],
    deliverables: [
      { en: "Directive & conflict validation report", bn: "\u09A8\u09BF\u09B0\u09CD\u09A6\u09C7\u09B6\u09BF\u0995\u09BE \u0993 \u09A6\u09CD\u09AC\u09A8\u09CD\u09A6\u09CD\u09AC \u09AF\u09BE\u099A\u09BE\u0987 \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F" },
      { en: "Corrected robots.txt download", bn: "\u09B8\u0982\u09B6\u09CB\u09A7\u09BF\u09A4 robots.txt \u09A1\u09BE\u0989\u09A8\u09B2\u09CB\u09A1" }
    ]
  },
  {
    id: "sitemap-validator",
    slug: "sitemap-validator",
    category: "web_dev",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Technical SEO", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u099F\u09C7\u0995\u09A8\u09BF\u0995\u09CD\u09AF\u09BE\u09B2 \u098F\u09B8\u0987\u0993" },
    status: "active",
    viewId: "sitemap_validator",
    name: { en: "Sitemap Validator", bn: "\u09B8\u09BE\u0987\u099F\u09AE\u09CD\u09AF\u09BE\u09AA \u09AD\u09CD\u09AF\u09BE\u09B2\u09BF\u09A1\u09C7\u099F\u09B0" },
    shortDescription: {
      en: "Inspect XML sitemaps and sitemap indexes for namespace, duplicates, malformed URLs, dates, and priority errors.",
      bn: "XML \u09B8\u09BE\u0987\u099F\u09AE\u09CD\u09AF\u09BE\u09AA \u0993 \u0987\u09A8\u09A1\u09C7\u0995\u09CD\u09B8 \u09AB\u09BE\u0987\u09B2\u09C7\u09B0 \u09A8\u09C7\u09AE\u09B8\u09CD\u09AA\u09C7\u09B8, \u09A1\u09C1\u09AA\u09CD\u09B2\u09BF\u0995\u09C7\u099F URL, \u09A4\u09BE\u09B0\u09BF\u0996 \u0993 \u09AA\u09CD\u09B0\u09BE\u0987\u0993\u09B0\u09BF\u099F\u09BF \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Accepts pasted XML, uploaded .xml files, or SSRF-safe URL fetching with exportable error and warning reports.",
      bn: "\u09AA\u09C7\u09B8\u09CD\u099F, \u09AB\u09BE\u0987\u09B2 \u0986\u09AA\u09B2\u09CB\u09A1 \u09AC\u09BE \u09A8\u09BF\u09B0\u09BE\u09AA\u09A6 URL \u09AB\u09C7\u099A\u09B8\u09B9 \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F\u09AF\u09CB\u0997\u09CD\u09AF \u09A4\u09CD\u09B0\u09C1\u099F\u09BF \u0993 \u09B8\u09A4\u09B0\u09CD\u0995\u09A4\u09BE \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F\u0964"
    },
    iconKey: "map",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["sitemap", "xml", "seo", "lastmod", "priority", "index", "\u09B8\u09BE\u0987\u099F\u09AE\u09CD\u09AF\u09BE\u09AA"],
    deliverables: [
      { en: "XML structure & duplicate URL checks", bn: "XML \u0995\u09BE\u09A0\u09BE\u09AE\u09CB \u0993 \u09A1\u09C1\u09AA\u09CD\u09B2\u09BF\u0995\u09C7\u099F URL \u09AA\u09B0\u09C0\u0995\u09CD\u09B7\u09BE" },
      { en: "CSV, JSON, TXT & PDF report export", bn: "CSV, JSON, TXT \u0993 PDF \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  },
  {
    id: "schema-json-ld-generator",
    slug: "schema-json-ld-generator",
    category: "web_dev",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Structured Data", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09CD\u099F\u09CD\u09B0\u09BE\u0995\u099A\u09BE\u09B0\u09CD\u09A1 \u09A1\u09C7\u099F\u09BE" },
    status: "active",
    viewId: "schema_generator",
    name: { en: "Schema JSON-LD Generator", bn: "\u09B8\u09CD\u0995\u09BF\u09AE\u09BE JSON-LD \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0" },
    shortDescription: {
      en: "Generate validated JSON-LD structured data for 14 Schema.org types without fabricating business details.",
      bn: "\u0995\u09BE\u09B2\u09CD\u09AA\u09A8\u09BF\u0995 \u09A4\u09A5\u09CD\u09AF \u099B\u09BE\u09A1\u09BC\u09BE\u0987 \u09E7\u09EA\u099F\u09BF Schema.org \u099F\u09BE\u0987\u09AA\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09AC\u09C8\u09A7 JSON-LD \u09A4\u09C8\u09B0\u09BF \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Dynamic forms for Organization, LocalBusiness, Person, WebSite, WebPage, Article, BlogPosting, Product, Service, Event, Course, FAQPage, BreadcrumbList, and JobPosting.",
      bn: "\u09E7\u09EA\u099F\u09BF \u09B8\u09CD\u0995\u09BF\u09AE\u09BE \u099F\u09BE\u0987\u09AA\u09C7\u09B0 \u09A1\u09BE\u0987\u09A8\u09BE\u09AE\u09BF\u0995 \u09AB\u09B0\u09CD\u09AE, \u09B2\u09BE\u0987\u09AD \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989, \u09AD\u09CD\u09AF\u09BE\u09B2\u09BF\u09A1\u09C7\u09B6\u09A8 \u0993 Google Rich Results \u09A8\u09BF\u09B0\u09CD\u09A6\u09C7\u09B6\u09BF\u0995\u09BE\u0964"
    },
    iconKey: "braces",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["schema", "json-ld", "structured data", "rich results", "seo", "faq", "\u09B8\u09CD\u0995\u09BF\u09AE\u09BE"],
    deliverables: [
      { en: "14 Schema.org dynamic generators", bn: "\u09E7\u09EA\u099F\u09BF Schema.org \u09A1\u09BE\u0987\u09A8\u09BE\u09AE\u09BF\u0995 \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0" },
      { en: "Syntax check & Rich Results guidance", bn: "\u09B8\u09BF\u09A8\u099F\u09CD\u09AF\u09BE\u0995\u09CD\u09B8 \u09AF\u09BE\u099A\u09BE\u0987 \u0993 \u0997\u09BE\u0987\u09A1\u09C7\u09A8\u09CD\u09B8" }
    ]
  },
  {
    id: "css-grid-generator",
    slug: "css-grid-generator",
    category: "web_dev",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Layout Lab", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B2\u09C7\u0986\u0989\u099F \u09B2\u09CD\u09AF\u09BE\u09AC" },
    status: "active",
    viewId: "css_grid_gen",
    name: { en: "CSS Grid Generator", bn: "CSS \u0997\u09CD\u09B0\u09BF\u09A1 \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0" },
    shortDescription: {
      en: "Interactive CSS Grid builder with responsive breakpoints, presets, visual preview, and HTML/CSS export.",
      bn: "\u09B0\u09C7\u09B8\u09AA\u09A8\u09CD\u09B8\u09BF\u09AD \u09AC\u09CD\u09B0\u09C7\u0995\u09AA\u09AF\u09BC\u09C7\u09A8\u09CD\u099F, \u09AA\u09CD\u09B0\u09BF\u09B8\u09C7\u099F \u0993 HTML/CSS \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F\u09B8\u09B9 \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u0985\u09CD\u09AF\u09BE\u0995\u09CD\u099F\u09BF\u09AD CSS \u0997\u09CD\u09B0\u09BF\u09A1 \u09AC\u09BF\u09B2\u09CD\u09A1\u09BE\u09B0\u0964"
    },
    detailedScope: {
      en: "Configure columns, rows, template sizing, gap, alignment, and tablet/mobile column overrides.",
      bn: "\u0995\u09B2\u09BE\u09AE, \u09B0\u09CB, \u0997\u09CD\u09AF\u09BE\u09AA, \u0985\u09CD\u09AF\u09BE\u09B2\u09BE\u0987\u09A8\u09AE\u09C7\u09A8\u09CD\u099F \u098F\u09AC\u0982 \u099F\u09CD\u09AF\u09BE\u09AC\u09B2\u09C7\u099F/\u09AE\u09CB\u09AC\u09BE\u0987\u09B2 \u0995\u09B2\u09BE\u09AE \u09A8\u09BF\u09AF\u09BC\u09A8\u09CD\u09A4\u09CD\u09B0\u09A3\u0964"
    },
    iconKey: "layout",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["css", "grid", "layout", "responsive", "columns", "rows", "\u0997\u09CD\u09B0\u09BF\u09A1"],
    deliverables: [
      { en: "Live visual grid preview & presets", bn: "\u09B2\u09BE\u0987\u09AD \u0997\u09CD\u09B0\u09BF\u09A1 \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989 \u0993 \u09AA\u09CD\u09B0\u09BF\u09B8\u09C7\u099F" },
      { en: "Copy & download HTML/CSS output", bn: "HTML/CSS \u0995\u09AA\u09BF \u0993 \u09A1\u09BE\u0989\u09A8\u09B2\u09CB\u09A1" }
    ]
  },
  {
    id: "flexbox-generator",
    slug: "flexbox-generator",
    category: "web_dev",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Layout Lab", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B2\u09C7\u0986\u0989\u099F \u09B2\u09CD\u09AF\u09BE\u09AC" },
    status: "active",
    viewId: "flexbox_gen",
    name: { en: "Flexbox Generator", bn: "\u09AB\u09CD\u09B2\u09C7\u0995\u09CD\u09B8\u09AC\u0995\u09CD\u09B8 \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0" },
    shortDescription: {
      en: "Visual Flexbox editor for direction, wrap, alignment, gap, and per-item flex-grow/shrink/basis controls.",
      bn: "\u09A1\u09BE\u0987\u09B0\u09C7\u0995\u09B6\u09A8, \u09B0\u200D\u09CD\u09AF\u09BE\u09AA, \u0985\u09CD\u09AF\u09BE\u09B2\u09BE\u0987\u09A8\u09AE\u09C7\u09A8\u09CD\u099F, \u0997\u09CD\u09AF\u09BE\u09AA \u098F\u09AC\u0982 \u0986\u0987\u099F\u09C7\u09AE-\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 grow/shrink/basis \u09B8\u09B9 \u09AB\u09CD\u09B2\u09C7\u0995\u09CD\u09B8\u09AC\u0995\u09CD\u09B8 \u098F\u09A1\u09BF\u099F\u09B0\u0964"
    },
    detailedScope: {
      en: "Includes common layout presets, live interactive preview, and downloadable HTML/CSS snippets.",
      bn: "\u09AA\u09CD\u09B0\u09BF\u09B8\u09C7\u099F, \u09B2\u09BE\u0987\u09AD \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989 \u098F\u09AC\u0982 \u09A1\u09BE\u0989\u09A8\u09B2\u09CB\u09A1\u09AF\u09CB\u0997\u09CD\u09AF HTML/CSS \u0986\u0989\u099F\u09AA\u09C1\u099F\u0964"
    },
    iconKey: "columns",
    requiredPermission: "tools:web_dev",
    minimumRole: "team_member",
    keywords: ["css", "flexbox", "flex", "layout", "alignment", "justify", "\u09AB\u09CD\u09B2\u09C7\u0995\u09CD\u09B8"],
    deliverables: [
      { en: "Container & per-item flex controls", bn: "\u0995\u09A8\u09CD\u099F\u09C7\u0987\u09A8\u09BE\u09B0 \u0993 \u0986\u0987\u099F\u09C7\u09AE \u09AB\u09CD\u09B2\u09C7\u0995\u09CD\u09B8 \u09A8\u09BF\u09AF\u09BC\u09A8\u09CD\u09A4\u09CD\u09B0\u09A3" },
      { en: "Presets & HTML/CSS export", bn: "\u09AA\u09CD\u09B0\u09BF\u09B8\u09C7\u099F \u0993 HTML/CSS \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  },
  // Digital Marketing Tools (6)
  {
    id: "utm-campaign-builder",
    slug: "utm-campaign-builder",
    category: "marketing",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Week 3", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09E9" },
    status: "active",
    viewId: "utm_builder",
    name: { en: "Campaign UTM Builder", bn: "\u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09C7\u0987\u09A8 UTM \u09AC\u09BF\u09B2\u09CD\u09A1\u09BE\u09B0" },
    shortDescription: {
      en: "Compose standardized tracking URLs for paid social, search, email, and partner campaigns.",
      bn: "\u09AA\u09C7\u0987\u09A1 \u09B8\u09CB\u09B6\u09CD\u09AF\u09BE\u09B2, \u09B8\u09BE\u09B0\u09CD\u099A, \u0987\u09AE\u09C7\u0987\u09B2 \u0993 \u09AA\u09BE\u09B0\u09CD\u099F\u09A8\u09BE\u09B0 \u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09C7\u0987\u09A8\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09B8\u09CD\u099F\u09CD\u09AF\u09BE\u09A8\u09CD\u09A1\u09BE\u09B0\u09CD\u09A1 \u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u0995\u09BF\u0982 URL \u09A4\u09C8\u09B0\u09BF \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Enforces lowercase slug hygiene, validates HTTPS base URLs, and saves campaign naming templates for teams.",
      bn: "\u099B\u09CB\u099F \u09B9\u09BE\u09A4\u09C7\u09B0 \u09B8\u09CD\u09B2\u09BE\u0997 \u09A8\u09BF\u09AF\u09BC\u09AE \u09AE\u09C7\u09A8\u09C7 \u099A\u09B2\u09C7, HTTPS URL \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C7 \u098F\u09AC\u0982 \u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09C7\u0987\u09A8 \u099F\u09C7\u09AE\u09AA\u09CD\u09B2\u09C7\u099F \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09C7\u0964"
    },
    iconKey: "trending",
    requiredPermission: "tools:marketing",
    minimumRole: "team_member",
    keywords: ["utm", "campaign", "tracking", "analytics", "marketing", "url", "\u09AE\u09BE\u09B0\u09CD\u0995\u09C7\u099F\u09BF\u0982"],
    deliverables: [
      { en: "Validated utm_source, medium, campaign generator", bn: "\u09AF\u09BE\u099A\u09BE\u0987\u0995\u09C3\u09A4 UTM \u09AA\u09CD\u09AF\u09BE\u09B0\u09BE\u09AE\u09BF\u099F\u09BE\u09B0 \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0" },
      { en: "CSV export for campaign sheets", bn: "\u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09C7\u0987\u09A8 \u09B6\u09BF\u099F\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF CSV \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  },
  {
    id: "seo-keyword-planner",
    slug: "seo-brief-keyword-planner",
    category: "marketing",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Week 3", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09E9" },
    status: "active",
    viewId: "seo_brief",
    name: { en: "SEO Brief & Keyword Planner", bn: "\u098F\u09B8\u0987\u0993 \u09AC\u09CD\u09B0\u09BF\u09AB \u0993 \u0995\u09BF\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09AA\u09CD\u09B2\u09CD\u09AF\u09BE\u09A8\u09BE\u09B0" },
    shortDescription: {
      en: "Group target keywords by search intent, draft SEO titles/meta, build H1\u2013H3 content outlines, and export client briefs.",
      bn: "\u09B8\u09BE\u09B0\u09CD\u099A \u0987\u09A8\u09CD\u099F\u09C7\u09A8\u09CD\u099F \u0985\u09A8\u09C1\u09AF\u09BE\u09AF\u09BC\u09C0 \u0995\u09BF\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09BE\u099C\u09BE\u09A8, \u098F\u09B8\u0987\u0993 \u099F\u09BE\u0987\u099F\u09C7\u09B2/\u09AE\u09C7\u099F\u09BE \u09B2\u09BF\u0996\u09C1\u09A8, H1\u2013H3 \u0986\u0989\u099F\u09B2\u09BE\u0987\u09A8 \u09A4\u09C8\u09B0\u09BF \u0995\u09B0\u09C1\u09A8 \u098F\u09AC\u0982 \u09AC\u09CD\u09B0\u09BF\u09AB \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Dedicated planning workbench with keyword clusters, intent mapping, topic outline builder, placement checklist, local persistence, export tools, and optional AI idea drafting (no fabricated search volume metrics).",
      bn: "\u0995\u09BF\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0995\u09CD\u09B2\u09BE\u09B8\u09CD\u099F\u09BE\u09B0, \u0987\u09A8\u09CD\u099F\u09C7\u09A8\u09CD\u099F \u09AE\u09CD\u09AF\u09BE\u09AA\u09BF\u0982, \u0986\u0989\u099F\u09B2\u09BE\u0987\u09A8 \u09AC\u09BF\u09B2\u09CD\u09A1\u09BE\u09B0, \u09AA\u09CD\u09B2\u09C7\u09B8\u09AE\u09C7\u09A8\u09CD\u099F \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F, \u09B2\u09CB\u0995\u09BE\u09B2 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0993 \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F\u09B8\u09B9 \u09AA\u09C2\u09B0\u09CD\u09A3\u09BE\u0999\u09CD\u0997 \u09AA\u09CD\u09B2\u09CD\u09AF\u09BE\u09A8\u09BF\u0982 \u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09AC\u09C7\u099E\u09CD\u099A\u0964"
    },
    iconKey: "search",
    requiredPermission: "tools:marketing",
    minimumRole: "team_member",
    keywords: ["seo", "keyword", "content", "brief", "outline", "intent", "cluster", "\u098F\u09B8\u0987\u0993", "\u0995\u09BF\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1"],
    deliverables: [
      { en: "Keyword intent clustering & topic outline builder", bn: "\u0995\u09BF\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0987\u09A8\u09CD\u099F\u09C7\u09A8\u09CD\u099F \u0995\u09CD\u09B2\u09BE\u09B8\u09CD\u099F\u09BE\u09B0\u09BF\u0982 \u0993 \u0986\u0989\u099F\u09B2\u09BE\u0987\u09A8 \u09AC\u09BF\u09B2\u09CD\u09A1\u09BE\u09B0" },
      { en: "Client content brief DOCX / CSV / JSON / TXT export", bn: "DOCX / CSV / JSON / TXT \u0995\u09A8\u099F\u09C7\u09A8\u09CD\u099F \u09AC\u09CD\u09B0\u09BF\u09AB \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  },
  {
    id: "ad-copy-matrix",
    slug: "ai-story-ad-copy-generator",
    category: "marketing",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Week 3\u20134", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09E9\u2013\u09EA" },
    status: "active",
    viewId: "ai_copy",
    name: { en: "AI Story & Ad Copy Generator", bn: "\u098F\u0986\u0987 \u09B8\u09CD\u099F\u09CB\u09B0\u09BF \u0993 \u0985\u09CD\u09AF\u09BE\u09A1 \u0995\u09AA\u09BF \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0" },
    shortDescription: {
      en: "Generate marketing hooks, Facebook ad copy, CTAs, Reels/Shorts scripts, and visual prompts via server-side AI.",
      bn: "\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0-\u09B8\u09BE\u0987\u09A1 \u098F\u0986\u0987 \u09A6\u09BF\u09AF\u09BC\u09C7 \u09AE\u09BE\u09B0\u09CD\u0995\u09C7\u099F\u09BF\u0982 \u09B9\u09C1\u0995, \u09AB\u09C7\u09B8\u09AC\u09C1\u0995 \u0985\u09CD\u09AF\u09BE\u09A1 \u0995\u09AA\u09BF, CTA, \u09B0\u09BF\u09B2\u09B8/\u09B6\u09B0\u09CD\u099F\u09B8 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09AA\u09CD\u099F \u0993 \u09AD\u09BF\u099C\u09CD\u09AF\u09C1\u09AF\u09BC\u09BE\u09B2 \u09AA\u09CD\u09B0\u09AE\u09CD\u09AA\u099F \u09A4\u09C8\u09B0\u09BF \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Protected server-side Gemini adapter requiring signed-in team_member+ access. Supports English and Bangla generation with strict validation and export.",
      bn: "\u09B8\u09BE\u0987\u09A8-\u0987\u09A8 \u0995\u09B0\u09BE team_member+ \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0\u0995\u09BE\u09B0\u09C0\u09A6\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09B8\u09C1\u09B0\u0995\u09CD\u09B7\u09BF\u09A4 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0-\u09B8\u09BE\u0987\u09A1 \u098F\u0986\u0987 \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0\u0964 \u0987\u0982\u09B0\u09C7\u099C\u09BF \u0993 \u09AC\u09BE\u0982\u09B2\u09BE \u09B8\u09AE\u09B0\u09CD\u09A5\u09A8\u09B8\u09B9\u0964"
    },
    iconKey: "sparkles",
    requiredPermission: "tools:marketing",
    minimumRole: "team_member",
    keywords: ["ai", "story", "ads", "copy", "hook", "facebook", "cta", "reels", "shorts", "prompt", "\u098F\u0986\u0987", "\u0995\u09AA\u09BF"],
    deliverables: [
      { en: "5 AI modes: hooks, FB ads, CTAs, scripts, prompts", bn: "\u09EB\u099F\u09BF \u098F\u0986\u0987 \u09AE\u09CB\u09A1: \u09B9\u09C1\u0995, \u09AB\u09C7\u09B8\u09AC\u09C1\u0995 \u0985\u09CD\u09AF\u09BE\u09A1, CTA, \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09AA\u09CD\u099F \u0993 \u09AA\u09CD\u09B0\u09AE\u09CD\u09AA\u099F" },
      { en: "Verified server-side auth & honest error states", bn: "\u09AF\u09BE\u099A\u09BE\u0987\u0995\u09C3\u09A4 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0 \u0985\u09A5 \u0993 \u09B8\u09CD\u09AA\u09B7\u09CD\u099F \u098F\u09B0\u09B0 \u09AE\u09C7\u09B8\u09C7\u099C" }
    ]
  },
  {
    id: "export-report-center",
    slug: "export-report-center",
    category: "marketing",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Week 4", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09EA" },
    status: "active",
    viewId: "exports",
    name: { en: "Export & Client Report Center", bn: "\u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F \u0993 \u0995\u09CD\u09B2\u09BE\u09AF\u09BC\u09C7\u09A8\u09CD\u099F \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F \u09B8\u09C7\u09A8\u09CD\u099F\u09BE\u09B0" },
    shortDescription: {
      en: "Export workspace outputs to CSV, JSON, TXT, native DOCX documents, and client-ready audit reports.",
      bn: "\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09B8\u09CD\u09AA\u09C7\u09B8\u09C7\u09B0 \u0986\u0989\u099F\u09AA\u09C1\u099F CSV, JSON, TXT, \u09A8\u09C7\u099F\u09BF\u09AD DOCX \u098F\u09AC\u0982 \u0995\u09CD\u09B2\u09BE\u09AF\u09BC\u09C7\u09A8\u09CD\u099F-\u09B0\u09C7\u09A1\u09BF \u0985\u09A1\u09BF\u099F \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F\u09C7 \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Unified Phase 2 export engine with formula-safe CSV cells, UTF-8 Bangla Excel compatibility, structured DOCX reports, and optional Supabase artifact library.",
      bn: "\u09AB\u09B0\u09CD\u09AE\u09C1\u09B2\u09BE-\u09A8\u09BF\u09B0\u09BE\u09AA\u09A6 CSV, \u09AC\u09BE\u0982\u09B2\u09BE \u098F\u0995\u09CD\u09B8\u09C7\u09B2 \u09B8\u09AE\u09B0\u09CD\u09A5\u09BF\u09A4 UTF-8 BOM, \u09B8\u09CD\u099F\u09CD\u09B0\u09BE\u0995\u099A\u09BE\u09B0\u09CD\u09A1 DOCX \u098F\u09AC\u0982 \u0995\u09CD\u09B2\u09BE\u0989\u09A1 \u0986\u09B0\u09CD\u099F\u09BF\u09AB\u09CD\u09AF\u09BE\u0995\u09CD\u099F \u09B2\u09BE\u0987\u09AC\u09CD\u09B0\u09C7\u09B0\u09BF\u0964"
    },
    iconKey: "download",
    requiredPermission: "tools:marketing",
    minimumRole: "team_member",
    keywords: ["export", "csv", "json", "txt", "docx", "report", "client", "\u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F", "\u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F"],
    deliverables: [
      { en: "CSV, JSON, TXT & DOCX report generation", bn: "CSV, JSON, TXT \u0993 DOCX \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F \u09A4\u09C8\u09B0\u09BF" },
      { en: "Saved workspace artifacts loader (Supabase)", bn: "\u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4 \u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09B8\u09CD\u09AA\u09C7\u09B8 \u0986\u09B0\u09CD\u099F\u09BF\u09AB\u09CD\u09AF\u09BE\u0995\u09CD\u099F \u09B2\u09CB\u09A1\u09BE\u09B0" }
    ]
  },
  {
    id: "email-subject-lab",
    slug: "email-sequence-planner",
    category: "marketing",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Week 5", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09EB" },
    status: "active",
    viewId: "email_sequence",
    name: { en: "Email Sequence Planner", bn: "\u0987\u09AE\u09C7\u0987\u09B2 \u09B8\u09BF\u0995\u09CB\u09AF\u09BC\u09C7\u09A8\u09CD\u09B8 \u09AA\u09CD\u09B2\u09CD\u09AF\u09BE\u09A8\u09BE\u09B0" },
    shortDescription: {
      en: "Map onboarding, newsletter, and follow-up cadences with subject line length checks.",
      bn: "\u0985\u09A8\u09AC\u09CB\u09B0\u09CD\u09A1\u09BF\u0982, \u09A8\u09BF\u0989\u099C\u09B2\u09C7\u099F\u09BE\u09B0 \u0993 \u09AB\u09B2\u09CB-\u0986\u09AA \u0987\u09AE\u09C7\u0987\u09B2 \u09B8\u09AE\u09AF\u09BC\u09B8\u09C2\u099A\u09BF \u098F\u09AC\u0982 \u09B8\u09BE\u09AC\u099C\u09C7\u0995\u09CD\u099F \u09B2\u09BE\u0987\u09A8 \u09A6\u09C8\u09B0\u09CD\u0998\u09CD\u09AF \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Organizes send windows, audience segments, and plain-text preview checks prior to export.",
      bn: "\u09B8\u09C7\u09A8\u09CD\u09A1 \u099F\u09BE\u0987\u09AE, \u0985\u09A1\u09BF\u09AF\u09BC\u09C7\u09A8\u09CD\u09B8 \u09B8\u09C7\u0997\u09AE\u09C7\u09A8\u09CD\u099F \u098F\u09AC\u0982 \u09AA\u09CD\u09B2\u09C7\u0987\u09A8-\u099F\u09C7\u0995\u09CD\u09B8\u099F \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09BE\u09B0 \u09AC\u09CD\u09AF\u09AC\u09B8\u09CD\u09A5\u09BE\u0964"
    },
    iconKey: "mail",
    requiredPermission: "tools:marketing",
    minimumRole: "team_member",
    keywords: ["email", "newsletter", "sequence", "subject", "crm"],
    deliverables: [
      { en: "Multi-step cadence schedule table", bn: "\u09AC\u09B9\u09C1-\u09A7\u09BE\u09AA \u0987\u09AE\u09C7\u0987\u09B2 \u09B8\u09AE\u09AF\u09BC\u09B8\u09C2\u099A\u09BF \u099F\u09C7\u09AC\u09BF\u09B2" },
      { en: "Preview text & spam-word hygiene tips", bn: "\u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989 \u099F\u09C7\u0995\u09CD\u09B8\u099F \u0993 \u09B8\u09CD\u09AA\u09CD\u09AF\u09BE\u09AE-\u09B6\u09AC\u09CD\u09A6 \u09B8\u09A4\u09B0\u09CD\u0995\u09A4\u09BE" }
    ]
  },
  {
    id: "campaign-kpi-sheet",
    slug: "marketing-roi-calculator",
    category: "marketing",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Week 5", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09EB" },
    status: "active",
    viewId: "roas_calc",
    name: { en: "ROAS & Funnel Calculator", bn: "ROAS \u0993 \u09AB\u09BE\u09A8\u09C7\u09B2 \u0995\u09CD\u09AF\u09BE\u09B2\u0995\u09C1\u09B2\u09C7\u099F\u09B0" },
    shortDescription: {
      en: "Compute real CTR, CPC, CPA, conversion rate, and break-even ROAS from your own inputs.",
      bn: "\u0986\u09AA\u09A8\u09BE\u09B0 \u09A8\u09BF\u099C\u09B8\u09CD\u09AC \u09A1\u09C7\u099F\u09BE \u09A5\u09C7\u0995\u09C7 CTR, CPC, CPA, \u0995\u09A8\u09AD\u09BE\u09B0\u09CD\u09B8\u09A8 \u09B0\u09C7\u099F \u0993 \u09AC\u09CD\u09B0\u09C7\u0995-\u0987\u09AD\u09C7\u09A8 ROAS \u09B9\u09BF\u09B8\u09BE\u09AC \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Deterministic formula sheet using user-supplied ad spend and conversion numbers\u2014zero fabricated benchmarks.",
      bn: "\u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0\u0995\u09BE\u09B0\u09C0\u09B0 \u09A6\u09C7\u0993\u09AF\u09BC\u09BE \u09AA\u09CD\u09B0\u0995\u09C3\u09A4 \u09AC\u09BE\u099C\u09C7\u099F \u0993 \u0995\u09A8\u09AD\u09BE\u09B0\u09CD\u09B8\u09A8 \u09B8\u0982\u0996\u09CD\u09AF\u09BE \u09A5\u09C7\u0995\u09C7 \u09A8\u09BF\u09B0\u09CD\u09AD\u09B0\u09AF\u09CB\u0997\u09CD\u09AF \u09B9\u09BF\u09B8\u09BE\u09AC\u0964"
    },
    iconKey: "barChart",
    requiredPermission: "tools:marketing",
    minimumRole: "admin_trainer",
    keywords: ["roas", "roi", "cpa", "ctr", "cpc", "calculator", "funnel"],
    deliverables: [
      { en: "Interactive funnel math formulas", bn: "\u0987\u09A8\u09CD\u099F\u09BE\u09B0\u09C7\u0995\u09CD\u099F\u09BF\u09AD \u09AB\u09BE\u09A8\u09C7\u09B2 \u0995\u09CD\u09AF\u09BE\u09B2\u0995\u09C1\u09B2\u09C7\u09B6\u09A8 \u09AB\u09B0\u09CD\u09AE\u09C1\u09B2\u09BE" },
      { en: "Shareable calculation summary export", bn: "\u09B6\u09C7\u09AF\u09BC\u09BE\u09B0-\u0989\u09AA\u09AF\u09CB\u0997\u09C0 \u09B9\u09BF\u09B8\u09BE\u09AC\u09C7\u09B0 \u09B8\u09BE\u09B0\u09B8\u0982\u0995\u09CD\u09B7\u09C7\u09AA" }
    ]
  },
  {
    id: "facebook-page-audit",
    slug: "facebook-page-audit",
    category: "marketing",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Social Marketing", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09CB\u09B6\u09CD\u09AF\u09BE\u09B2 \u09AE\u09BE\u09B0\u09CD\u0995\u09C7\u099F\u09BF\u0982" },
    status: "active",
    viewId: "fb_page_audit",
    name: { en: "Facebook Page Audit Tool", bn: "\u09AB\u09C7\u09B8\u09AC\u09C1\u0995 \u09AA\u09C7\u099C \u0985\u09A1\u09BF\u099F \u099F\u09C1\u09B2" },
    shortDescription: {
      en: "Transparent Facebook Page checklist and weighted scoring in honest manual mode (no scraping or fabricated metrics).",
      bn: "\u09B8\u09CD\u0995\u09CD\u09B0\u09CD\u09AF\u09BE\u09AA\u09BF\u0982 \u09AC\u09BE \u0995\u09BE\u09B2\u09CD\u09AA\u09A8\u09BF\u0995 \u09B8\u0982\u0996\u09CD\u09AF\u09BE \u099B\u09BE\u09A1\u09BC\u09BE \u09B8\u09CD\u09AC\u099A\u09CD\u099B \u09B8\u09CD\u0995\u09CB\u09B0\u09BF\u0982\u09B8\u09B9 \u09AB\u09C7\u09B8\u09AC\u09C1\u0995 \u09AA\u09C7\u099C \u0985\u09A1\u09BF\u099F \u0993 \u09B8\u09C1\u09AA\u09BE\u09B0\u09BF\u09B6 \u099F\u09C1\u09B2\u0964"
    },
    detailedScope: {
      en: "Checks official Meta Graph API server status; runs manual profile, cover, username, about, CTA, contact, content, and engagement readiness audit with exportable reports.",
      bn: "\u0985\u09AB\u09BF\u09B6\u09BF\u09AF\u09BC\u09BE\u09B2 Meta Graph API \u09B8\u09CD\u099F\u09CD\u09AF\u09BE\u099F\u09BE\u09B8 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C7 \u09AE\u09CD\u09AF\u09BE\u09A8\u09C1\u09AF\u09BC\u09BE\u09B2 \u0985\u09A1\u09BF\u099F \u0993 \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F\u09AF\u09CB\u0997\u09CD\u09AF \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F \u09A4\u09C8\u09B0\u09BF \u0995\u09B0\u09C7\u0964"
    },
    iconKey: "facebook",
    requiredPermission: "tools:marketing",
    minimumRole: "team_member",
    keywords: ["facebook", "meta", "page", "audit", "social", "marketing", "\u09AB\u09C7\u09B8\u09AC\u09C1\u0995", "\u0985\u09A1\u09BF\u099F"],
    deliverables: [
      { en: "Weighted branding, CTA & content audit", bn: "\u09AC\u09CD\u09B0\u09CD\u09AF\u09BE\u09A8\u09CD\u09A1\u09BF\u0982, CTA \u0993 \u0995\u09A8\u099F\u09C7\u09A8\u09CD\u099F \u0985\u09A1\u09BF\u099F" },
      { en: "PDF, CSV, JSON & TXT report export", bn: "PDF, CSV, JSON \u0993 TXT \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  },
  {
    id: "landing-page-cro",
    slug: "landing-page-cro-checklist",
    category: "marketing",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Conversion QA", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u0995\u09A8\u09AD\u09BE\u09B0\u09CD\u09B8\u09A8 QA" },
    status: "active",
    viewId: "landing_cro",
    name: { en: "Landing Page CRO Checklist", bn: "\u09B2\u09CD\u09AF\u09BE\u09A8\u09CD\u09A1\u09BF\u0982 \u09AA\u09C7\u099C CRO \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F" },
    shortDescription: {
      en: "13-category conversion audit with pass/fail/N/A states, weighted scoring, saved audits, and PDF/JSON exports.",
      bn: "\u09E7\u09E9\u099F\u09BF \u09AC\u09BF\u09AD\u09BE\u0997, \u0993\u09AF\u09BC\u09C7\u099F\u09C7\u09A1 \u09B8\u09CD\u0995\u09CB\u09B0\u09BF\u0982, \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0993 PDF/JSON \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F\u09B8\u09B9 \u09B2\u09CD\u09AF\u09BE\u09A8\u09CD\u09A1\u09BF\u0982 \u09AA\u09C7\u099C CRO \u0985\u09A1\u09BF\u099F\u0964"
    },
    detailedScope: {
      en: "Covers headline, CTA, speed, mobile, trust, testimonials, forms, hierarchy, design, navigation, social proof, SEO basics, and accessibility.",
      bn: "\u09B6\u09BF\u09B0\u09CB\u09A8\u09BE\u09AE, CTA, \u09B8\u09CD\u09AA\u09BF\u09A1, \u09AE\u09CB\u09AC\u09BE\u0987\u09B2, \u099F\u09CD\u09B0\u09BE\u09B8\u09CD\u099F, \u09B0\u09BF\u09AD\u09BF\u0989, \u09AB\u09B0\u09CD\u09AE, \u09B9\u09BE\u09AF\u09BC\u09BE\u09B0\u09BE\u09B0\u09CD\u0995\u09BF, \u09A1\u09BF\u099C\u09BE\u0987\u09A8, \u09A8\u09C7\u09AD\u09BF\u0997\u09C7\u09B6\u09A8, \u09B8\u09CB\u09B6\u09CD\u09AF\u09BE\u09B2 \u09AA\u09CD\u09B0\u09C1\u09AB, \u098F\u09B8\u0987\u0993 \u0993 \u0985\u09CD\u09AF\u09BE\u0995\u09CD\u09B8\u09C7\u09B8\u09BF\u09AC\u09BF\u09B2\u09BF\u099F\u09BF\u0964"
    },
    iconKey: "checkSquare",
    requiredPermission: "tools:marketing",
    minimumRole: "team_member",
    keywords: ["cro", "landing page", "conversion", "audit", "checklist", "ux", "\u09B2\u09CD\u09AF\u09BE\u09A8\u09CD\u09A1\u09BF\u0982"],
    deliverables: [
      { en: "13-category weighted CRO scorer", bn: "\u09E7\u09E9-\u09AC\u09BF\u09AD\u09BE\u0997\u09C7\u09B0 \u0993\u09AF\u09BC\u09C7\u099F\u09C7\u09A1 CRO \u09B8\u09CD\u0995\u09CB\u09B0\u09BE\u09B0" },
      { en: "Saved audits & PDF/JSON export", bn: "\u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4 \u0985\u09A1\u09BF\u099F \u0993 PDF/JSON \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  },
  // Basic Computer & Training Tools (5)
  {
    id: "shortcut-reference",
    slug: "keyboard-shortcut-guide",
    category: "training",
    phase: 1,
    phaseWeekLabel: { en: "Phase 1 \xB7 Week 2", bn: "\u09A7\u09BE\u09AA \u09E7 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09E8" },
    status: "active",
    viewId: "shortcut_handbook",
    name: { en: "Keyboard Shortcut Handbook", bn: "\u0995\u09C0\u09AC\u09CB\u09B0\u09CD\u09A1 \u09B6\u09B0\u09CD\u099F\u0995\u09BE\u099F \u09B9\u09CD\u09AF\u09BE\u09A8\u09CD\u09A1\u09AC\u09C1\u0995" },
    shortDescription: {
      en: "Searchable bilingual handbook covering Windows, macOS, browser, office, and workspace shortcuts.",
      bn: "\u0989\u0987\u09A8\u09CD\u09A1\u09CB\u099C, \u09AE\u09CD\u09AF\u09BE\u0995\u0993\u098F\u09B8, \u09AC\u09CD\u09B0\u09BE\u0989\u099C\u09BE\u09B0, \u0985\u09AB\u09BF\u09B8 \u0993 \u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09B8\u09CD\u09AA\u09C7\u09B8\u09C7\u09B0 \u09A6\u09CD\u09AC\u09BF\u09AD\u09BE\u09B7\u09BF\u0995 \u09B8\u09BE\u09B0\u09CD\u099A\u09AF\u09CB\u0997\u09CD\u09AF \u09B6\u09B0\u09CD\u099F\u0995\u09BE\u099F \u09A4\u09BE\u09B2\u09BF\u0995\u09BE\u0964"
    },
    detailedScope: {
      en: "Interactive training-track handbook with category filters, instant search, copyable key combinations, and clear bilingual explanations.",
      bn: "\u0995\u09CD\u09AF\u09BE\u099F\u09BE\u0997\u09B0\u09BF \u09AB\u09BF\u09B2\u09CD\u099F\u09BE\u09B0, \u09A6\u09CD\u09B0\u09C1\u09A4 \u09B8\u09BE\u09B0\u09CD\u099A, \u0995\u09AA\u09BF \u09B8\u09C1\u09AC\u09BF\u09A7\u09BE \u098F\u09AC\u0982 \u09A6\u09CD\u09AC\u09BF\u09AD\u09BE\u09B7\u09BF\u0995 \u09AC\u09CD\u09AF\u09BE\u0996\u09CD\u09AF\u09BE\u09B8\u09B9 \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u0985\u09CD\u09AF\u09BE\u0995\u09CD\u099F\u09BF\u09AD \u09B6\u09B0\u09CD\u099F\u0995\u09BE\u099F \u09B9\u09CD\u09AF\u09BE\u09A8\u09CD\u09A1\u09AC\u09C1\u0995\u0964"
    },
    iconKey: "keyboard",
    requiredPermission: "tools:training",
    minimumRole: "student_viewer",
    keywords: ["keyboard", "shortcut", "windows", "mac", "training", "computer", "\u09B6\u09B0\u09CD\u099F\u0995\u09BE\u099F"],
    deliverables: [
      { en: "OS & workspace shortcut reference table", bn: "\u0993\u098F\u09B8 \u0993 \u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09B8\u09CD\u09AA\u09C7\u09B8 \u09B6\u09B0\u09CD\u099F\u0995\u09BE\u099F \u099F\u09C7\u09AC\u09BF\u09B2" },
      { en: "Global Command Palette (Ctrl/Cmd + K)", bn: "\u0997\u09CD\u09B2\u09CB\u09AC\u09BE\u09B2 \u0995\u09AE\u09BE\u09A8\u09CD\u09A1 \u09AA\u09CD\u09AF\u09BE\u09B2\u09C7\u099F (Ctrl/Cmd + K)" }
    ]
  },
  {
    id: "typing-practice-lab",
    slug: "bilingual-typing-lab",
    category: "training",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Week 4", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09EA" },
    status: "active",
    viewId: "typing_lab",
    name: { en: "Bilingual Typing Practice Lab", bn: "\u09A6\u09CD\u09AC\u09BF\u09AD\u09BE\u09B7\u09BF\u0995 \u099F\u09BE\u0987\u09AA\u09BF\u0982 \u0985\u09A8\u09C1\u09B6\u09C0\u09B2\u09A8 \u09B2\u09CD\u09AF\u09BE\u09AC" },
    shortDescription: {
      en: "Measure WPM speed and accuracy with graded English and Bangla practice passages.",
      bn: "\u0987\u0982\u09B0\u09C7\u099C\u09BF \u0993 \u09AC\u09BE\u0982\u09B2\u09BE \u0985\u09A8\u09C1\u09B6\u09C0\u09B2\u09A8 \u0985\u09A8\u09C1\u099A\u09CD\u099B\u09C7\u09A6\u09C7\u09B0 \u09AE\u09BE\u09A7\u09CD\u09AF\u09AE\u09C7 \u099F\u09BE\u0987\u09AA\u09BF\u0982 \u0997\u09A4\u09BF (WPM) \u0993 \u09A8\u09BF\u09B0\u09CD\u09AD\u09C1\u09B2\u09A4\u09BE \u09AE\u09BE\u09AA\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Tracks live keystroke accuracy, words per minute, and historical improvement logs once Supabase persistence is enabled.",
      bn: "\u09B2\u09BE\u0987\u09AD \u09A8\u09BF\u09B0\u09CD\u09AD\u09C1\u09B2\u09A4\u09BE, \u09AA\u09CD\u09B0\u09A4\u09BF \u09AE\u09BF\u09A8\u09BF\u099F\u09C7 \u09B6\u09AC\u09CD\u09A6\u09B8\u0982\u0996\u09CD\u09AF\u09BE \u098F\u09AC\u0982 \u0985\u0997\u09CD\u09B0\u0997\u09A4\u09BF\u09B0 \u0987\u09A4\u09BF\u09B9\u09BE\u09B8 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09AC\u09C7\u0964"
    },
    iconKey: "fileText",
    requiredPermission: "tools:training",
    minimumRole: "student_viewer",
    keywords: ["typing", "wpm", "bangla", "english", "practice", "student", "\u099F\u09BE\u0987\u09AA\u09BF\u0982"],
    deliverables: [
      { en: "Timer-based EN/BN typing exercises", bn: "\u09B8\u09AE\u09AF\u09BC\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 EN/BN \u099F\u09BE\u0987\u09AA\u09BF\u0982 \u0985\u09A8\u09C1\u09B6\u09C0\u09B2\u09A8" },
      { en: "Accuracy & error heatmap breakdown", bn: "\u09A8\u09BF\u09B0\u09CD\u09AD\u09C1\u09B2\u09A4\u09BE \u0993 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF \u09AC\u09BF\u09B6\u09CD\u09B2\u09C7\u09B7\u09A3" }
    ]
  },
  {
    id: "office-formula-guide",
    slug: "spreadsheet-formula-guide",
    category: "training",
    phase: 2,
    phaseWeekLabel: { en: "Phase 2 \xB7 Week 4", bn: "\u09A7\u09BE\u09AA \u09E8 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09EA" },
    status: "active",
    viewId: "formula_studio",
    name: { en: "Spreadsheet Formula Studio", bn: "\u09B8\u09CD\u09AA\u09CD\u09B0\u09C7\u09A1\u09B6\u09BF\u099F \u09AB\u09B0\u09CD\u09AE\u09C1\u09B2\u09BE \u09B8\u09CD\u099F\u09C1\u09A1\u09BF\u0993" },
    shortDescription: {
      en: "Interactive beginner guide for Excel and Google Sheets essentials like SUM, IF, and XLOOKUP.",
      bn: "Excel \u0993 Google Sheets-\u098F\u09B0 \u099C\u09B0\u09C1\u09B0\u09BF \u09AB\u09B0\u09CD\u09AE\u09C1\u09B2\u09BE (SUM, IF, XLOOKUP) \u09B6\u09C7\u0996\u09BE\u09B0 \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u0985\u09CD\u09AF\u09BE\u0995\u09CD\u099F\u09BF\u09AD \u0997\u09BE\u0987\u09A1\u0964"
    },
    detailedScope: {
      en: "Walks trainees through practical syntax, common error fixes (#REF!, #N/A, #VALUE!), and clean copyable examples.",
      bn: "\u09AA\u09CD\u09B0\u09AF\u09BC\u09CB\u099C\u09A8\u09C0\u09AF\u09BC \u09B8\u09BF\u09A8\u099F\u09CD\u09AF\u09BE\u0995\u09CD\u09B8, \u09B8\u09BE\u09A7\u09BE\u09B0\u09A3 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF \u09B8\u09AE\u09BE\u09A7\u09BE\u09A8 \u098F\u09AC\u0982 \u0995\u09AA\u09BF-\u09B0\u09C7\u09A1\u09BF \u0989\u09A6\u09BE\u09B9\u09B0\u09A3\u09B8\u09B9 \u09AA\u09CD\u09B0\u09B6\u09BF\u0995\u09CD\u09B7\u09A3 \u0997\u09BE\u0987\u09A1\u0964"
    },
    iconKey: "presentation",
    requiredPermission: "tools:training",
    minimumRole: "student_viewer",
    keywords: ["excel", "sheets", "formula", "spreadsheet", "office", "training"],
    deliverables: [
      { en: "Formula syntax breakdown cards", bn: "\u09AB\u09B0\u09CD\u09AE\u09C1\u09B2\u09BE \u09B8\u09BF\u09A8\u099F\u09CD\u09AF\u09BE\u0995\u09CD\u09B8 \u09AC\u09BF\u09B6\u09CD\u09B2\u09C7\u09B7\u09A3 \u0995\u09BE\u09B0\u09CD\u09A1" },
      { en: "Troubleshooting guide for formula errors", bn: "\u09A4\u09CD\u09B0\u09C1\u099F\u09BF \u09B8\u09AE\u09BE\u09A7\u09BE\u09A8 \u09A8\u09BF\u09B0\u09CD\u09A6\u09C7\u09B6\u09BF\u0995\u09BE" }
    ]
  },
  {
    id: "digital-literacy-checklist",
    slug: "computer-fundamentals-syllabus",
    category: "training",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Week 5", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09EB" },
    status: "active",
    viewId: "fundamentals_syllabus",
    name: { en: "Computer Fundamentals Syllabus", bn: "\u0995\u09AE\u09CD\u09AA\u09BF\u0989\u099F\u09BE\u09B0 \u09AB\u09BE\u09A8\u09CD\u09A1\u09BE\u09AE\u09C7\u09A8\u09CD\u099F\u09BE\u09B2\u09B8 \u09B8\u09BF\u09B2\u09C7\u09AC\u09BE\u09B8" },
    shortDescription: {
      en: "Structured beginner curriculum for files, cloud storage, email etiquette, and online safety.",
      bn: "\u09AB\u09BE\u0987\u09B2 \u09AE\u09CD\u09AF\u09BE\u09A8\u09C7\u099C\u09AE\u09C7\u09A8\u09CD\u099F, \u0995\u09CD\u09B2\u09BE\u0989\u09A1 \u09B8\u09CD\u099F\u09CB\u09B0\u09C7\u099C, \u0987\u09AE\u09C7\u0987\u09B2 \u09B6\u09BF\u09B7\u09CD\u099F\u09BE\u099A\u09BE\u09B0 \u098F\u09AC\u0982 \u0985\u09A8\u09B2\u09BE\u0987\u09A8 \u09A8\u09BF\u09B0\u09BE\u09AA\u09A4\u09CD\u09A4\u09BE\u09B0 \u09B8\u09BF\u09B2\u09C7\u09AC\u09BE\u09B8\u0964"
    },
    detailedScope: {
      en: "Allows Admin / Trainers to assign weekly lessons and verify student completion across cohorts.",
      bn: "\u09AA\u09CD\u09B0\u09B6\u09BF\u0995\u09CD\u09B7\u0995\u09A6\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09B8\u09BE\u09AA\u09CD\u09A4\u09BE\u09B9\u09BF\u0995 \u09AA\u09BE\u09A0 \u09A8\u09BF\u09B0\u09CD\u09A7\u09BE\u09B0\u09A3 \u098F\u09AC\u0982 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0\u09A6\u09C7\u09B0 \u0985\u0997\u09CD\u09B0\u0997\u09A4\u09BF \u09AF\u09BE\u099A\u09BE\u0987\u09AF\u09BC\u09C7\u09B0 \u09B8\u09C1\u09AC\u09BF\u09A7\u09BE\u0964"
    },
    iconKey: "bookOpen",
    requiredPermission: "tools:training",
    minimumRole: "student_viewer",
    keywords: ["syllabus", "computer", "safety", "email", "curriculum", "lesson"],
    deliverables: [
      { en: "Module-by-module learner progression tracker", bn: "\u09AE\u09A1\u09BF\u0989\u09B2-\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0985\u0997\u09CD\u09B0\u0997\u09A4\u09BF \u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u0995\u09BE\u09B0" },
      { en: "Trainer review sign-off workflow", bn: "\u09AA\u09CD\u09B0\u09B6\u09BF\u0995\u09CD\u09B7\u0995 \u09AA\u09B0\u09CD\u09AF\u09BE\u09B2\u09CB\u099A\u09A8\u09BE \u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09AB\u09CD\u09B2\u09CB" }
    ]
  },
  {
    id: "cohort-assessment-builder",
    slug: "training-quiz-builder",
    category: "training",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Week 6", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09EC" },
    status: "active",
    viewId: "quiz_builder",
    name: { en: "Trainer Quiz & Rubric Builder", bn: "\u09AA\u09CD\u09B0\u09B6\u09BF\u0995\u09CD\u09B7\u0995 \u0995\u09C1\u0987\u099C \u0993 \u09B0\u09C1\u09AC\u09CD\u09B0\u09BF\u0995 \u09AC\u09BF\u09B2\u09CD\u09A1\u09BE\u09B0" },
    shortDescription: {
      en: "Author practical quizzes, grading rubrics, and printable completion checklists for cohorts.",
      bn: "\u09AC\u09CD\u09AF\u09BE\u099A\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09AA\u09CD\u09B0\u09CD\u09AF\u09BE\u0995\u099F\u09BF\u0995\u09CD\u09AF\u09BE\u09B2 \u0995\u09C1\u0987\u099C, \u0997\u09CD\u09B0\u09C7\u09A1\u09BF\u0982 \u09B0\u09C1\u09AC\u09CD\u09B0\u09BF\u0995 \u098F\u09AC\u0982 \u09AA\u09CD\u09B0\u09BF\u09A8\u09CD\u099F-\u0989\u09AA\u09AF\u09CB\u0997\u09C0 \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F \u09A4\u09C8\u09B0\u09BF \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Restricted to Admin / Trainer and Super Admin roles to preserve assessment integrity and rubric versioning.",
      bn: "\u09AE\u09C2\u09B2\u09CD\u09AF\u09BE\u09AF\u09BC\u09A8\u09C7\u09B0 \u09A8\u09BF\u09B0\u09CD\u09AD\u09C1\u09B2\u09A4\u09BE \u09AC\u099C\u09BE\u09AF\u09BC \u09B0\u09BE\u0996\u09A4\u09C7 \u09B6\u09C1\u09A7\u09C1 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8/\u09AA\u09CD\u09B0\u09B6\u09BF\u0995\u09CD\u09B7\u0995 \u0993 \u09B8\u09C1\u09AA\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4\u0964"
    },
    iconKey: "graduationCap",
    requiredPermission: "courses:manage",
    minimumRole: "admin_trainer",
    keywords: ["quiz", "rubric", "assessment", "trainer", "course", "exam"],
    deliverables: [
      { en: "Question bank schema with role gating", bn: "\u09B0\u09CB\u09B2-\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 \u09AA\u09CD\u09B0\u09B6\u09CD\u09A8\u09AC\u09CD\u09AF\u09BE\u0982\u0995 \u09B8\u09CD\u0995\u09BF\u09AE\u09BE" },
      { en: "Scoring rubric template export", bn: "\u09B8\u09CD\u0995\u09CB\u09B0\u09BF\u0982 \u09B0\u09C1\u09AC\u09CD\u09B0\u09BF\u0995 \u099F\u09C7\u09AE\u09AA\u09CD\u09B2\u09C7\u099F \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  },
  {
    id: "attendance-tracker",
    slug: "attendance-tracker",
    category: "training",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Training Ops", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u099F\u09CD\u09B0\u09C7\u09A8\u09BF\u0982 \u0985\u09AA\u09B8" },
    status: "active",
    viewId: "attendance_tracker",
    name: { en: "Attendance Tracker", bn: "\u0989\u09AA\u09B8\u09CD\u09A5\u09BF\u09A4\u09BF \u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u0995\u09BE\u09B0" },
    shortDescription: {
      en: "Manage daily batch attendance (present, absent, late, excused) with duplicate protection, monthly %, and CSV/PDF exports.",
      bn: "\u09A1\u09C1\u09AA\u09CD\u09B2\u09BF\u0995\u09C7\u099F \u09B8\u09C1\u09B0\u0995\u09CD\u09B7\u09BE, \u09AE\u09BE\u09B8\u09BF\u0995 \u09B6\u09A4\u09BE\u0982\u09B6 \u0993 CSV/PDF \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F\u09B8\u09B9 \u09A6\u09C8\u09A8\u09BF\u0995 \u09AC\u09CD\u09AF\u09BE\u099A \u0989\u09AA\u09B8\u09CD\u09A5\u09BF\u09A4\u09BF \u09AA\u09B0\u09BF\u099A\u09BE\u09B2\u09A8\u09BE\u0964"
    },
    detailedScope: {
      en: "Workspace-scoped via Proposal 007 (training_attendance) with composite foreign keys and unique student/session date constraints.",
      bn: "Proposal 007-\u098F\u09B0 \u09AE\u09BE\u09A7\u09CD\u09AF\u09AE\u09C7 \u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09B8\u09CD\u09AA\u09C7\u09B8-\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 \u0989\u09AA\u09B8\u09CD\u09A5\u09BF\u09A4\u09BF \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0993 \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F\u0964"
    },
    iconKey: "calendarCheck",
    requiredPermission: "tools:training",
    minimumRole: "student_viewer",
    keywords: ["attendance", "present", "absent", "late", "batch", "student", "\u0989\u09AA\u09B8\u09CD\u09A5\u09BF\u09A4\u09BF"],
    deliverables: [
      { en: "Duplicate-safe daily attendance sheet", bn: "\u09A1\u09C1\u09AA\u09CD\u09B2\u09BF\u0995\u09C7\u099F-\u09A8\u09BF\u09B0\u09BE\u09AA\u09A6 \u09A6\u09C8\u09A8\u09BF\u0995 \u0989\u09AA\u09B8\u09CD\u09A5\u09BF\u09A4\u09BF" },
      { en: "Monthly % summary & CSV/PDF export", bn: "\u09AE\u09BE\u09B8\u09BF\u0995 \u09B6\u09A4\u09BE\u0982\u09B6 \u0993 CSV/PDF \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  },
  {
    id: "homework-submission-tracker",
    slug: "homework-submission-tracker",
    category: "training",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Training Ops", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u099F\u09CD\u09B0\u09C7\u09A8\u09BF\u0982 \u0985\u09AA\u09B8" },
    status: "active",
    viewId: "homework_tracker",
    name: { en: "Homework Submission Tracker", bn: "\u09B9\u09CB\u09AE\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995 \u09B8\u09BE\u09AC\u09AE\u09BF\u09B6\u09A8 \u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u0995\u09BE\u09B0" },
    shortDescription: {
      en: "Assign batch homework, accept student submissions with late tracking, and review marks and feedback securely.",
      bn: "\u09AC\u09CD\u09AF\u09BE\u099A\u09C7 \u09B9\u09CB\u09AE\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995 \u0985\u09CD\u09AF\u09BE\u09B8\u09BE\u0987\u09A8, \u09A6\u09C7\u09B0\u09BF \u09B6\u09A8\u09BE\u0995\u09CD\u09A4\u0995\u09B0\u09A3\u09B8\u09B9 \u09B8\u09BE\u09AC\u09AE\u09BF\u09B6\u09A8 \u098F\u09AC\u0982 \u09A8\u09AE\u09CD\u09AC\u09B0 \u0993 \u09AB\u09BF\u09A1\u09AC\u09CD\u09AF\u09BE\u0995 \u09AA\u09CD\u09B0\u09A6\u09BE\u09A8\u0964"
    },
    detailedScope: {
      en: "Backed by Proposal 007 (training_homework & training_homework_submissions) with strict student-own vs trainer RLS policies.",
      bn: "Proposal 007-\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u0993 \u09AA\u09CD\u09B0\u09B6\u09BF\u0995\u09CD\u09B7\u0995\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09B8\u09C1\u09B0\u0995\u09CD\u09B7\u09BF\u09A4 \u09B9\u09CB\u09AE\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995 \u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09AB\u09CD\u09B2\u09CB\u0964"
    },
    iconKey: "clipboardList",
    requiredPermission: "tools:training",
    minimumRole: "student_viewer",
    keywords: ["homework", "assignment", "submission", "marks", "feedback", "\u09B9\u09CB\u09AE\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995"],
    deliverables: [
      { en: "Assignments, deadlines & late tracking", bn: "\u0985\u09CD\u09AF\u09BE\u09B8\u09BE\u0987\u09A8\u09AE\u09C7\u09A8\u09CD\u099F, \u09A1\u09C7\u09A1\u09B2\u09BE\u0987\u09A8 \u0993 \u09B2\u09C7\u099F \u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u0995\u09BF\u0982" },
      { en: "Trainer grading & batch progress report", bn: "\u09AE\u09C2\u09B2\u09CD\u09AF\u09BE\u09AF\u09BC\u09A8 \u0993 \u09AC\u09CD\u09AF\u09BE\u099A \u0985\u0997\u09CD\u09B0\u0997\u09A4\u09BF \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  },
  {
    id: "certificate-generator",
    slug: "certificate-generator",
    category: "training",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Credentials", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u09B8\u09A8\u09A6\u09AA\u09A4\u09CD\u09B0" },
    status: "active",
    viewId: "certificate_generator",
    name: { en: "Certificate Generator", bn: "\u09B8\u09BE\u09B0\u09CD\u099F\u09BF\u09AB\u09BF\u0995\u09C7\u099F \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0" },
    shortDescription: {
      en: "Design printable completion certificates with logo/signature upload, unique IDs, issue history, and verification lookup.",
      bn: "\u09B2\u09CB\u0997\u09CB/\u09B8\u09CD\u09AC\u09BE\u0995\u09CD\u09B7\u09B0 \u0986\u09AA\u09B2\u09CB\u09A1, \u0987\u0989\u09A8\u09BF\u0995 \u0986\u0987\u09A1\u09BF \u0993 \u09AF\u09BE\u099A\u09BE\u0987\u0995\u09B0\u09A3\u09B8\u09B9 \u09AA\u09CD\u09B0\u09BF\u09A8\u09CD\u099F-\u0989\u09AA\u09AF\u09CB\u0997\u09C0 \u09B8\u09BE\u09B0\u09CD\u099F\u09BF\u09AB\u09BF\u0995\u09C7\u099F \u09A4\u09C8\u09B0\u09BF \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Includes multiple templates, browser-print Bangla support, PDF export, and Proposal 007 verify_certificate_by_code(text) RPC.",
      bn: "\u098F\u0995\u09BE\u09A7\u09BF\u0995 \u099F\u09C7\u09AE\u09AA\u09CD\u09B2\u09C7\u099F, \u09AC\u09BE\u0982\u09B2\u09BE \u09AA\u09CD\u09B0\u09BF\u09A8\u09CD\u099F/PDF \u09B8\u09BE\u09AA\u09CB\u09B0\u09CD\u099F \u0993 \u0987\u0989\u09A8\u09BF\u0995 \u0995\u09CB\u09A1 \u09AF\u09BE\u099A\u09BE\u0987\u0995\u09B0\u09A3\u0964"
    },
    iconKey: "award",
    requiredPermission: "courses:manage",
    minimumRole: "admin_trainer",
    keywords: ["certificate", "verify", "pdf", "credential", "completion", "\u09B8\u09BE\u09B0\u09CD\u099F\u09BF\u09AB\u09BF\u0995\u09C7\u099F"],
    deliverables: [
      { en: "Multi-template printable certificates", bn: "\u09AC\u09B9\u09C1-\u099F\u09C7\u09AE\u09AA\u09CD\u09B2\u09C7\u099F \u09B8\u09BE\u09B0\u09CD\u099F\u09BF\u09AB\u09BF\u0995\u09C7\u099F \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989 \u0993 \u09AA\u09CD\u09B0\u09BF\u09A8\u09CD\u099F" },
      { en: "Unique ID verification lookup", bn: "\u0987\u0989\u09A8\u09BF\u0995 \u0986\u0987\u09A1\u09BF \u09AF\u09BE\u099A\u09BE\u0987\u0995\u09B0\u09A3" }
    ]
  },
  {
    id: "admit-card-generator",
    slug: "admit-card-generator",
    category: "training",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Examinations", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u09AA\u09B0\u09C0\u0995\u09CD\u09B7\u09BE" },
    status: "active",
    viewId: "admit_card_generator",
    name: { en: "Admit Card Generator", bn: "\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u099F \u0995\u09BE\u09B0\u09CD\u09A1 \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0" },
    shortDescription: {
      en: "Create exams and printable single or bulk admit cards with roll/reg numbers, photo upload, center details, and unique IDs.",
      bn: "\u09B0\u09CB\u09B2/\u09B0\u09C7\u099C\u09BF\u09B8\u09CD\u099F\u09CD\u09B0\u09C7\u09B6\u09A8 \u09A8\u09AE\u09CD\u09AC\u09B0, \u099B\u09AC\u09BF, \u0995\u09C7\u09A8\u09CD\u09A6\u09CD\u09B0 \u0993 \u0987\u0989\u09A8\u09BF\u0995 \u0986\u0987\u09A1\u09BF\u09B8\u09B9 \u098F\u0995\u0995 \u0993 \u09AC\u09BE\u09B2\u09CD\u0995 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u099F \u0995\u09BE\u09B0\u09CD\u09A1 \u09A4\u09C8\u09B0\u09BF \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Backed by Proposal 007 (training_exams & training_admit_cards) with clean print-to-PDF and jsPDF exports.",
      bn: "Proposal 007-\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 \u09AA\u09B0\u09C0\u0995\u09CD\u09B7\u09BE \u0993 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u099F \u0995\u09BE\u09B0\u09CD\u09A1 \u09AC\u09CD\u09AF\u09AC\u09B8\u09CD\u09A5\u09BE\u09AA\u09A8\u09BE\u0964"
    },
    iconKey: "idCard",
    requiredPermission: "courses:manage",
    minimumRole: "admin_trainer",
    keywords: ["admit card", "exam", "roll", "registration", "bulk", "\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u099F"],
    deliverables: [
      { en: "Single & bulk printable admit cards", bn: "\u098F\u0995\u0995 \u0993 \u09AC\u09BE\u09B2\u09CD\u0995 \u09AA\u09CD\u09B0\u09BF\u09A8\u09CD\u099F-\u09B0\u09C7\u09A1\u09BF \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u099F \u0995\u09BE\u09B0\u09CD\u09A1" },
      { en: "Unique admit code & PDF export", bn: "\u0987\u0989\u09A8\u09BF\u0995 \u0995\u09CB\u09A1 \u0993 PDF \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  },
  {
    id: "marksheet-generator",
    slug: "marksheet-generator",
    category: "training",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Examinations", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u09AA\u09B0\u09C0\u0995\u09CD\u09B7\u09BE" },
    status: "active",
    viewId: "marksheet_generator",
    name: { en: "Marksheet Generator", bn: "\u09AE\u09BE\u09B0\u09CD\u0995\u09B6\u09BF\u099F \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0" },
    shortDescription: {
      en: "Compute totals, percentages, configurable grades, pass/fail, optional ranking, and handle absent/incomplete marks cleanly.",
      bn: "\u0995\u09A8\u09AB\u09BF\u0997\u09BE\u09B0\u09AF\u09CB\u0997\u09CD\u09AF \u0997\u09CD\u09B0\u09C7\u09A1, \u09AA\u09BE\u09B8/\u09AB\u09C7\u09B2, \u0990\u099A\u09CD\u099B\u09BF\u0995 \u09B0\u200D\u09CD\u09AF\u09BE\u0982\u0995\u09BF\u0982 \u0993 \u0985\u09A8\u09C1\u09AA\u09B8\u09CD\u09A5\u09BF\u09A4/\u0985\u09B8\u09AE\u09CD\u09AA\u09C2\u09B0\u09CD\u09A3 \u09A8\u09AE\u09CD\u09AC\u09B0\u09B8\u09B9 \u09AE\u09BE\u09B0\u09CD\u0995\u09B6\u09BF\u099F \u09A4\u09C8\u09B0\u09BF \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Never fabricates marks; validates 0\u2013max bounds both client-side and in Proposal 007 trigger validate_training_mark_bounds().",
      bn: "\u09A8\u09BF\u09B0\u09CD\u09AD\u09C1\u09B2 \u09A8\u09AE\u09CD\u09AC\u09B0 \u09AF\u09BE\u099A\u09BE\u0987, \u09AC\u09CD\u09AF\u09BE\u099A \u09B8\u09BE\u09B0\u09BE\u0982\u09B6 \u0993 \u09AA\u09CD\u09B0\u09BF\u09A8\u09CD\u099F-\u0989\u09AA\u09AF\u09CB\u0997\u09C0 \u09AE\u09BE\u09B0\u09CD\u0995\u09B6\u09BF\u099F PDF\u0964"
    },
    iconKey: "barChart",
    requiredPermission: "courses:manage",
    minimumRole: "admin_trainer",
    keywords: ["marksheet", "grade", "gpa", "result", "exam", "rank", "\u09AE\u09BE\u09B0\u09CD\u0995\u09B6\u09BF\u099F"],
    deliverables: [
      { en: "Configurable grading & pass/fail engine", bn: "\u0995\u09A8\u09AB\u09BF\u0997\u09BE\u09B0\u09AF\u09CB\u0997\u09CD\u09AF \u0997\u09CD\u09B0\u09C7\u09A1\u09BF\u0982 \u0993 \u09AA\u09BE\u09B8/\u09AB\u09C7\u09B2 \u0987\u099E\u09CD\u099C\u09BF\u09A8" },
      { en: "Printable marksheet & batch summary", bn: "\u09AA\u09CD\u09B0\u09BF\u09A8\u09CD\u099F-\u09B0\u09C7\u09A1\u09BF \u09AE\u09BE\u09B0\u09CD\u0995\u09B6\u09BF\u099F \u0993 \u09AC\u09CD\u09AF\u09BE\u099A \u09B8\u09BE\u09B0\u09BE\u0982\u09B6" }
    ]
  },
  {
    id: "batch-cohort-manager",
    slug: "batch-cohort-manager",
    category: "training",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Training Ops", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u099F\u09CD\u09B0\u09C7\u09A8\u09BF\u0982 \u0985\u09AA\u09B8" },
    status: "active",
    viewId: "batch_manager",
    name: { en: "Batch & Cohort Manager", bn: "\u09AC\u09CD\u09AF\u09BE\u099A \u0993 \u0995\u09CB\u09B9\u09B0\u09CD\u099F \u09AE\u09CD\u09AF\u09BE\u09A8\u09C7\u099C\u09BE\u09B0" },
    shortDescription: {
      en: "Create, edit, archive, and track training batches, capacities, trainers, enrolled students, and batch summaries.",
      bn: "\u099F\u09CD\u09B0\u09C7\u09A8\u09BF\u0982 \u09AC\u09CD\u09AF\u09BE\u099A, \u09A7\u09BE\u09B0\u09A3\u0995\u09CD\u09B7\u09AE\u09A4\u09BE, \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u09A4\u09BE\u09B2\u09BF\u0995\u09BE \u0993 \u0985\u09AC\u09B8\u09CD\u09A5\u09BE (\u09B8\u0995\u09CD\u09B0\u09BF\u09AF\u09BC/\u09B8\u09AE\u09CD\u09AA\u09A8\u09CD\u09A8/\u0986\u09B0\u09CD\u0995\u09BE\u0987\u09AD) \u09AA\u09B0\u09BF\u099A\u09BE\u09B2\u09A8\u09BE \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Central hub backed by Proposal 007 (training_batches & training_students) with CSV/JSON/PDF exports.",
      bn: "Proposal 007-\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 \u0995\u09C7\u09A8\u09CD\u09A6\u09CD\u09B0\u09C0\u09AF\u09BC \u09AC\u09CD\u09AF\u09BE\u099A \u0993 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u09AA\u09B0\u09BF\u099A\u09BE\u09B2\u09A8\u09BE\u0964"
    },
    iconKey: "users",
    requiredPermission: "tools:training",
    minimumRole: "admin_trainer",
    keywords: ["batch", "cohort", "students", "enrollment", "capacity", "\u09AC\u09CD\u09AF\u09BE\u099A"],
    deliverables: [
      { en: "Batch lifecycle CRUD & student roster", bn: "\u09AC\u09CD\u09AF\u09BE\u099A \u09B2\u09BE\u0987\u09AB\u09B8\u09BE\u0987\u0995\u09C7\u09B2 \u0993 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 \u09A4\u09BE\u09B2\u09BF\u0995\u09BE" },
      { en: "Search, filter & summary export", bn: "\u09B8\u09BE\u09B0\u09CD\u099A, \u09AB\u09BF\u09B2\u09CD\u099F\u09BE\u09B0 \u0993 \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  },
  {
    id: "industrial-attachment-log",
    slug: "industrial-attachment-log",
    category: "training",
    phase: 3,
    phaseWeekLabel: { en: "Phase 3 \xB7 Attachment", bn: "\u09A7\u09BE\u09AA \u09E9 \xB7 \u098F\u099F\u09BE\u099A\u09AE\u09C7\u09A8\u09CD\u099F" },
    status: "active",
    viewId: "attachment_log",
    name: { en: "Industrial Attachment Project Log", bn: "\u0987\u09A8\u09CD\u09A1\u09BE\u09B8\u09CD\u099F\u09CD\u09B0\u09BF\u09AF\u09BC\u09BE\u09B2 \u098F\u099F\u09BE\u099A\u09AE\u09C7\u09A8\u09CD\u099F \u09AA\u09CD\u09B0\u099C\u09C7\u0995\u09CD\u099F \u09B2\u0997" },
    shortDescription: {
      en: "Track student attachment organizations, supervisors, daily/weekly work logs, skills, challenges, and trainer comments.",
      bn: "\u09AA\u09CD\u09B0\u09A4\u09BF\u09B7\u09CD\u09A0\u09BE\u09A8, \u09B8\u09C1\u09AA\u09BE\u09B0\u09AD\u09BE\u0987\u099C\u09BE\u09B0, \u09A6\u09C8\u09A8\u09BF\u0995/\u09B8\u09BE\u09AA\u09CD\u09A4\u09BE\u09B9\u09BF\u0995 \u0995\u09BE\u099C\u09C7\u09B0 \u09B2\u0997, \u09A6\u0995\u09CD\u09B7\u09A4\u09BE, \u099A\u09CD\u09AF\u09BE\u09B2\u09C7\u099E\u09CD\u099C \u0993 \u09AE\u09A8\u09CD\u09A4\u09AC\u09CD\u09AF \u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u0995 \u0995\u09B0\u09C1\u09A8\u0964"
    },
    detailedScope: {
      en: "Backed by Proposal 007 (training_attachment_projects) with trigger-protected trainer-only supervisor_comments.",
      bn: "Proposal 007-\u09AD\u09BF\u09A4\u09CD\u09A4\u09BF\u0995 \u09A8\u09BF\u09B0\u09BE\u09AA\u09A6 \u098F\u099F\u09BE\u099A\u09AE\u09C7\u09A8\u09CD\u099F \u09B2\u0997\u09AC\u09C1\u0995 \u0993 \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F\u09AF\u09CB\u0997\u09CD\u09AF \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F\u0964"
    },
    iconKey: "briefcase",
    requiredPermission: "tools:training",
    minimumRole: "student_viewer",
    keywords: ["industrial", "attachment", "internship", "logbook", "supervisor", "\u098F\u099F\u09BE\u099A\u09AE\u09C7\u09A8\u09CD\u099F"],
    deliverables: [
      { en: "Structured work logs & progress tracker", bn: "\u09B8\u09CD\u099F\u09CD\u09B0\u09BE\u0995\u099A\u09BE\u09B0\u09CD\u09A1 \u0995\u09BE\u099C\u09C7\u09B0 \u09B2\u0997 \u0993 \u0985\u0997\u09CD\u09B0\u0997\u09A4\u09BF \u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u0995\u09BE\u09B0" },
      { en: "Trainer comments & report export", bn: "\u09AA\u09CD\u09B0\u09B6\u09BF\u0995\u09CD\u09B7\u0995\u09C7\u09B0 \u09AE\u09A8\u09CD\u09A4\u09AC\u09CD\u09AF \u0993 \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F" }
    ]
  }
];

// src/config/roles.ts
var ROLE_ORDER = [
  "super_admin",
  "admin_trainer",
  "team_member",
  "student_viewer"
];
var PERMISSION_CATALOG = [
  {
    id: "workspace:configure",
    label: { en: "Configure workspace settings", bn: "\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09B8\u09CD\u09AA\u09C7\u09B8 \u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u09AA\u09B0\u09BF\u099A\u09BE\u09B2\u09A8\u09BE" },
    group: "governance"
  },
  {
    id: "roles:manage",
    label: { en: "Assign & edit user roles", bn: "\u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0\u0995\u09BE\u09B0\u09C0\u09B0 \u09AD\u09C2\u09AE\u09BF\u0995\u09BE \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8" },
    group: "governance"
  },
  {
    id: "members:invite",
    label: { en: "Invite new members", bn: "\u09A8\u09A4\u09C1\u09A8 \u09B8\u09A6\u09B8\u09CD\u09AF \u0986\u09AE\u09A8\u09CD\u09A4\u09CD\u09B0\u09A3" },
    group: "governance"
  },
  {
    id: "members:view",
    label: { en: "View team roster", bn: "\u09A6\u09B2\u09C7\u09B0 \u09A4\u09BE\u09B2\u09BF\u0995\u09BE \u09A6\u09C7\u0996\u09BE" },
    group: "governance"
  },
  {
    id: "tools:manage_registry",
    label: { en: "Manage tool registry & phases", bn: "\u099F\u09C1\u09B2 \u09B0\u09C7\u099C\u09BF\u09B8\u09CD\u099F\u09CD\u09B0\u09BF \u0993 \u09A7\u09BE\u09AA \u09AA\u09B0\u09BF\u099A\u09BE\u09B2\u09A8\u09BE" },
    group: "governance"
  },
  {
    id: "audit:view",
    label: { en: "Read workspace audit log", bn: "\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09B8\u09CD\u09AA\u09C7\u09B8 \u0985\u09A1\u09BF\u099F \u09B2\u0997 \u09A6\u09C7\u0996\u09BE" },
    group: "governance"
  },
  {
    id: "tools:web_dev",
    label: { en: "Use Web Development Tools", bn: "\u0993\u09AF\u09BC\u09C7\u09AC \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09AE\u09C7\u09A8\u09CD\u099F \u099F\u09C1\u09B2 \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0" },
    group: "modules"
  },
  {
    id: "tools:marketing",
    label: { en: "Use Digital Marketing Tools", bn: "\u09A1\u09BF\u099C\u09BF\u099F\u09BE\u09B2 \u09AE\u09BE\u09B0\u09CD\u0995\u09C7\u099F\u09BF\u0982 \u099F\u09C1\u09B2 \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0" },
    group: "modules"
  },
  {
    id: "tools:training",
    label: { en: "Use Basic Computer & Training Tools", bn: "\u09AC\u09C7\u09B8\u09BF\u0995 \u0995\u09AE\u09CD\u09AA\u09BF\u0989\u099F\u09BE\u09B0 \u0993 \u099F\u09CD\u09B0\u09C7\u09A8\u09BF\u0982 \u099F\u09C1\u09B2 \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0" },
    group: "training"
  },
  {
    id: "courses:manage",
    label: { en: "Publish & update training guides", bn: "\u099F\u09CD\u09B0\u09C7\u09A8\u09BF\u0982 \u0997\u09BE\u0987\u09A1 \u09AA\u09CD\u09B0\u0995\u09BE\u09B6 \u0993 \u09B8\u09AE\u09CD\u09AA\u09BE\u09A6\u09A8\u09BE" },
    group: "training"
  }
];
var ROLE_DEFINITIONS = {
  super_admin: {
    id: "super_admin",
    level: 4,
    label: { en: "Super Admin", bn: "\u09B8\u09C1\u09AA\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8" },
    shortLabel: { en: "Super Admin", bn: "\u09B8\u09C1\u09AA\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8" },
    description: {
      en: "Full governance over workspace settings, database readiness, role assignments, and all three tool tracks.",
      bn: "\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09B8\u09CD\u09AA\u09C7\u09B8 \u09B8\u09C7\u099F\u09BF\u0982\u09B8, \u09A1\u09BE\u099F\u09BE\u09AC\u09C7\u09B8 \u09B8\u0982\u09AF\u09CB\u0997, \u09AD\u09C2\u09AE\u09BF\u0995\u09BE \u09A8\u09BF\u09B0\u09CD\u09A7\u09BE\u09B0\u09A3 \u098F\u09AC\u0982 \u09A4\u09BF\u09A8\u099F\u09BF \u09AE\u09A1\u09BF\u0989\u09B2\u09C7\u09B0 \u0993\u09AA\u09B0 \u09B8\u09AE\u09CD\u09AA\u09C2\u09B0\u09CD\u09A3 \u09A8\u09BF\u09AF\u09BC\u09A8\u09CD\u09A4\u09CD\u09B0\u09A3\u0964"
    },
    permissions: [
      "workspace:configure",
      "roles:manage",
      "members:invite",
      "members:view",
      "tools:web_dev",
      "tools:marketing",
      "tools:training",
      "tools:manage_registry",
      "courses:manage",
      "audit:view"
    ]
  },
  admin_trainer: {
    id: "admin_trainer",
    level: 3,
    label: { en: "Admin / Trainer", bn: "\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 / \u09AA\u09CD\u09B0\u09B6\u09BF\u0995\u09CD\u09B7\u0995" },
    shortLabel: { en: "Admin / Trainer", bn: "\u09AA\u09CD\u09B0\u09B6\u09BF\u0995\u09CD\u09B7\u0995" },
    description: {
      en: "Manages training courses, invites cohorts, reviews audit activity, and uses every operational tool track.",
      bn: "\u099F\u09CD\u09B0\u09C7\u09A8\u09BF\u0982 \u0995\u09CB\u09B0\u09CD\u09B8 \u09AA\u09B0\u09BF\u099A\u09BE\u09B2\u09A8\u09BE, \u09B8\u09A6\u09B8\u09CD\u09AF \u0986\u09AE\u09A8\u09CD\u09A4\u09CD\u09B0\u09A3, \u0985\u09A1\u09BF\u099F \u09B2\u0997 \u09AA\u09B0\u09CD\u09AF\u09AC\u09C7\u0995\u09CD\u09B7\u09A3 \u098F\u09AC\u0982 \u09B8\u09AC \u099F\u09C1\u09B2 \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0\u09C7\u09B0 \u0985\u09A7\u09BF\u0995\u09BE\u09B0\u0964"
    },
    permissions: [
      "members:invite",
      "members:view",
      "tools:web_dev",
      "tools:marketing",
      "tools:training",
      "courses:manage",
      "audit:view"
    ]
  },
  team_member: {
    id: "team_member",
    level: 2,
    label: { en: "Team Member", bn: "\u099F\u09BF\u09AE \u09AE\u09C7\u09AE\u09CD\u09AC\u09BE\u09B0" },
    shortLabel: { en: "Team Member", bn: "\u099F\u09BF\u09AE \u09AE\u09C7\u09AE\u09CD\u09AC\u09BE\u09B0" },
    description: {
      en: "Executes day-to-day workflows across Web Development, Digital Marketing, and Training tool tracks.",
      bn: "\u0993\u09AF\u09BC\u09C7\u09AC \u09A1\u09C7\u09AD\u09C7\u09B2\u09AA\u09AE\u09C7\u09A8\u09CD\u099F, \u09A1\u09BF\u099C\u09BF\u099F\u09BE\u09B2 \u09AE\u09BE\u09B0\u09CD\u0995\u09C7\u099F\u09BF\u0982 \u0993 \u099F\u09CD\u09B0\u09C7\u09A8\u09BF\u0982 \u09AE\u09A1\u09BF\u0989\u09B2\u09C7\u09B0 \u09A6\u09C8\u09A8\u09A8\u09CD\u09A6\u09BF\u09A8 \u0995\u09BE\u099C \u09B8\u09AE\u09CD\u09AA\u09BE\u09A6\u09A8\u09C7\u09B0 \u0985\u09A7\u09BF\u0995\u09BE\u09B0\u0964"
    },
    permissions: [
      "members:view",
      "tools:web_dev",
      "tools:marketing",
      "tools:training"
    ]
  },
  student_viewer: {
    id: "student_viewer",
    level: 1,
    label: { en: "Student / Viewer", bn: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0 / \u09A6\u09B0\u09CD\u09B6\u0995" },
    shortLabel: { en: "Student", bn: "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0" },
    description: {
      en: "Accesses Basic Computer & Training modules and browses published reference documentation.",
      bn: "\u09AC\u09C7\u09B8\u09BF\u0995 \u0995\u09AE\u09CD\u09AA\u09BF\u0989\u099F\u09BE\u09B0 \u0993 \u099F\u09CD\u09B0\u09C7\u09A8\u09BF\u0982 \u09AE\u09A1\u09BF\u0989\u09B2 \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0 \u098F\u09AC\u0982 \u09AA\u09CD\u09B0\u0995\u09BE\u09B6\u09BF\u09A4 \u09A8\u09BF\u09B0\u09CD\u09A6\u09C7\u09B6\u09BF\u0995\u09BE \u09A6\u09C7\u0996\u09BE\u09B0 \u09B8\u09C0\u09AE\u09BF\u09A4 \u0985\u09A7\u09BF\u0995\u09BE\u09B0\u0964"
    },
    permissions: ["tools:training"]
  }
};
function hasPermission(role, permission) {
  const def = ROLE_DEFINITIONS[role];
  if (!def) return false;
  return def.permissions.includes(permission);
}
function meetsMinimumRole(currentRole, minimumRole) {
  return ROLE_DEFINITIONS[currentRole].level >= ROLE_DEFINITIONS[minimumRole].level;
}
function getRoleList() {
  return ROLE_ORDER.map((roleId) => ROLE_DEFINITIONS[roleId]);
}

// src/config/roadmap.ts
var APPROVED_ROADMAP = [
  {
    phaseNumber: 1,
    weekRange: { en: "Week 1\u20132", bn: "\u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09E7\u2013\u09E8" },
    title: { en: "Phase 1 \u2014 Foundation", bn: "\u09A7\u09BE\u09AA \u09E7 \u2014 \u09AB\u09BE\u0989\u09A8\u09CD\u09A1\u09C7\u09B6\u09A8" },
    summary: {
      en: "Application shell, bilingual UI system, RBAC permission matrix, modular tool registry, backend API boundary, and Supabase PostgreSQL schema blueprint.",
      bn: "\u0985\u09CD\u09AF\u09BE\u09AA\u09CD\u09B2\u09BF\u0995\u09C7\u09B6\u09A8 \u09B6\u09C7\u09B2, \u09A6\u09CD\u09AC\u09BF\u09AD\u09BE\u09B7\u09BF\u0995 \u0987\u0989\u0986\u0987, RBAC \u09AA\u09BE\u09B0\u09AE\u09BF\u09B6\u09A8 \u09AE\u09CD\u09AF\u09BE\u099F\u09CD\u09B0\u09BF\u0995\u09CD\u09B8, \u09AE\u09A1\u09C1\u09B2\u09BE\u09B0 \u099F\u09C1\u09B2 \u09B0\u09C7\u099C\u09BF\u09B8\u09CD\u099F\u09CD\u09B0\u09BF, \u09AC\u09CD\u09AF\u09BE\u0995\u098F\u09A8\u09CD\u09A1 \u098F\u09AA\u09BF\u0986\u0987 \u098F\u09AC\u0982 Supabase PostgreSQL \u09B8\u09CD\u0995\u09BF\u09AE\u09BE\u0964"
    },
    status: "active",
    milestones: [
      {
        id: "p1-shell",
        title: {
          en: "Responsive SaaS dashboard shell, sidebar, and top navigation bar",
          bn: "\u09B0\u09C7\u09B8\u09AA\u09A8\u09CD\u09B8\u09BF\u09AD \u09A1\u09CD\u09AF\u09BE\u09B6\u09AC\u09CB\u09B0\u09CD\u09A1 \u09B6\u09C7\u09B2, \u09B8\u09BE\u0987\u09A1\u09AC\u09BE\u09B0 \u098F\u09AC\u0982 \u099F\u09AA \u09A8\u09C7\u09AD\u09BF\u0997\u09C7\u09B6\u09A8 \u09AC\u09BE\u09B0"
        },
        status: "completed"
      },
      {
        id: "p1-registry",
        title: {
          en: "Modular tool registry with instant search, filtering, and pin persistence",
          bn: "\u09B8\u09BE\u09B0\u09CD\u099A, \u09AB\u09BF\u09B2\u09CD\u099F\u09BE\u09B0 \u0993 \u09AA\u09BF\u09A8 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3\u09B8\u09B9 \u09AE\u09A1\u09C1\u09B2\u09BE\u09B0 \u099F\u09C1\u09B2 \u09B0\u09C7\u099C\u09BF\u09B8\u09CD\u099F\u09CD\u09B0\u09BF"
        },
        status: "completed"
      },
      {
        id: "p1-i18n",
        title: {
          en: "Full English & Bangla (\u09AC\u09BE\u0982\u09B2\u09BE) localization with persistent selection",
          bn: "\u0987\u0982\u09B0\u09C7\u099C\u09BF \u0993 \u09AC\u09BE\u0982\u09B2\u09BE \u09A6\u09CD\u09AC\u09BF\u09AD\u09BE\u09B7\u09BF\u0995 \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u09AB\u09C7\u09B8 \u098F\u09AC\u0982 \u09AD\u09BE\u09B7\u09BE \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3"
        },
        status: "completed"
      },
      {
        id: "p1-rbac",
        title: {
          en: "4-role RBAC permission matrix & interactive access preview",
          bn: "\u09EA\u099F\u09BF \u09AD\u09C2\u09AE\u09BF\u0995\u09BE\u09B0 RBAC \u09AA\u09BE\u09B0\u09AE\u09BF\u09B6\u09A8 \u09AE\u09CD\u09AF\u09BE\u099F\u09CD\u09B0\u09BF\u0995\u09CD\u09B8 \u0993 \u0985\u09CD\u09AF\u09BE\u0995\u09CD\u09B8\u09C7\u09B8 \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989"
        },
        status: "completed"
      },
      {
        id: "p1-supabase",
        title: {
          en: "Supabase PostgreSQL migration SQL, RLS policies, and typed client adapter",
          bn: "Supabase PostgreSQL \u09AE\u09BE\u0987\u0997\u09CD\u09B0\u09C7\u09B6\u09A8 SQL, RLS \u09A8\u09C0\u09A4\u09BF \u0993 \u099F\u09BE\u0987\u09AA\u09A1 \u0995\u09CD\u09B2\u09BE\u09AF\u09BC\u09C7\u09A8\u09CD\u099F"
        },
        status: "completed"
      },
      {
        id: "p1-env",
        title: {
          en: "Supabase PostgreSQL & Auth live verification (requires environment variables)",
          bn: "Supabase PostgreSQL \u0993 Auth \u09B2\u09BE\u0987\u09AD \u09AF\u09BE\u099A\u09BE\u0987 (\u098F\u09A8\u09AD\u09BE\u09AF\u09BC\u09B0\u09A8\u09AE\u09C7\u09A8\u09CD\u099F \u09AD\u09C7\u09B0\u09BF\u09AF\u09BC\u09C7\u09AC\u09B2 \u09AA\u09CD\u09B0\u09AF\u09BC\u09CB\u099C\u09A8)"
        },
        status: "in_progress"
      }
    ]
  },
  {
    phaseNumber: 2,
    weekRange: { en: "Week 3\u20134", bn: "\u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09E9\u2013\u09EA" },
    title: { en: "Phase 2 \u2014 Core Tool Modules", bn: "\u09A7\u09BE\u09AA \u09E8 \u2014 \u09AE\u09C2\u09B2 \u099F\u09C1\u09B2 \u09AE\u09A1\u09BF\u0989\u09B2" },
    summary: {
      en: "Deliver AI Story & Ad Copy Generator, Page Audit & SEO Helpers, WooCommerce Helpers, and the unified Export Engine.",
      bn: "\u098F\u0986\u0987 \u09B8\u09CD\u099F\u09CB\u09B0\u09BF \u0993 \u0985\u09CD\u09AF\u09BE\u09A1 \u0995\u09AA\u09BF \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0, \u09AA\u09C7\u099C \u0985\u09A1\u09BF\u099F \u0993 \u098F\u09B8\u0987\u0993 \u09B9\u09C7\u09B2\u09CD\u09AA\u09BE\u09B0, WooCommerce \u09B9\u09C7\u09B2\u09CD\u09AA\u09BE\u09B0 \u098F\u09AC\u0982 \u0987\u0989\u09A8\u09BF\u09AB\u09BE\u0987\u09A1 \u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F \u0987\u099E\u09CD\u099C\u09BF\u09A8 \u09A8\u09BF\u09B0\u09CD\u09AE\u09BE\u09A3\u0964"
    },
    status: "active",
    milestones: [
      {
        id: "p2-ai",
        title: {
          en: "AI Story & Ad Copy Generator (8 modes including SEO & email sequences via server-side Gemini)",
          bn: "\u098F\u0986\u0987 \u09B8\u09CD\u099F\u09CB\u09B0\u09BF \u0993 \u0985\u09CD\u09AF\u09BE\u09A1 \u0995\u09AA\u09BF \u099C\u09C7\u09A8\u09BE\u09B0\u09C7\u099F\u09B0 (\u098F\u09B8\u0987\u0993 \u0993 \u0987\u09AE\u09C7\u0987\u09B2 \u09B8\u09BF\u0995\u09CB\u09AF\u09BC\u09C7\u09A8\u09CD\u09B8\u09B8\u09B9 \u09EE\u099F\u09BF \u09AE\u09CB\u09A1)"
        },
        status: "completed"
      },
      {
        id: "p2-seo",
        title: {
          en: "Page Audit, SEO Brief & Keyword Planner (Meta/OG preview, intent clustering, checklists)",
          bn: "\u09AA\u09C7\u099C \u0985\u09A1\u09BF\u099F, \u098F\u09B8\u0987\u0993 \u09AC\u09CD\u09B0\u09BF\u09AB \u0993 \u0995\u09BF\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09AA\u09CD\u09B2\u09CD\u09AF\u09BE\u09A8\u09BE\u09B0 (\u09AE\u09C7\u099F\u09BE/\u0993\u099C\u09BF \u09AA\u09CD\u09B0\u09BF\u09AD\u09BF\u0989, \u0987\u09A8\u09CD\u099F\u09C7\u09A8\u09CD\u099F \u0995\u09CD\u09B2\u09BE\u09B8\u09CD\u099F\u09BE\u09B0, \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F)"
        },
        status: "completed"
      },
      {
        id: "p2-woo",
        title: {
          en: "WooCommerce Helpers (multiline CSV formatter, hooks, shortcodes, migration checklist)",
          bn: "WooCommerce \u09B9\u09C7\u09B2\u09CD\u09AA\u09BE\u09B0 (\u09AE\u09BE\u09B2\u09CD\u099F\u09BF\u09B2\u09BE\u0987\u09A8 CSV, \u09B9\u09C1\u0995, \u09B6\u09B0\u09CD\u099F\u0995\u09CB\u09A1, \u09AE\u09BE\u0987\u0997\u09CD\u09B0\u09C7\u09B6\u09A8 \u099A\u09C7\u0995\u09B2\u09BF\u09B8\u09CD\u099F)"
        },
        status: "completed"
      },
      {
        id: "p2-export",
        title: {
          en: "Export Engine (multi-column CSV, JSON, TXT, DOCX & artifact reopening)",
          bn: "\u098F\u0995\u09CD\u09B8\u09AA\u09CB\u09B0\u09CD\u099F \u0987\u099E\u09CD\u099C\u09BF\u09A8 (\u09AE\u09BE\u09B2\u09CD\u099F\u09BF-\u0995\u09B2\u09BE\u09AE CSV, JSON, TXT, DOCX \u0993 \u0986\u09B0\u09CD\u099F\u09BF\u09AB\u09CD\u09AF\u09BE\u0995\u09CD\u099F \u09AA\u09C1\u09A8\u09B0\u09BE\u09AF\u09BC \u0996\u09CB\u09B2\u09BE)"
        },
        status: "completed"
      }
    ]
  },
  {
    phaseNumber: 3,
    weekRange: { en: "Week 5\u20136", bn: "\u09B8\u09AA\u09CD\u09A4\u09BE\u09B9 \u09EB\u2013\u09EC" },
    title: { en: "Phase 3 \u2014 Training, Analytics & Production Launch", bn: "\u09A7\u09BE\u09AA \u09E9 \u2014 \u099F\u09CD\u09B0\u09C7\u09A8\u09BF\u0982, \u0985\u09CD\u09AF\u09BE\u09A8\u09BE\u09B2\u09BF\u099F\u09BF\u0995\u09CD\u09B8 \u0993 \u09B2\u099E\u09CD\u099A" },
    summary: {
      en: "All 17 interactive tool workbenches implemented. Remaining live steps require Supabase env vars, GEMINI_API_KEY, and production deployment.",
      bn: "\u09E7\u09ED\u099F\u09BF \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u0985\u09CD\u09AF\u09BE\u0995\u09CD\u099F\u09BF\u09AD \u099F\u09C1\u09B2 \u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u0995\u09AC\u09C7\u099E\u09CD\u099A \u09B8\u09AE\u09CD\u09AA\u09A8\u09CD\u09A8\u0964 \u0985\u09AC\u09B6\u09BF\u09B7\u09CD\u099F \u09B2\u09BE\u0987\u09AD \u09A7\u09BE\u09AA\u0997\u09C1\u09B2\u09CB\u09B0 \u099C\u09A8\u09CD\u09AF Supabase, GEMINI_API_KEY \u0993 \u09AA\u09CD\u09B0\u09CB\u09A1\u09BE\u0995\u09B6\u09A8 \u09A1\u09BF\u09AA\u09CD\u09B2\u09AF\u09BC\u09AE\u09C7\u09A8\u09CD\u099F \u09AA\u09CD\u09B0\u09AF\u09BC\u09CB\u099C\u09A8\u0964"
    },
    status: "active",
    milestones: [
      {
        id: "p3-tools",
        title: {
          en: "Web Vitals Audit, Email Sequence Planner, ROAS Calculator, Syllabus & Quiz Builder",
          bn: "\u0993\u09AF\u09BC\u09C7\u09AC \u09AD\u09BE\u0987\u099F\u09BE\u09B2\u09B8 \u0985\u09A1\u09BF\u099F, \u0987\u09AE\u09C7\u0987\u09B2 \u09AA\u09CD\u09B2\u09CD\u09AF\u09BE\u09A8\u09BE\u09B0, ROAS \u0995\u09CD\u09AF\u09BE\u09B2\u0995\u09C1\u09B2\u09C7\u099F\u09B0, \u09B8\u09BF\u09B2\u09C7\u09AC\u09BE\u09B8 \u0993 \u0995\u09C1\u0987\u099C \u09AC\u09BF\u09B2\u09CD\u09A1\u09BE\u09B0"
        },
        status: "completed"
      },
      {
        id: "p3-audit",
        title: {
          en: "Live Supabase Auth sessions, role provisioning SQL, and workspace audit trail verification",
          bn: "\u09B2\u09BE\u0987\u09AD Supabase Auth \u09B8\u09C7\u09B6\u09A8, \u09B0\u09CB\u09B2 \u09AA\u09CD\u09B0\u09CB\u09AD\u09BF\u09B6\u09A8\u09BF\u0982 SQL \u0993 \u0985\u09A1\u09BF\u099F \u099F\u09CD\u09B0\u09C7\u0987\u09B2 \u09AF\u09BE\u099A\u09BE\u0987"
        },
        status: "in_progress"
      },
      {
        id: "p3-qa",
        title: {
          en: "Production environment secrets, GitHub sync, and Vercel deployment verification",
          bn: "\u09AA\u09CD\u09B0\u09CB\u09A1\u09BE\u0995\u09B6\u09A8 \u098F\u09A8\u09AD\u09BE\u09AF\u09BC\u09B0\u09A8\u09AE\u09C7\u09A8\u09CD\u099F \u09B8\u09BF\u0995\u09CD\u09B0\u09C7\u099F, GitHub \u09B8\u09BF\u0999\u09CD\u0995 \u0993 Vercel \u09A1\u09BF\u09AA\u09CD\u09B2\u09AF\u09BC\u09AE\u09C7\u09A8\u09CD\u099F \u09AF\u09BE\u099A\u09BE\u0987"
        },
        status: "scheduled"
      }
    ]
  }
];

// src/utils/toolFilters.ts
function canRoleAccessTool(role, tool) {
  return hasPermission(role, tool.requiredPermission) && meetsMinimumRole(role, tool.minimumRole);
}
function annotateToolsWithAccess(tools, role) {
  return tools.map((tool) => {
    const accessible = canRoleAccessTool(role, tool);
    return {
      ...tool,
      accessible,
      access: {
        accessible,
        minimumRole: tool.minimumRole,
        requiredPermission: tool.requiredPermission,
        evaluatedForRole: role
      }
    };
  });
}
function filterTools(tools, criteria, activeRole, pinnedToolIds) {
  const normalizedQuery = criteria.query.trim().toLowerCase();
  const pinnedSet = new Set(pinnedToolIds);
  return tools.filter((tool) => {
    if (criteria.category !== "all" && tool.category !== criteria.category) {
      return false;
    }
    if (criteria.phase !== "all" && tool.phase !== criteria.phase) {
      return false;
    }
    if (criteria.onlyPinned && !pinnedSet.has(tool.id)) {
      return false;
    }
    const accessible = canRoleAccessTool(activeRole, tool);
    if (criteria.accessScope === "accessible" && !accessible) {
      return false;
    }
    if (criteria.accessScope === "restricted" && accessible) {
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
      ...tool.keywords
    ].join(" ").toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}
function summarizeToolRegistry(tools, activeRole) {
  let foundationReady = 0;
  let activeCount = 0;
  let planned = 0;
  let accessibleCount = 0;
  let restrictedCount = 0;
  const byCategory = { web_dev: 0, marketing: 0, training: 0 };
  for (const tool of tools) {
    byCategory[tool.category] += 1;
    if (tool.status === "active") {
      activeCount += 1;
    } else if (tool.status === "foundation_ready") {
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
    byCategory
  };
}

// src/lib/supabase/url.ts
var SUPABASE_PROJECT_HOSTNAME_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.supabase\.(?:co|in)$/i;
var TRAILING_REST_PATH_RE = /\/rest\/v1$/i;
function isValidSupabaseHostname(hostname) {
  const normalizedHost = hostname.trim().toLowerCase();
  return SUPABASE_PROJECT_HOSTNAME_RE.test(normalizedHost);
}
function inspectSupabaseUrl(raw) {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    return {
      normalizedUrl: null,
      isValid: false,
      urlShape: "invalid",
      strippedRestSuffix: false
    };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      normalizedUrl: null,
      isValid: false,
      urlShape: "invalid",
      strippedRestSuffix: false
    };
  }
  const hostLower = parsed.hostname.toLowerCase();
  if (hostLower.includes("supabase.com") && parsed.pathname.includes("/dashboard")) {
    return {
      normalizedUrl: null,
      isValid: false,
      urlShape: "dashboard_url_mistake",
      strippedRestSuffix: false
    };
  }
  if (parsed.protocol !== "https:" || parsed.username !== "" || parsed.password !== "" || parsed.port !== "" || parsed.search !== "" || parsed.hash !== "" || !isValidSupabaseHostname(hostLower)) {
    return {
      normalizedUrl: null,
      isValid: false,
      urlShape: "invalid",
      strippedRestSuffix: false
    };
  }
  const withoutTrailingSlashes = parsed.pathname.replace(/\/+$/, "");
  const strippedRestSuffix = TRAILING_REST_PATH_RE.test(withoutTrailingSlashes);
  const cleanedPath = withoutTrailingSlashes.replace(TRAILING_REST_PATH_RE, "").replace(/\/+$/, "");
  if (cleanedPath !== "") {
    return {
      normalizedUrl: null,
      isValid: false,
      urlShape: "invalid",
      strippedRestSuffix: false
    };
  }
  return {
    normalizedUrl: parsed.origin,
    isValid: true,
    urlShape: "supabase_cloud",
    strippedRestSuffix
  };
}

// server/routes/aiRoutes.ts
import { Router } from "express";
import { z } from "zod";

// server/lib/supabaseAuth.ts
import { createClient } from "@supabase/supabase-js";

// src/utils/rolePolicy.ts
var ALL_WORKSPACE_ROLES = ROLE_ORDER;
var PRIVILEGED_ROLES = [
  "super_admin",
  "admin_trainer"
];
function isValidWorkspaceRole(value) {
  return value === "super_admin" || value === "admin_trainer" || value === "team_member" || value === "student_viewer";
}
function isPrivilegedWorkspaceRole(value) {
  return isValidWorkspaceRole(value) && PRIVILEGED_ROLES.includes(value);
}
function parsePublicAccountType(value) {
  if (value === "team_member" || value === "student_viewer") {
    return value;
  }
  return null;
}
function readRequestedAccountType(userMetadata) {
  if (!userMetadata || typeof userMetadata !== "object") return null;
  return parsePublicAccountType(userMetadata.requested_account_type);
}
function resolveAuthoritativeRole(rows, hadLookupError) {
  if (hadLookupError) {
    return {
      role: "student_viewer",
      roleSource: "lookup_error",
      hasMembership: false,
      workspaceId: null,
      memberships: []
    };
  }
  const memberships = (rows ?? []).filter(
    (row) => typeof row?.workspace_id === "string" && row.workspace_id.length > 0 && isValidWorkspaceRole(row?.role)
  ).map((row) => ({
    workspaceId: row.workspace_id,
    role: row.role
  })).sort((a, b) => ROLE_DEFINITIONS[b.role].level - ROLE_DEFINITIONS[a.role].level);
  if (memberships.length === 0) {
    return {
      role: "student_viewer",
      roleSource: "default_unassigned",
      hasMembership: false,
      workspaceId: null,
      memberships: []
    };
  }
  const primary = memberships[0];
  return {
    role: primary.role,
    roleSource: "database",
    hasMembership: true,
    workspaceId: primary.workspaceId,
    memberships
  };
}
function canChangeMemberRole(input) {
  if (input.actorRole !== "super_admin") {
    return {
      allowed: false,
      code: "ROLE_FORBIDDEN",
      reason: "Only a verified super_admin can change workspace member roles."
    };
  }
  if (!isValidWorkspaceRole(input.nextRole)) {
    return {
      allowed: false,
      code: "INVALID_ROLE",
      reason: "Requested role is not a valid workspace role."
    };
  }
  if (input.currentTargetRole === "super_admin" && input.nextRole !== "super_admin" && input.superAdminCount <= 1) {
    return {
      allowed: false,
      code: "LAST_SUPER_ADMIN",
      reason: "Cannot demote the last remaining super_admin in the workspace."
    };
  }
  if (input.actorUserId === input.targetUserId && input.currentTargetRole === "super_admin" && input.nextRole !== "super_admin") {
    return {
      allowed: false,
      code: "SELF_DEMOTION_BLOCKED",
      reason: "For owner safety, assign another super_admin before stepping down."
    };
  }
  return { allowed: true };
}

// server/lib/supabaseAuth.ts
var ALLOWED_AI_ROLES = [
  ...PRIVILEGED_ROLES,
  "team_member"
];
function getSupabasePublicEnv() {
  const rawUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
  const urlInfo = inspectSupabaseUrl(rawUrl);
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
  return { url: urlInfo.normalizedUrl ?? "", isValidUrl: urlInfo.isValid, anonKey };
}
function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string") return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return null;
  const token = match[1]?.trim() ?? "";
  return token.length > 20 ? token : null;
}
function createUserScopedClient(url, anonKey, token) {
  return createClient(url, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`
      }
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}
async function verifyAuthenticatedWorkspaceSession(req) {
  const { url, isValidUrl, anonKey } = getSupabasePublicEnv();
  if (!isValidUrl || !url || anonKey.length <= 10) {
    return {
      ok: false,
      status: 503,
      code: "AUTH_UNCONFIGURED",
      error: "Supabase authentication is not configured on the server."
    };
  }
  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: "AUTH_REQUIRED",
      error: "Authentication required. Please sign in with your Supabase account."
    };
  }
  try {
    const userClient = createUserScopedClient(url, anonKey, token);
    const { data: userData, error: userError } = await userClient.auth.getUser(token);
    if (userError || !userData?.user) {
      return {
        ok: false,
        status: 401,
        code: "INVALID_SESSION",
        error: "Invalid or expired session token. Please sign in again."
      };
    }
    const { data: membershipRows, error: membershipError } = await userClient.from("workspace_members").select("workspace_id, role").eq("user_id", userData.user.id).limit(20);
    const resolved = resolveAuthoritativeRole(membershipRows, Boolean(membershipError));
    const metadata = userData.user.user_metadata && typeof userData.user.user_metadata === "object" ? userData.user.user_metadata : null;
    return {
      ok: true,
      userClient,
      session: {
        userId: userData.user.id,
        email: userData.user.email ?? null,
        fullName: typeof metadata?.full_name === "string" && metadata.full_name.trim().length > 0 ? metadata.full_name.trim() : null,
        requestedAccountType: readRequestedAccountType(metadata),
        ...resolved
      }
    };
  } catch {
    return {
      ok: false,
      status: 502,
      code: "AUTH_SERVICE_ERROR",
      error: "Unable to reach Supabase authentication service."
    };
  }
}
function selectAuthorizedMembership(input) {
  if (input.memberships.length === 0) {
    return {
      ok: false,
      code: "NO_WORKSPACE_MEMBERSHIP",
      error: "No workspace membership found for this account. Assign a workspace role in Supabase before accessing protected endpoints."
    };
  }
  const requestedWorkspaceId = (input.requestedWorkspaceId ?? "").trim();
  const eligible = input.memberships.filter((m) => input.allowedRoles.includes(m.role));
  if (requestedWorkspaceId) {
    const match = eligible.find((m) => m.workspaceId === requestedWorkspaceId);
    if (!match) {
      return {
        ok: false,
        code: "WORKSPACE_FORBIDDEN",
        error: "You do not have permission for the requested workspace."
      };
    }
    return { ok: true, membership: match };
  }
  if (eligible.length === 0) {
    const highestRole = [...input.memberships].sort(
      (a, b) => (ROLE_DEFINITIONS[b.role]?.level ?? 0) - (ROLE_DEFINITIONS[a.role]?.level ?? 0)
    )[0]?.role;
    return {
      ok: false,
      code: "ROLE_FORBIDDEN",
      error: `Your workspace role (${highestRole ?? "student_viewer"}) is not permitted for this action.`
    };
  }
  const best = [...eligible].sort((a, b) => {
    const diff = (ROLE_DEFINITIONS[b.role]?.level ?? 0) - (ROLE_DEFINITIONS[a.role]?.level ?? 0);
    return diff !== 0 ? diff : a.workspaceId.localeCompare(b.workspaceId);
  })[0];
  return { ok: true, membership: best };
}
function requireWorkspaceRole(allowedRoles) {
  return async (req, res, next) => {
    const verified = await verifyAuthenticatedWorkspaceSession(req);
    if (!verified.ok) {
      res.status(verified.status).json({
        error: verified.error,
        code: verified.code
      });
      return;
    }
    const { session, userClient } = verified;
    if (session.roleSource === "lookup_error") {
      res.status(502).json({
        error: "Unable to verify workspace membership.",
        code: "MEMBERSHIP_LOOKUP_FAILED"
      });
      return;
    }
    const requestedWorkspaceRaw = req.headers["x-workspace-id"];
    const requestedWorkspaceId = typeof requestedWorkspaceRaw === "string" ? requestedWorkspaceRaw.trim() : "";
    const decision = selectAuthorizedMembership({
      memberships: session.hasMembership ? session.memberships : [],
      allowedRoles,
      requestedWorkspaceId
    });
    if (!decision.ok) {
      res.status(403).json({
        error: decision.error,
        code: decision.code
      });
      return;
    }
    req.workspaceUser = {
      userId: session.userId,
      email: session.email,
      workspaceId: decision.membership.workspaceId,
      role: decision.membership.role,
      memberships: session.memberships
    };
    req.supabaseUserClient = userClient;
    next();
  };
}

// server/lib/rateLimit.ts
var SlidingWindowRateLimiter = class {
  constructor(maxRequests, windowMs) {
    this.buckets = /* @__PURE__ */ new Map();
    this.lastPruneAt = Date.now();
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }
  check(key) {
    const now = Date.now();
    this.maybePrune(now);
    const cutoff = now - this.windowMs;
    const recent = (this.buckets.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterMs = Math.max(1e3, oldest + this.windowMs - now);
      this.buckets.set(key, recent);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1e3)
      };
    }
    recent.push(now);
    this.buckets.set(key, recent);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSeconds: 0
    };
  }
  maybePrune(now) {
    if (now - this.lastPruneAt < this.windowMs) return;
    this.lastPruneAt = now;
    const cutoff = now - this.windowMs;
    for (const [key, timestamps] of this.buckets.entries()) {
      const valid = timestamps.filter((ts) => ts > cutoff);
      if (valid.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, valid);
      }
    }
  }
};
var aiUserRateLimiter = new SlidingWindowRateLimiter(15, 6e4);
var verifyIpRateLimiter = new SlidingWindowRateLimiter(20, 6e4);
var validatorUserRateLimiter = new SlidingWindowRateLimiter(20, 6e4);
var certVerifyIpRateLimiter = new SlidingWindowRateLimiter(30, 6e4);

// server/lib/aiAdapter.ts
import { GoogleGenAI } from "@google/genai";
var DEFAULT_MODEL = "gemini-helium";
function getConfiguredApiKey() {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key || key === "YOUR_GEMINI_API_KEY" || key.length < 10) {
    return "";
  }
  return key;
}
function getConfiguredModel() {
  const envModel = (process.env.AI_MODEL || "").trim();
  return envModel.length > 0 ? envModel : DEFAULT_MODEL;
}
var cachedClientKey = "";
var cachedClient = null;
function getGeminiClient() {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) return null;
  if (!cachedClient || cachedClientKey !== apiKey) {
    cachedClientKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { "User-Agent": "aistudio-build" }
      }
    });
  }
  return cachedClient;
}
var SUPPORTED_AI_MODES = [
  "hooks",
  "facebook_ads",
  "ctas",
  "reels_story",
  "visual_prompts",
  "seo_keywords",
  "seo_brief",
  "email_sequence"
];
function getAiStatus() {
  return {
    configured: getConfiguredApiKey().length > 0,
    provider: "gemini",
    model: getConfiguredModel(),
    modes: [...SUPPORTED_AI_MODES]
  };
}
var TONE_GUIDE = {
  professional: "authoritative, clear, credible, and free of exaggerated hype",
  energetic: "punchy, vivid, high-momentum, and direct without spammy caps",
  empathetic: "warm, relatable, human, and grounded in real audience pain points",
  urgent: "crisp, decisive, benefit-first, and focused on immediate action"
};
function buildSchemaForMode(mode) {
  switch (mode) {
    case "hooks":
      return {
        type: "object",
        properties: {
          summary: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                angle: { type: "string" },
                hook: { type: "string" },
                bestFor: { type: "string" }
              },
              required: ["angle", "hook", "bestFor"]
            }
          }
        },
        required: ["summary", "items"]
      };
    case "facebook_ads":
      return {
        type: "object",
        properties: {
          summary: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                angle: { type: "string" },
                primaryText: { type: "string" },
                headline: { type: "string" },
                description: { type: "string" },
                suggestedCta: { type: "string" }
              },
              required: ["angle", "primaryText", "headline", "description", "suggestedCta"]
            }
          }
        },
        required: ["summary", "items"]
      };
    case "ctas":
      return {
        type: "object",
        properties: {
          summary: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                stage: { type: "string" },
                ctaText: { type: "string" },
                supportingLine: { type: "string" }
              },
              required: ["stage", "ctaText", "supportingLine"]
            }
          }
        },
        required: ["summary", "items"]
      };
    case "reels_story":
      return {
        type: "object",
        properties: {
          summary: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                beatNumber: { type: "integer" },
                duration: { type: "string" },
                section: { type: "string" },
                voiceover: { type: "string" },
                onScreenText: { type: "string" }
              },
              required: ["beatNumber", "duration", "section", "voiceover", "onScreenText"]
            }
          }
        },
        required: ["summary", "items"]
      };
    case "visual_prompts":
      return {
        type: "object",
        properties: {
          summary: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                shotNumber: { type: "integer" },
                duration: { type: "string" },
                framing: { type: "string" },
                cameraMotion: { type: "string" },
                visualPrompt: { type: "string" },
                audioCue: { type: "string" }
              },
              required: ["shotNumber", "duration", "framing", "cameraMotion", "visualPrompt", "audioCue"]
            }
          }
        },
        required: ["summary", "items"]
      };
    case "seo_keywords":
      return {
        type: "object",
        properties: {
          summary: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                keyword: { type: "string" },
                cluster: { type: "string" },
                intent: { type: "string" },
                contentAngle: { type: "string" }
              },
              required: ["keyword", "cluster", "intent", "contentAngle"]
            }
          }
        },
        required: ["summary", "items"]
      };
    case "seo_brief":
      return {
        type: "object",
        properties: {
          summary: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                headingLevel: { type: "string" },
                heading: { type: "string" },
                keyPoints: { type: "string" },
                targetKeyword: { type: "string" }
              },
              required: ["headingLevel", "heading", "keyPoints", "targetKeyword"]
            }
          }
        },
        required: ["summary", "items"]
      };
    case "email_sequence":
      return {
        type: "object",
        properties: {
          summary: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                dayOffset: { type: "integer" },
                stage: { type: "string" },
                subject: { type: "string" },
                previewText: { type: "string" },
                goal: { type: "string" }
              },
              required: ["dayOffset", "stage", "subject", "previewText", "goal"]
            }
          }
        },
        required: ["summary", "items"]
      };
  }
}
function buildModeTaskInstructions(mode, count) {
  switch (mode) {
    case "hooks":
      return `Generate exactly ${count} distinct scroll-stopping marketing hooks covering varied angles (problem, curiosity, contrast, proof, direct benefit). Include bestFor (e.g., Facebook Feed, Reels 0-3s, Landing Hero).`;
    case "facebook_ads":
      return `Generate exactly ${count} complete Facebook/Meta ad copy variants. Keep each headline crisp (under 45 characters ideally), primaryText structured with a clear hook + value + soft close, description concise, and suggestedCta realistic (e.g., Learn More, Shop Now, Send Message).`;
    case "ctas":
      return `Generate exactly ${count} high-converting CTA variants organized across funnel stages (awareness, consideration, decision, urgency/follow-up) with a short supporting line beneath each button copy.`;
    case "reels_story":
      return `Generate a cohesive vertical Reels/Shorts story script broken into exactly ${count} sequential beats (from 0-3s hook through proof/value to closing CTA). Provide natural spoken voiceover and concise onScreenText.`;
    case "visual_prompts":
      return `Generate a shot-by-shot visual production prompt sequence with exactly ${count} sequential shots suitable for vertical short-form video. Specify framing, cameraMotion, rich visualPrompt (subject, environment, lighting, composition), and audioCue.`;
    case "seo_keywords":
      return `Generate exactly ${count} qualitative keyword research ideas grouped by topic cluster and search intent (Informational, Commercial, Transactional, or Navigational). IMPORTANT: Do NOT invent or mention numeric search volumes, keyword difficulty scores, CPCs, or ranking guarantees.`;
    case "seo_brief":
      return `Generate a structured SEO content brief outline with exactly ${count} sequential sections using headingLevel (H1, H2, or H3), clear heading, actionable keyPoints to cover, and natural targetKeyword placement. Do NOT invent fake statistics or search volumes.`;
    case "email_sequence":
      return `Generate an email sequence plan with exactly ${count} ordered steps starting at dayOffset 0. Include stage (e.g., Welcome, Education, Proof, Offer, Follow-up), concise subject (under 55 characters, no spammy ALL CAPS), previewText (under 90 characters), and single clear goal.`;
  }
}
function extractErrorStatus(err) {
  if (!err || typeof err !== "object") return null;
  const maybeStatus = err.status ?? err.statusCode;
  if (typeof maybeStatus === "number" && maybeStatus >= 100 && maybeStatus < 600) {
    return maybeStatus;
  }
  const message = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|invalid api key/i.test(message)) return 400;
  if (/PERMISSION_DENIED|forbidden/i.test(message)) return 403;
  if (/RESOURCE_EXHAUSTED|quota|rate limit|429/i.test(message)) return 429;
  if (/NOT_FOUND|model.*not found/i.test(message)) return 404;
  return null;
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function generateMarketingCopy(input) {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      error: {
        status: 503,
        code: "AI_NOT_CONFIGURED",
        message: "GEMINI_API_KEY is not configured on the server. Add it to your server environment variables."
      }
    };
  }
  const model = getConfiguredModel();
  const languageDirective = input.language === "bn" ? "Write ALL generated copy strictly in natural, fluent, modern Bangladeshi Bangla (\u09AC\u09BE\u0982\u09B2\u09BE script). Keep proper technical/brand acronyms accurate where appropriate." : "Write ALL generated copy strictly in crisp, natural English.";
  const systemInstruction = [
    "You are a senior digital marketing strategist and conversion copywriter inside Master All-in-One Toolkit.",
    languageDirective,
    `Tone requirement: ${TONE_GUIDE[input.tone]}.`,
    "Never invent fake statistics, fake testimonials, fake client names, or unverified claims. Keep every line directly usable by a marketing or web agency team.",
    "Return strictly valid JSON conforming to the requested response schema."
  ].join(" ");
  const promptLines = [
    `Product / Offer / Topic: ${input.product}`,
    `Target Audience: ${input.audience}`,
    `Brand Tone: ${input.tone}`,
    input.context?.trim() ? `Additional Context / Proof Points / Constraints: ${input.context.trim()}` : "Additional Context: None provided \u2014 avoid inventing specific prices, discounts, or numbers.",
    "",
    buildModeTaskInstructions(input.mode, input.count)
  ];
  const schema = buildSchemaForMode(input.mode);
  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model,
        system_instruction: systemInstruction,
        input: promptLines.join("\n"),
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema
        }
      });
      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return {
          ok: false,
          error: {
            status: 502,
            code: "EMPTY_AI_RESPONSE",
            message: "The AI provider returned an empty response. Please try again."
          }
        };
      }
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return {
          ok: false,
          error: {
            status: 502,
            code: "INVALID_AI_JSON",
            message: "The AI provider returned an unexpected format. Please retry."
          }
        };
      }
      const obj = parsed && typeof parsed === "object" ? parsed : null;
      const summary = typeof obj?.summary === "string" ? obj.summary : "";
      const items = Array.isArray(obj?.items) ? obj.items.filter(
        (entry) => Boolean(entry) && typeof entry === "object" && !Array.isArray(entry)
      ) : [];
      if (items.length === 0) {
        return {
          ok: false,
          error: {
            status: 502,
            code: "EMPTY_AI_ITEMS",
            message: "The AI provider did not return structured items. Please adjust your prompt and retry."
          }
        };
      }
      return {
        ok: true,
        data: {
          mode: input.mode,
          model,
          language: input.language,
          summary,
          items,
          generatedAt: (/* @__PURE__ */ new Date()).toISOString()
        }
      };
    } catch (err) {
      const status = extractErrorStatus(err);
      if (status === 400 || status === 403) {
        return {
          ok: false,
          error: {
            status: 503,
            code: "AI_KEY_INVALID",
            message: "The AI provider rejected the server API key. Verify GEMINI_API_KEY in your server environment variables."
          }
        };
      }
      if (status === 429) {
        return {
          ok: false,
          error: {
            status: 429,
            code: "AI_QUOTA_EXCEEDED",
            message: "AI provider rate limit or quota reached. Wait a moment or verify billing tier in Settings \u2192 Secrets."
          }
        };
      }
      if (status === 404) {
        return {
          ok: false,
          error: {
            status: 502,
            code: "AI_MODEL_NOT_FOUND",
            message: `Configured AI model (${model}) is unavailable. Check AI_MODEL setting.`
          }
        };
      }
      if (attempt < maxAttempts) {
        await sleep(600 * attempt);
        continue;
      }
      return {
        ok: false,
        error: {
          status: 502,
          code: "AI_UPSTREAM_ERROR",
          message: "Unable to reach the AI provider right now. Please retry shortly."
        }
      };
    }
  }
  return {
    ok: false,
    error: {
      status: 502,
      code: "AI_UPSTREAM_ERROR",
      message: "AI generation failed after retry."
    }
  };
}

// server/routes/aiRoutes.ts
var aiGenerateSchema = z.object({
  mode: z.enum([
    "hooks",
    "facebook_ads",
    "ctas",
    "reels_story",
    "visual_prompts",
    "seo_keywords",
    "seo_brief",
    "email_sequence"
  ]),
  product: z.string().trim().min(3, "Product/offer must be at least 3 characters.").max(300),
  audience: z.string().trim().min(3, "Target audience must be at least 3 characters.").max(250),
  tone: z.enum(["professional", "energetic", "empathetic", "urgent"]).default("professional"),
  language: z.enum(["en", "bn"]).default("en"),
  count: z.coerce.number().int().min(2).max(8).default(4),
  context: z.string().trim().max(1200).optional().default("")
});
function createAiRouter() {
  const router = Router();
  router.get("/status", (_req, res) => {
    res.json(getAiStatus());
  });
  router.post(
    "/generate",
    requireWorkspaceRole(ALLOWED_AI_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      if (!workspaceUser) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const limit = aiUserRateLimiter.check(workspaceUser.userId);
      if (!limit.allowed) {
        res.setHeader("Retry-After", String(limit.retryAfterSeconds));
        res.status(429).json({
          error: `Rate limit reached. Please retry in ${limit.retryAfterSeconds} seconds.`,
          code: "RATE_LIMITED"
        });
        return;
      }
      const parsed = aiGenerateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid generation request.",
          details: parsed.error.flatten().fieldErrors,
          code: "VALIDATION_ERROR"
        });
        return;
      }
      const result = await generateMarketingCopy(parsed.data);
      if (!result.ok) {
        res.status(result.error.status).json({
          error: result.error.message,
          code: result.error.code
        });
        return;
      }
      res.json({
        ...result.data,
        workspaceId: workspaceUser.workspaceId,
        role: workspaceUser.role
      });
    }
  );
  return router;
}

// server/routes/workspaceRoutes.ts
import { Router as Router2 } from "express";
import { z as z2 } from "zod";
var uuidSchema = z2.string().uuid();
var roleUpdateBodySchema = z2.object({
  role: z2.enum(["super_admin", "admin_trainer", "team_member", "student_viewer"]),
  workspaceId: z2.string().uuid().optional()
});
var PROPOSAL_005 = "supabase/proposals/005_trainer_signoff_and_member_display_proposal.sql";
var PROPOSAL_006 = "supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql";
var registrationPolicyCheckSchema = z2.object({
  requestedAccountType: z2.unknown()
});
var invitationCreateSchema = z2.object({
  email: z2.string().trim().email().max(254),
  intendedRole: z2.enum(["team_member", "student_viewer", "admin_trainer"]),
  note: z2.string().max(400).optional().default(""),
  expiresInDays: z2.number().int().min(1).max(60).optional().default(14)
});
var invitationPatchSchema = z2.object({
  status: z2.enum(["revoked", "expired"])
});
var signoffUpsertSchema = z2.object({
  learnerId: z2.string().uuid(),
  moduleId: z2.string().trim().min(1).max(80),
  status: z2.enum(["pending", "verified", "needs_review"]),
  trainerNote: z2.string().max(1e3).optional().default("")
});
function isMissingRelationOrRpc(error) {
  if (!error) return false;
  return error.code === "42P01" || error.code === "42883" || error.code === "PGRST202" || error.code === "PGRST205" || /does not exist|schema cache|could not find the function/i.test(error.message ?? "");
}
function createAuthRoleRouter() {
  const router = Router2();
  router.get("/session-role", async (req, res) => {
    const verified = await verifyAuthenticatedWorkspaceSession(req);
    if (!verified.ok) {
      res.status(verified.status).json({
        error: verified.error,
        code: verified.code
      });
      return;
    }
    res.json({
      userId: verified.session.userId,
      email: verified.session.email,
      fullName: verified.session.fullName,
      role: verified.session.role,
      roleSource: verified.session.roleSource,
      hasMembership: verified.session.hasMembership,
      workspaceId: verified.session.workspaceId,
      memberships: verified.session.memberships,
      requestedAccountType: verified.session.requestedAccountType
    });
  });
  router.post("/validate-signup-type", (req, res) => {
    const parsed = registrationPolicyCheckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid account type request.",
        code: "INVALID_ACCOUNT_TYPE"
      });
      return;
    }
    const safeType = parsePublicAccountType(parsed.data.requestedAccountType);
    if (!safeType) {
      res.status(400).json({
        error: "Privileged roles cannot be requested during public registration. Choose team_member or student_viewer.",
        code: "PRIVILEGED_ROLE_DISALLOWED"
      });
      return;
    }
    res.json({
      allowed: true,
      requestedAccountType: safeType,
      grantsRoleImmediately: false
    });
  });
  return router;
}
function createWorkspaceRouter() {
  const router = Router2();
  router.get(
    "/members",
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const directoryRes = await client.rpc("get_workspace_member_directory", {
        target_workspace_id: workspaceUser.workspaceId
      });
      if (!directoryRes.error && Array.isArray(directoryRes.data)) {
        res.json({
          workspaceId: workspaceUser.workspaceId,
          currentRole: workspaceUser.role,
          displayNameAvailable: true,
          members: directoryRes.data
        });
        return;
      }
      const { data, error } = await client.from("workspace_members").select("workspace_id, user_id, role, invited_by, joined_at").eq("workspace_id", workspaceUser.workspaceId).order("joined_at", { ascending: true }).limit(100);
      if (error) {
        res.status(502).json({
          error: "Unable to load workspace members.",
          code: "MEMBERS_LOOKUP_FAILED"
        });
        return;
      }
      res.json({
        workspaceId: workspaceUser.workspaceId,
        currentRole: workspaceUser.role,
        displayNameAvailable: false,
        proposalFile: PROPOSAL_005,
        members: (data ?? []).map((row) => ({ ...row, full_name: null }))
      });
    }
  );
  router.patch(
    "/members/:userId/role",
    requireWorkspaceRole(["super_admin"]),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const targetParsed = uuidSchema.safeParse(req.params.userId);
      if (!targetParsed.success) {
        res.status(400).json({ error: "Invalid target user ID.", code: "INVALID_USER_ID" });
        return;
      }
      const bodyParsed = roleUpdateBodySchema.safeParse(req.body);
      if (!bodyParsed.success) {
        res.status(400).json({
          error: "Invalid role update payload.",
          code: "VALIDATION_ERROR",
          details: bodyParsed.error.flatten().fieldErrors
        });
        return;
      }
      const targetUserId = targetParsed.data;
      const nextRole = bodyParsed.data.role;
      const requestedWorkspaceId = bodyParsed.data.workspaceId ?? workspaceUser.workspaceId;
      const actorMembershipInTarget = workspaceUser.memberships.find(
        (m) => m.workspaceId === requestedWorkspaceId
      );
      if (!actorMembershipInTarget || actorMembershipInTarget.role !== "super_admin") {
        res.status(403).json({
          error: "You must hold super_admin in the target workspace to manage member roles.",
          code: "ROLE_FORBIDDEN"
        });
        return;
      }
      const { data: rosterRows, error: rosterError } = await client.from("workspace_members").select("user_id, role").eq("workspace_id", requestedWorkspaceId).limit(200);
      if (rosterError || !rosterRows) {
        res.status(502).json({
          error: "Unable to verify current workspace roster.",
          code: "ROSTER_LOOKUP_FAILED"
        });
        return;
      }
      const targetRow = rosterRows.find((r) => r.user_id === targetUserId);
      if (!targetRow || !isValidWorkspaceRole(targetRow.role)) {
        res.status(404).json({
          error: "Member not found in this workspace.",
          code: "MEMBER_NOT_FOUND"
        });
        return;
      }
      const superAdminCount = rosterRows.filter((r) => r.role === "super_admin").length;
      const guard = canChangeMemberRole({
        actorRole: actorMembershipInTarget.role,
        actorUserId: workspaceUser.userId,
        targetUserId,
        currentTargetRole: targetRow.role,
        nextRole,
        superAdminCount
      });
      if (!guard.allowed) {
        res.status(403).json({
          error: guard.reason ?? "Role change is not allowed.",
          code: guard.code ?? "ROLE_CHANGE_DENIED"
        });
        return;
      }
      const { data: updated, error: updateError } = await client.from("workspace_members").update({ role: nextRole }).eq("workspace_id", requestedWorkspaceId).eq("user_id", targetUserId).select("workspace_id, user_id, role, invited_by, joined_at").maybeSingle();
      if (updateError) {
        res.status(403).json({
          error: updateError.message || "Role update denied by database policy.",
          code: "ROLE_UPDATE_DENIED"
        });
        return;
      }
      if (!updated) {
        res.status(403).json({
          error: "Role update was rejected by workspace RLS policy.",
          code: "ROLE_UPDATE_DENIED"
        });
        return;
      }
      await client.from("audit_events").insert({
        workspace_id: requestedWorkspaceId,
        actor_id: workspaceUser.userId,
        action: "member.role_updated",
        target_type: "workspace_member",
        target_id: targetUserId,
        metadata: {
          previousRole: targetRow.role,
          nextRole
        }
      });
      res.json({ member: updated });
    }
  );
  router.get(
    "/audit-events",
    requireWorkspaceRole(PRIVILEGED_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const rawLimit = Number(req.query.limit ?? 50);
      const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 200) : 50;
      const search = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
      const { data, error } = await client.from("audit_events").select("*").eq("workspace_id", workspaceUser.workspaceId).order("created_at", { ascending: false }).limit(limit);
      if (error) {
        res.status(502).json({ error: "Unable to load audit events.", code: "AUDIT_LOOKUP_FAILED" });
        return;
      }
      const events = (data ?? []).filter((ev) => {
        if (!search) return true;
        return ev.action.toLowerCase().includes(search) || ev.target_type.toLowerCase().includes(search) || (ev.target_id ?? "").toLowerCase().includes(search) || (ev.actor_id ?? "").toLowerCase().includes(search);
      });
      res.json({ events });
    }
  );
  router.get(
    "/invitations",
    requireWorkspaceRole(PRIVILEGED_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const { data, error } = await client.from("workspace_invitations").select("*").eq("workspace_id", workspaceUser.workspaceId).order("created_at", { ascending: false }).limit(100);
      if (isMissingRelationOrRpc(error)) {
        res.status(503).json({
          error: "Workspace invitations table is not provisioned yet. Review SQL Proposal 006 before applying.",
          code: "MIGRATION_REQUIRED",
          proposalFile: PROPOSAL_006
        });
        return;
      }
      if (error) {
        res.status(502).json({ error: "Unable to load invitations.", code: "INVITATIONS_LOOKUP_FAILED" });
        return;
      }
      res.json({ invitations: data ?? [] });
    }
  );
  router.post(
    "/invitations",
    requireWorkspaceRole(PRIVILEGED_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const parsed = invitationCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid invitation payload. super_admin invitations are never permitted.",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors
        });
        return;
      }
      if (parsed.data.intendedRole === "admin_trainer" && workspaceUser.role !== "super_admin") {
        res.status(403).json({
          error: "Only super_admin can invite admin_trainer members.",
          code: "ROLE_FORBIDDEN"
        });
        return;
      }
      const expiresAt = new Date(
        Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1e3
      ).toISOString();
      const { data, error } = await client.from("workspace_invitations").insert({
        workspace_id: workspaceUser.workspaceId,
        email: parsed.data.email.toLowerCase(),
        intended_role: parsed.data.intendedRole,
        status: "pending",
        note: parsed.data.note.trim(),
        invited_by: workspaceUser.userId,
        expires_at: expiresAt
      }).select("*").single();
      if (isMissingRelationOrRpc(error)) {
        res.status(503).json({
          error: "Workspace invitations table is not provisioned yet. Review SQL Proposal 006 before applying.",
          code: "MIGRATION_REQUIRED",
          proposalFile: PROPOSAL_006
        });
        return;
      }
      if (error || !data) {
        const status = error?.code === "42501" ? 403 : error?.code === "22023" ? 400 : 502;
        const code = error?.code === "42501" ? "ROLE_FORBIDDEN" : error?.code === "22023" ? "VALIDATION_ERROR" : "INVITATION_CREATE_FAILED";
        res.status(status).json({ error: error?.message || "Unable to create invitation.", code });
        return;
      }
      await client.from("audit_events").insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: "member.invitation_created",
        target_type: "workspace_invitation",
        target_id: String(data.id),
        metadata: { intendedRole: parsed.data.intendedRole, expiresAt }
      });
      res.status(201).json({ invitation: data });
    }
  );
  router.patch(
    "/invitations/:invitationId",
    requireWorkspaceRole(PRIVILEGED_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const idParsed = uuidSchema.safeParse(req.params.invitationId);
      const bodyParsed = invitationPatchSchema.safeParse(req.body);
      if (!idParsed.success || !bodyParsed.success) {
        res.status(400).json({ error: "Invalid invitation update request.", code: "VALIDATION_ERROR" });
        return;
      }
      const { data, error } = await client.from("workspace_invitations").update({ status: bodyParsed.data.status }).eq("id", idParsed.data).eq("workspace_id", workspaceUser.workspaceId).select("*").maybeSingle();
      if (isMissingRelationOrRpc(error)) {
        res.status(503).json({
          error: "Workspace invitations table is not provisioned yet. Review SQL Proposal 006 before applying.",
          code: "MIGRATION_REQUIRED",
          proposalFile: PROPOSAL_006
        });
        return;
      }
      if (error) {
        res.status(error.code === "42501" ? 403 : 502).json({
          error: error.code === "42501" ? "You are not permitted to modify this invitation." : "Unable to update invitation.",
          code: error.code === "42501" ? "ROLE_FORBIDDEN" : "INVITATION_UPDATE_FAILED"
        });
        return;
      }
      if (!data) {
        res.status(404).json({ error: "Invitation not found or not permitted.", code: "INVITATION_NOT_FOUND" });
        return;
      }
      await client.from("audit_events").insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: `member.invitation_${bodyParsed.data.status}`,
        target_type: "workspace_invitation",
        target_id: idParsed.data
      });
      res.json({ invitation: data });
    }
  );
  router.get(
    "/signoffs",
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const isTrainer = workspaceUser.role === "super_admin" || workspaceUser.role === "admin_trainer";
      let query = client.from("training_syllabus_signoffs").select("*").eq("workspace_id", workspaceUser.workspaceId).order("reviewed_at", { ascending: false }).limit(200);
      if (!isTrainer) {
        query = query.eq("learner_id", workspaceUser.userId);
      }
      const { data, error } = await query;
      if (isMissingRelationOrRpc(error)) {
        res.status(503).json({
          error: "Trainer sign-off table is not provisioned yet. Review SQL Proposal 005 before applying.",
          code: "MIGRATION_REQUIRED",
          proposalFile: PROPOSAL_005
        });
        return;
      }
      if (error) {
        res.status(502).json({ error: "Unable to load trainer sign-offs.", code: "SIGNOFF_LOOKUP_FAILED" });
        return;
      }
      res.json({ signoffs: data ?? [] });
    }
  );
  router.post(
    "/signoffs",
    requireWorkspaceRole(PRIVILEGED_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const parsed = signoffUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid trainer sign-off payload.",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors
        });
        return;
      }
      const { data: existingSignoff, error: lookupError } = await client.from("training_syllabus_signoffs").select("id").eq("workspace_id", workspaceUser.workspaceId).eq("learner_id", parsed.data.learnerId).eq("module_id", parsed.data.moduleId).maybeSingle();
      if (isMissingRelationOrRpc(lookupError)) {
        res.status(503).json({
          error: "Trainer sign-off table is not provisioned yet. Review SQL Proposal 005 before applying.",
          code: "MIGRATION_REQUIRED",
          proposalFile: PROPOSAL_005
        });
        return;
      }
      if (lookupError) {
        res.status(lookupError.code === "42501" ? 403 : 502).json({
          error: lookupError.message || "Unable to inspect existing trainer sign-off.",
          code: lookupError.code === "42501" ? "ROLE_FORBIDDEN" : "SIGNOFF_LOOKUP_FAILED"
        });
        return;
      }
      const trimmedNote = parsed.data.trainerNote.trim();
      const { data, error } = existingSignoff ? await client.from("training_syllabus_signoffs").update({
        status: parsed.data.status,
        trainer_note: trimmedNote
      }).eq("id", existingSignoff.id).eq("workspace_id", workspaceUser.workspaceId).select("*").single() : await client.from("training_syllabus_signoffs").insert({
        workspace_id: workspaceUser.workspaceId,
        learner_id: parsed.data.learnerId,
        module_id: parsed.data.moduleId,
        status: parsed.data.status,
        trainer_note: trimmedNote
      }).select("*").single();
      if (isMissingRelationOrRpc(error)) {
        res.status(503).json({
          error: "Trainer sign-off table is not provisioned yet. Review SQL Proposal 005 before applying.",
          code: "MIGRATION_REQUIRED",
          proposalFile: PROPOSAL_005
        });
        return;
      }
      if (error || !data) {
        res.status(error?.code === "42501" ? 403 : 502).json({
          error: error?.message || "Unable to save trainer sign-off.",
          code: error?.code === "42501" ? "ROLE_FORBIDDEN" : "SIGNOFF_SAVE_FAILED"
        });
        return;
      }
      await client.from("audit_events").insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: "training.signoff_updated",
        target_type: "training_syllabus_signoff",
        target_id: String(data.id),
        metadata: {
          learnerId: parsed.data.learnerId,
          moduleId: parsed.data.moduleId,
          status: parsed.data.status
        }
      });
      res.json({ signoff: data });
    }
  );
  return router;
}

// server/routes/assessmentRoutes.ts
import { Router as Router3 } from "express";
import { z as z3 } from "zod";

// src/utils/quizEngine.ts
var OBJECTIVE_TYPES = /* @__PURE__ */ new Set(["mcq", "multi_select", "true_false"]);
function isObjectiveQuestionType(type) {
  return OBJECTIVE_TYPES.has(type);
}
function calculateQuizMaxScore(questions) {
  return round2(
    questions.reduce((sum, q) => sum + (Number.isFinite(q.marks) && q.marks > 0 ? q.marks : 0), 0)
  );
}
function round2(n) {
  return Math.round(n * 100) / 100;
}
function normalizeAnswerList(value) {
  if (Array.isArray(value)) {
    return Array.from(new Set(value.map((v) => String(v).trim()).filter(Boolean))).sort();
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return [];
}
function stripQuizAnswersForStudent(quiz) {
  return {
    id: quiz.id,
    workspaceId: quiz.workspaceId,
    title: quiz.title,
    description: quiz.description,
    status: quiz.status,
    settings: {
      ...quiz.settings,
      assignedUserIds: []
    },
    questions: quiz.questions.map((q) => ({
      id: q.id,
      type: q.type,
      category: q.category,
      difficulty: q.difficulty,
      prompt: q.prompt,
      options: q.options.map((o) => ({ id: o.id, label: o.label })),
      marks: q.marks,
      negativeMarks: q.negativeMarks
    })),
    createdAt: quiz.createdAt,
    updatedAt: quiz.updatedAt
  };
}
function validateQuizForPublish(quiz) {
  const errors = [];
  if (quiz.title.trim().length < 3) {
    errors.push("Quiz title must be at least 3 characters.");
  }
  if (quiz.questions.length === 0) {
    errors.push("Add at least one question before publishing.");
  }
  if (quiz.settings.startsAt && quiz.settings.endsAt && new Date(quiz.settings.endsAt).getTime() <= new Date(quiz.settings.startsAt).getTime()) {
    errors.push("End date must be after start date.");
  }
  if (quiz.settings.maxAttempts < 1 || quiz.settings.maxAttempts > 20) {
    errors.push("Attempt limit must be between 1 and 20.");
  }
  quiz.questions.forEach((q, idx) => {
    const label = `Question ${idx + 1}`;
    if (q.prompt.trim().length < 3) {
      errors.push(`${label}: prompt is required.`);
    }
    if (!Number.isFinite(q.marks) || q.marks <= 0) {
      errors.push(`${label}: marks must be greater than 0.`);
    }
    if (q.negativeMarks < 0 || q.negativeMarks > q.marks) {
      errors.push(`${label}: negative marks must be between 0 and question marks.`);
    }
    if ((q.type === "mcq" || q.type === "multi_select") && q.options.length < 2) {
      errors.push(`${label}: provide at least 2 options.`);
    }
    if (q.type === "mcq" && q.correctAnswers.length !== 1) {
      errors.push(`${label}: select exactly 1 correct option.`);
    }
    if (q.type === "multi_select" && q.correctAnswers.length < 1) {
      errors.push(`${label}: select at least 1 correct option.`);
    }
    if (q.type === "true_false" && (q.correctAnswers.length !== 1 || !["true", "false"].includes(q.correctAnswers[0].toLowerCase()))) {
      errors.push(`${label}: choose True or False as the correct answer.`);
    }
  });
  return errors;
}
function evaluateAttemptEligibility(input) {
  const nowMs = (input.now ?? /* @__PURE__ */ new Date()).getTime();
  if (!input.isAssigned) {
    return {
      allowed: false,
      isLate: false,
      code: "NOT_ASSIGNED",
      message: "This quiz is not assigned to your account."
    };
  }
  if (input.quiz.status !== "published") {
    return {
      allowed: false,
      isLate: false,
      code: "NOT_PUBLISHED",
      message: "This quiz is not currently open for submissions."
    };
  }
  if (input.quiz.settings.startsAt) {
    const startMs = new Date(input.quiz.settings.startsAt).getTime();
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return {
        allowed: false,
        isLate: false,
        code: "NOT_STARTED",
        message: "This quiz has not opened yet."
      };
    }
  }
  let isLate = false;
  if (input.quiz.settings.endsAt) {
    const endMs = new Date(input.quiz.settings.endsAt).getTime();
    if (Number.isFinite(endMs) && nowMs > endMs) {
      if (!input.quiz.settings.allowLateSubmissions) {
        return {
          allowed: false,
          isLate: true,
          code: "WINDOW_CLOSED",
          message: "The deadline for this quiz has passed and late submissions are disabled."
        };
      }
      isLate = true;
    }
  }
  if (input.existingAttempts >= input.quiz.settings.maxAttempts) {
    return {
      allowed: false,
      isLate,
      code: "ATTEMPT_LIMIT_REACHED",
      message: `Maximum attempt limit (${input.quiz.settings.maxAttempts}) reached.`
    };
  }
  return { allowed: true, isLate };
}
function gradeQuizSubmission(quiz, answers) {
  let objectiveScore = 0;
  let requiresAnyManual = false;
  const maxScore = calculateQuizMaxScore(quiz.questions);
  const questionGrades = quiz.questions.map((q) => {
    const rawResponse = answers[q.id] ?? "";
    const isObjective = isObjectiveQuestionType(q.type);
    if (!isObjective) {
      requiresAnyManual = true;
      return {
        questionId: q.id,
        type: q.type,
        response: rawResponse,
        isObjective: false,
        autoGraded: false,
        isCorrect: null,
        maxMarks: q.marks,
        awardedMarks: 0,
        manualScore: null,
        feedback: "",
        requiresManualReview: true
      };
    }
    const expected = normalizeAnswerList(q.correctAnswers).map((v) => v.toLowerCase());
    const provided = normalizeAnswerList(rawResponse).map((v) => v.toLowerCase());
    const unanswered = provided.length === 0;
    const isCorrect = !unanswered && expected.length === provided.length && expected.every((v, idx) => v === provided[idx]);
    const awardedMarks = unanswered ? 0 : isCorrect ? q.marks : q.negativeMarks > 0 ? -q.negativeMarks : 0;
    objectiveScore += awardedMarks;
    return {
      questionId: q.id,
      type: q.type,
      response: rawResponse,
      isObjective: true,
      autoGraded: true,
      isCorrect: unanswered ? false : isCorrect,
      maxMarks: q.marks,
      awardedMarks: round2(awardedMarks),
      manualScore: null,
      feedback: "",
      requiresManualReview: false
    };
  });
  const clampedObjective = round2(Math.max(0, objectiveScore));
  const totalScore = clampedObjective;
  const percentage = maxScore > 0 ? round2(totalScore / maxScore * 100) : 0;
  const gradingStatus = requiresAnyManual ? "pending_review" : "auto_graded";
  const passed = requiresAnyManual ? null : percentage >= quiz.settings.passPercent;
  return {
    questionGrades,
    objectiveScore: clampedObjective,
    manualScore: 0,
    totalScore,
    maxScore,
    percentage,
    passed,
    gradingStatus
  };
}
function applyManualGrades(input) {
  let objectiveSum = 0;
  let manualSum = 0;
  let anyPending = false;
  const maxScore = calculateQuizMaxScore(input.quiz.questions);
  const updatedGrades = input.submission.questionGrades.map((g) => {
    if (g.isObjective) {
      objectiveSum += g.awardedMarks;
      const overrideFeedback = input.scores[g.questionId]?.feedback;
      return typeof overrideFeedback === "string" ? { ...g, feedback: overrideFeedback } : g;
    }
    const patch = input.scores[g.questionId];
    if (patch && Number.isFinite(patch.score)) {
      const clamped = round2(Math.max(0, Math.min(g.maxMarks, patch.score)));
      manualSum += clamped;
      return {
        ...g,
        manualScore: clamped,
        awardedMarks: clamped,
        feedback: typeof patch.feedback === "string" ? patch.feedback : g.feedback,
        requiresManualReview: false
      };
    }
    if (g.manualScore !== null && Number.isFinite(g.manualScore)) {
      manualSum += g.manualScore;
      return g;
    }
    anyPending = true;
    return g;
  });
  const clampedObjective = round2(Math.max(0, objectiveSum));
  const clampedManual = round2(Math.max(0, manualSum));
  const totalScore = round2(Math.max(0, Math.min(maxScore, clampedObjective + clampedManual)));
  const percentage = maxScore > 0 ? round2(totalScore / maxScore * 100) : 0;
  return {
    ...input.submission,
    questionGrades: updatedGrades,
    objectiveScore: clampedObjective,
    manualScore: clampedManual,
    totalScore,
    maxScore,
    percentage,
    gradingStatus: anyPending ? "pending_review" : "graded",
    passed: anyPending ? null : percentage >= input.quiz.settings.passPercent,
    overallFeedback: typeof input.overallFeedback === "string" ? input.overallFeedback.trim().slice(0, 2e3) : input.submission.overallFeedback,
    gradedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function buildQuizResultsReport(quiz, submissions, locale = "en") {
  const isBn = locale === "bn";
  const avgPercent = submissions.length > 0 ? round2(submissions.reduce((sum, s) => sum + s.percentage, 0) / submissions.length) : 0;
  return {
    title: isBn ? `${quiz.title} \u2014 \u09AB\u09B2\u09BE\u09AB\u09B2 \u09B0\u09BF\u09AA\u09CB\u09B0\u09CD\u099F` : `${quiz.title} \u2014 Results Report`,
    generatedAt: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    locale,
    executiveSummary: isBn ? `\u09AE\u09CB\u099F \u099C\u09AE\u09BE: ${submissions.length} | \u0997\u09A1\u09BC \u09B8\u09CD\u0995\u09CB\u09B0: ${avgPercent}% | \u09AA\u09BE\u09B8\u09C7\u09B0 \u09B9\u09BE\u09B0 \u09B8\u09C0\u09AE\u09BE: ${quiz.settings.passPercent}%` : `Total submissions: ${submissions.length} | Average score: ${avgPercent}% | Pass mark: ${quiz.settings.passPercent}%`,
    sections: [
      {
        heading: isBn ? "\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0\u09A6\u09C7\u09B0 \u09AB\u09B2\u09BE\u09AB\u09B2" : "Student Submissions",
        table: {
          headers: isBn ? ["\u09B6\u09BF\u0995\u09CD\u09B7\u09BE\u09B0\u09CD\u09A5\u09C0", "\u099A\u09C7\u09B7\u09CD\u099F\u09BE", "\u0985\u09AC\u09B8\u09CD\u09A5\u09BE", "\u09A8\u09AE\u09CD\u09AC\u09B0", "\u09B6\u09A4\u0995\u09B0\u09BE", "\u09AC\u09BF\u09B2\u09AE\u09CD\u09AC\u09BF\u09A4", "\u099C\u09AE\u09BE\u09B0 \u09B8\u09AE\u09AF\u09BC"] : ["Student", "Attempt", "Status", "Score", "Percent", "Late", "Submitted"],
          rows: submissions.map((s) => [
            s.studentName || s.studentUserId.slice(0, 8),
            String(s.attemptNumber),
            s.gradingStatus,
            `${s.totalScore} / ${s.maxScore}`,
            `${s.percentage}%`,
            s.isLate ? isBn ? "\u09B9\u09CD\u09AF\u09BE\u0981" : "Yes" : isBn ? "\u09A8\u09BE" : "No",
            s.submittedAt.slice(0, 16).replace("T", " ")
          ])
        }
      }
    ]
  };
}

// src/utils/exportEngine.ts
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType
} from "docx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

// src/utils/wooCsvFormatter.ts
function sanitizeCsvCell(raw) {
  const str = String(raw ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = safe.replaceAll('"', '""');
  return `"${escaped}"`;
}

// src/utils/exportEngine.ts
function rowsToCsvString(headers, rows) {
  const headerLine = headers.map((h) => sanitizeCsvCell(String(h))).join(",");
  const lines = rows.map((row) => row.map((cell) => sanitizeCsvCell(String(cell ?? ""))).join(","));
  return [headerLine, ...lines].join("\r\n");
}
function reportToCsvString(report) {
  let maxTableCols = 2;
  for (const section of report.sections) {
    if (section.table) {
      if (section.table.headers.length > maxTableCols) {
        maxTableCols = section.table.headers.length;
      }
      for (const r of section.table.rows) {
        if (r.length > maxTableCols) {
          maxTableCols = r.length;
        }
      }
    }
  }
  const headers = [
    "Section",
    ...Array.from({ length: maxTableCols }, (_, idx) => {
      if (idx === 0) return "Item / Column 1";
      if (idx === 1) return "Detail / Column 2";
      return `Column ${idx + 1}`;
    })
  ];
  const padRow = (cells) => {
    const out = cells.slice(0, maxTableCols + 1);
    while (out.length < maxTableCols + 1) out.push("");
    return out;
  };
  const rows = [];
  if (report.executiveSummary) {
    rows.push(padRow(["Executive Summary", report.title, report.executiveSummary, report.clientName ?? ""]));
  }
  for (const section of report.sections) {
    if (section.body) {
      rows.push(padRow([section.heading, "Summary", section.body]));
    }
    if (section.bullets?.length) {
      for (const b of section.bullets) {
        rows.push(padRow([section.heading, "Item", b]));
      }
    }
    if (section.table) {
      rows.push(padRow([section.heading, ...section.table.headers]));
      for (const r of section.table.rows) {
        rows.push(padRow([section.heading, ...r]));
      }
    }
  }
  return rowsToCsvString(headers, rows);
}

// server/routes/assessmentRoutes.ts
var PROPOSAL_0062 = "supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql";
var uuidSchema2 = z3.string().uuid();
var questionOptionSchema = z3.object({
  id: z3.string().min(1).max(60),
  label: z3.string().min(1).max(400)
});
var questionInputSchema = z3.object({
  id: z3.string().min(1).max(80).optional(),
  type: z3.enum(["mcq", "multi_select", "true_false", "short_answer", "long_answer", "practical"]),
  category: z3.string().max(80).optional().default("General"),
  difficulty: z3.enum(["easy", "medium", "hard"]).optional().default("medium"),
  prompt: z3.string().min(1).max(4e3),
  options: z3.array(questionOptionSchema).max(12).optional().default([]),
  correctAnswers: z3.array(z3.string().max(400)).max(12).optional().default([]),
  explanation: z3.string().max(2e3).optional().default(""),
  rubric: z3.string().max(2e3).optional().default(""),
  marks: z3.number().positive().max(1e3).default(1),
  negativeMarks: z3.number().min(0).max(1e3).default(0)
});
var quizPayloadSchema = z3.object({
  title: z3.string().min(3).max(160),
  description: z3.string().max(2e3).optional().default(""),
  status: z3.enum(["draft", "published", "closed", "archived"]).optional().default("draft"),
  settings: z3.object({
    instructions: z3.string().max(4e3).optional().default(""),
    timeLimitMinutes: z3.number().int().min(1).max(480).nullable().optional().default(null),
    startsAt: z3.string().datetime({ offset: true }).nullable().optional().default(null),
    endsAt: z3.string().datetime({ offset: true }).nullable().optional().default(null),
    maxAttempts: z3.number().int().min(1).max(20).optional().default(1),
    allowLateSubmissions: z3.boolean().optional().default(false),
    releaseResults: z3.boolean().optional().default(false),
    passPercent: z3.number().min(0).max(100).optional().default(60),
    audienceLabel: z3.string().max(160).optional().default("All assigned learners"),
    assignedUserIds: z3.array(z3.string().uuid()).max(200).optional().default([])
  }),
  questions: z3.array(questionInputSchema).max(100)
}).refine(
  (data) => {
    if (!data.settings.startsAt || !data.settings.endsAt) return true;
    return new Date(data.settings.endsAt).getTime() > new Date(data.settings.startsAt).getTime();
  },
  { message: "End date must be after start date.", path: ["settings", "endsAt"] }
);
var submissionBodySchema = z3.object({
  answers: z3.record(z3.string(), z3.union([z3.string().max(8e3), z3.array(z3.string().max(400)).max(12)]))
});
var manualGradeBodySchema = z3.object({
  scores: z3.record(
    z3.string(),
    z3.object({
      score: z3.number().min(0).max(1e3),
      feedback: z3.string().max(1e3).optional()
    })
  ),
  overallFeedback: z3.string().max(2e3).optional()
});
function isMigrationMissingError(error) {
  if (!error) return false;
  return error.code === "42P01" || error.code === "42883" || error.code === "PGRST202" || error.code === "PGRST205" || /does not exist|schema cache|could not find the function/i.test(error.message ?? "");
}
function mapStudentRpcRowToProjection(row) {
  const resultsReleased = Boolean(row.results_released);
  const base = {
    resultsReleased,
    submissionId: String(row.submission_id),
    attemptNumber: Number(row.attempt_number ?? 1),
    submittedAt: String(row.submitted_at ?? (/* @__PURE__ */ new Date()).toISOString()),
    isLate: Boolean(row.is_late),
    gradingStatus: row.grading_status ?? "pending_review"
  };
  if (!resultsReleased) {
    return base;
  }
  return {
    ...base,
    totalScore: row.total_score !== null && row.total_score !== void 0 ? Number(row.total_score) : 0,
    maxScore: row.max_score !== null && row.max_score !== void 0 ? Number(row.max_score) : 0,
    percentage: row.percentage !== null && row.percentage !== void 0 ? Number(row.percentage) : 0,
    passed: typeof row.passed === "boolean" ? row.passed : null,
    overallFeedback: typeof row.overall_feedback === "string" ? row.overall_feedback : "",
    explanations: Array.isArray(row.explanations) ? row.explanations : []
  };
}
function sendMigrationMissing(res) {
  res.status(503).json({
    error: "Quiz assessment database tables are not provisioned yet. Review SQL Proposal 006 before applying.",
    code: "MIGRATION_REQUIRED",
    proposalFile: PROPOSAL_0062
  });
}
var isTrainerRole = isPrivilegedWorkspaceRole;
function rowToQuizRecord(row, questions, assignedUserIds) {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    title: String(row.title),
    description: String(row.description ?? ""),
    status: row.status ?? "draft",
    settings: {
      instructions: String(row.instructions ?? ""),
      timeLimitMinutes: typeof row.time_limit_minutes === "number" ? row.time_limit_minutes : null,
      startsAt: typeof row.starts_at === "string" ? row.starts_at : null,
      endsAt: typeof row.ends_at === "string" ? row.ends_at : null,
      maxAttempts: Number(row.max_attempts ?? 1),
      allowLateSubmissions: Boolean(row.allow_late_submissions),
      releaseResults: Boolean(row.release_results),
      passPercent: Number(row.pass_percent ?? 60),
      audienceLabel: String(row.audience_label ?? "All assigned learners"),
      assignedUserIds
    },
    questions,
    createdBy: typeof row.created_by === "string" ? row.created_by : void 0,
    createdAt: String(row.created_at ?? (/* @__PURE__ */ new Date()).toISOString()),
    updatedAt: String(row.updated_at ?? (/* @__PURE__ */ new Date()).toISOString())
  };
}
function rowToQuestion(row) {
  return {
    id: String(row.id),
    type: row.question_type ?? "mcq",
    category: String(row.category ?? "General"),
    difficulty: row.difficulty ?? "medium",
    prompt: String(row.prompt ?? ""),
    options: Array.isArray(row.options) ? row.options : [],
    correctAnswers: Array.isArray(row.correct_answers) ? row.correct_answers : [],
    explanation: String(row.explanation ?? ""),
    rubric: String(row.rubric ?? ""),
    marks: Number(row.marks ?? 1),
    negativeMarks: Number(row.negative_marks ?? 0)
  };
}
function rowToSubmission(row) {
  return {
    id: String(row.id),
    quizId: String(row.quiz_id),
    studentUserId: String(row.student_user_id),
    attemptNumber: Number(row.attempt_number ?? 1),
    answers: row.answers && typeof row.answers === "object" ? row.answers : {},
    questionGrades: Array.isArray(row.question_grades) ? row.question_grades : [],
    objectiveScore: Number(row.objective_score ?? 0),
    manualScore: Number(row.manual_score ?? 0),
    totalScore: Number(row.total_score ?? 0),
    maxScore: Number(row.max_score ?? 0),
    percentage: Number(row.percentage ?? 0),
    passed: typeof row.passed === "boolean" ? row.passed : null,
    gradingStatus: row.grading_status ?? "pending_review",
    isLate: Boolean(row.is_late),
    overallFeedback: String(row.overall_feedback ?? ""),
    submittedAt: String(row.submitted_at ?? (/* @__PURE__ */ new Date()).toISOString()),
    gradedAt: typeof row.graded_at === "string" ? row.graded_at : null,
    gradedBy: typeof row.graded_by === "string" ? row.graded_by : null
  };
}
function createAssessmentRouter() {
  const router = Router3();
  router.get(
    "/quizzes",
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const trainer = isTrainerRole(workspaceUser.role);
      const { data: quizRows, error: quizErr } = await client.from("assessment_quizzes").select("*").eq("workspace_id", workspaceUser.workspaceId).order("updated_at", { ascending: false }).limit(100);
      if (isMigrationMissingError(quizErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (quizErr) {
        res.status(502).json({ error: "Unable to load quizzes.", code: "QUIZ_LOOKUP_FAILED" });
        return;
      }
      const rows = quizRows ?? [];
      if (!trainer) {
        const subCounts = /* @__PURE__ */ new Map();
        const attemptLookups = await Promise.all(
          rows.map(async (r) => {
            const qid = String(r.id);
            const { data: mySubs, error: subErr } = await client.rpc("get_my_quiz_submissions", {
              target_quiz_id: qid
            });
            return { qid, count: Array.isArray(mySubs) ? mySubs.length : 0, error: subErr };
          })
        );
        const missingRpc = attemptLookups.find((item) => isMigrationMissingError(item.error));
        if (missingRpc) {
          sendMigrationMissing(res);
          return;
        }
        const failedLookup = attemptLookups.find((item) => item.error);
        if (failedLookup) {
          res.status(502).json({
            error: "Unable to load quiz attempt history.",
            code: "SUBMISSIONS_LOOKUP_FAILED"
          });
          return;
        }
        for (const item of attemptLookups) {
          subCounts.set(item.qid, item.count);
        }
        res.json({
          mode: "student",
          quizzes: rows.map((r) => ({
            ...stripQuizAnswersForStudent(rowToQuizRecord(r, [], [])),
            attemptCount: subCounts.get(String(r.id)) ?? 0
          }))
        });
        return;
      }
      const quizIds = rows.map((r) => String(r.id));
      const [{ data: qRows }, { data: aRows }] = quizIds.length > 0 ? await Promise.all([
        client.from("assessment_questions").select("*").in("quiz_id", quizIds).order("sort_order", { ascending: true }),
        client.from("assessment_assignments").select("*").in("quiz_id", quizIds)
      ]) : [{ data: [] }, { data: [] }];
      const questionsByQuiz = /* @__PURE__ */ new Map();
      for (const qr of qRows ?? []) {
        const qid = String(qr.quiz_id);
        const list = questionsByQuiz.get(qid) ?? [];
        list.push(rowToQuestion(qr));
        questionsByQuiz.set(qid, list);
      }
      const assigneesByQuiz = /* @__PURE__ */ new Map();
      for (const ar of aRows ?? []) {
        if (typeof ar.student_user_id === "string") {
          const qid = String(ar.quiz_id);
          const list = assigneesByQuiz.get(qid) ?? [];
          list.push(ar.student_user_id);
          assigneesByQuiz.set(qid, list);
        }
      }
      res.json({
        mode: "trainer",
        quizzes: rows.map((r) => {
          const id = String(r.id);
          return rowToQuizRecord(r, questionsByQuiz.get(id) ?? [], assigneesByQuiz.get(id) ?? []);
        })
      });
    }
  );
  router.post(
    "/quizzes",
    requireWorkspaceRole(PRIVILEGED_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const parsed = quizPayloadSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid quiz payload.",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors
        });
        return;
      }
      const data = parsed.data;
      if (data.status === "published") {
        const errs = validateQuizForPublish({
          title: data.title,
          settings: data.settings,
          questions: data.questions.map((q, idx) => ({
            ...q,
            id: q.id ?? `q-${idx}`
          }))
        });
        if (errs.length > 0) {
          res.status(400).json({ error: errs[0], errors: errs, code: "PUBLISH_VALIDATION_FAILED" });
          return;
        }
      }
      const { data: created, error: createErr } = await client.from("assessment_quizzes").insert({
        workspace_id: workspaceUser.workspaceId,
        title: data.title.trim(),
        description: data.description.trim(),
        instructions: data.settings.instructions.trim(),
        status: data.status,
        time_limit_minutes: data.settings.timeLimitMinutes,
        starts_at: data.settings.startsAt,
        ends_at: data.settings.endsAt,
        max_attempts: data.settings.maxAttempts,
        allow_late_submissions: data.settings.allowLateSubmissions,
        release_results: data.settings.releaseResults,
        pass_percent: data.settings.passPercent,
        audience_label: data.settings.audienceLabel.trim() || "All assigned learners",
        created_by: workspaceUser.userId
      }).select("*").single();
      if (isMigrationMissingError(createErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (createErr || !created) {
        res.status(502).json({ error: createErr?.message || "Unable to create quiz.", code: "QUIZ_CREATE_FAILED" });
        return;
      }
      const quizId = String(created.id);
      if (data.questions.length > 0) {
        const qInserts = data.questions.map((q, idx) => ({
          quiz_id: quizId,
          workspace_id: workspaceUser.workspaceId,
          sort_order: idx,
          question_type: q.type,
          category: q.category,
          difficulty: q.difficulty,
          prompt: q.prompt,
          options: q.options,
          correct_answers: q.correctAnswers,
          explanation: q.explanation,
          rubric: q.rubric,
          marks: q.marks,
          negative_marks: Math.min(q.negativeMarks, q.marks)
        }));
        const { error: qErr } = await client.from("assessment_questions").insert(qInserts);
        if (qErr) {
          res.status(502).json({ error: qErr.message || "Unable to save quiz questions.", code: "QUESTIONS_SAVE_FAILED" });
          return;
        }
      }
      const uniqueAssignedIds = Array.from(new Set(data.settings.assignedUserIds));
      const assignmentRows = uniqueAssignedIds.length > 0 ? uniqueAssignedIds.map((uid) => ({
        quiz_id: quizId,
        workspace_id: workspaceUser.workspaceId,
        student_user_id: uid,
        assigned_by: workspaceUser.userId
      })) : [
        {
          quiz_id: quizId,
          workspace_id: workspaceUser.workspaceId,
          student_user_id: null,
          assigned_by: workspaceUser.userId
        }
      ];
      const { error: assignErr } = await client.from("assessment_assignments").insert(assignmentRows);
      if (isMigrationMissingError(assignErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (assignErr) {
        const status = assignErr.code === "42501" ? 403 : assignErr.code === "23505" ? 409 : 502;
        res.status(status).json({
          error: assignErr.message || "Unable to save quiz assignments.",
          code: "ASSIGNMENTS_SAVE_FAILED"
        });
        return;
      }
      await client.from("audit_events").insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: "assessment.quiz_created",
        target_type: "assessment_quiz",
        target_id: quizId,
        metadata: { status: data.status, questionCount: data.questions.length }
      });
      res.status(201).json({
        quiz: rowToQuizRecord(
          created,
          data.questions.map((q, idx) => ({ ...q, id: q.id ?? `q-${idx}` })),
          data.settings.assignedUserIds
        )
      });
    }
  );
  router.get(
    "/quizzes/:quizId/take",
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const parsedId = uuidSchema2.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: "Invalid quiz ID.", code: "INVALID_QUIZ_ID" });
        return;
      }
      const { data: quizRow, error: quizErr } = await client.from("assessment_quizzes").select("*").eq("id", parsedId.data).eq("workspace_id", workspaceUser.workspaceId).maybeSingle();
      if (isMigrationMissingError(quizErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (!quizRow) {
        res.status(404).json({ error: "Quiz not found or not assigned.", code: "QUIZ_NOT_FOUND" });
        return;
      }
      const { data: existingSubs, error: subRpcErr } = await client.rpc(
        "get_my_quiz_submissions",
        { target_quiz_id: parsedId.data }
      );
      if (isMigrationMissingError(subRpcErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (subRpcErr) {
        res.status(502).json({
          error: "Unable to check existing quiz attempts.",
          code: "SUBMISSIONS_LOOKUP_FAILED"
        });
        return;
      }
      const attemptCount = Array.isArray(existingSubs) ? existingSubs.length : 0;
      const quizRecord = rowToQuizRecord(quizRow, [], []);
      const eligibility = evaluateAttemptEligibility({
        quiz: quizRecord,
        existingAttempts: attemptCount,
        isAssigned: true
      });
      const { data: safeQuestions, error: rpcErr } = await client.rpc(
        "get_student_quiz_questions",
        { target_quiz_id: parsedId.data }
      );
      if (isMigrationMissingError(rpcErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (rpcErr) {
        res.status(502).json({
          error: "Unable to load quiz questions.",
          code: "QUESTIONS_LOOKUP_FAILED"
        });
        return;
      }
      res.json({
        quiz: {
          ...stripQuizAnswersForStudent(quizRecord),
          questions: (safeQuestions ?? []).map((q) => ({
            id: String(q.id),
            type: q.question_type,
            category: String(q.category ?? "General"),
            difficulty: String(q.difficulty ?? "medium"),
            prompt: String(q.prompt ?? ""),
            options: Array.isArray(q.options) ? q.options : [],
            marks: Number(q.marks ?? 1),
            negativeMarks: Number(q.negative_marks ?? 0)
          }))
        },
        eligibility,
        attemptCount
      });
    }
  );
  router.get(
    "/quizzes/:quizId/submissions",
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const parsedId = uuidSchema2.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: "Invalid quiz ID.", code: "INVALID_QUIZ_ID" });
        return;
      }
      const trainer = isTrainerRole(workspaceUser.role);
      if (!trainer) {
        const { data: data2, error: error2 } = await client.rpc("get_my_quiz_submissions", {
          target_quiz_id: parsedId.data
        });
        if (isMigrationMissingError(error2)) {
          sendMigrationMissing(res);
          return;
        }
        if (error2) {
          res.status(error2.code === "42501" ? 403 : 502).json({
            error: error2.code === "42501" ? "Access denied." : "Unable to load submissions.",
            code: error2.code === "42501" ? "FORBIDDEN" : "SUBMISSIONS_LOOKUP_FAILED"
          });
          return;
        }
        res.json({
          submissions: (data2 ?? []).map(
            mapStudentRpcRowToProjection
          )
        });
        return;
      }
      const { data, error } = await client.rpc("get_trainer_quiz_submissions", {
        target_quiz_id: parsedId.data
      });
      if (isMigrationMissingError(error)) {
        sendMigrationMissing(res);
        return;
      }
      if (error) {
        res.status(error.code === "42501" ? 403 : 502).json({
          error: error.code === "42501" ? "Trainer access required." : "Unable to load submissions.",
          code: error.code === "42501" ? "FORBIDDEN" : "SUBMISSIONS_LOOKUP_FAILED"
        });
        return;
      }
      const submissions = (data ?? []).map(rowToSubmission);
      if (req.query.format === "csv") {
        const { data: qRow } = await client.from("assessment_quizzes").select("title, pass_percent").eq("id", parsedId.data).maybeSingle();
        const report = buildQuizResultsReport(
          {
            title: String(qRow?.title ?? "Quiz Results"),
            settings: {
              instructions: "",
              timeLimitMinutes: null,
              startsAt: null,
              endsAt: null,
              maxAttempts: 1,
              allowLateSubmissions: false,
              releaseResults: true,
              passPercent: Number(qRow?.pass_percent ?? 60),
              audienceLabel: "",
              assignedUserIds: []
            }
          },
          submissions,
          req.query.locale === "bn" ? "bn" : "en"
        );
        const csv = reportToCsvString(report);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", 'attachment; filename="quiz-results.csv"');
        res.send(`\uFEFF${csv}`);
        return;
      }
      res.json({ submissions });
    }
  );
  router.post(
    "/quizzes/:quizId/submissions",
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const parsedId = uuidSchema2.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: "Invalid quiz ID.", code: "INVALID_QUIZ_ID" });
        return;
      }
      const bodyParsed = submissionBodySchema.safeParse(req.body);
      if (!bodyParsed.success) {
        res.status(400).json({ error: "Invalid answers payload.", code: "VALIDATION_ERROR" });
        return;
      }
      const { data, error: rpcErr } = await client.rpc("submit_student_quiz_attempt", {
        target_quiz_id: parsedId.data,
        submitted_answers: bodyParsed.data.answers
      });
      if (isMigrationMissingError(rpcErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (rpcErr) {
        const status = rpcErr.code === "42501" ? 403 : rpcErr.code === "P0002" ? 404 : rpcErr.code === "22023" ? 400 : 502;
        const code = rpcErr.code === "42501" ? "SUBMISSION_BLOCKED" : rpcErr.code === "P0002" ? "QUIZ_NOT_FOUND" : rpcErr.code === "22023" ? "VALIDATION_ERROR" : "SUBMISSION_FAILED";
        res.status(status).json({
          error: rpcErr.message || "Unable to submit quiz.",
          code
        });
        return;
      }
      const row = Array.isArray(data) ? data[0] : data;
      if (!row || !row.submission_id) {
        res.status(502).json({
          error: "Unable to record quiz submission.",
          code: "SUBMISSION_FAILED"
        });
        return;
      }
      const result = mapStudentRpcRowToProjection(row);
      try {
        await client.from("audit_events").insert({
          workspace_id: workspaceUser.workspaceId,
          actor_id: workspaceUser.userId,
          action: "assessment.submission_created",
          target_type: "assessment_submission",
          target_id: result.submissionId,
          metadata: {
            quizId: parsedId.data,
            attemptNumber: result.attemptNumber,
            isLate: result.isLate
          }
        });
      } catch {
      }
      res.status(201).json({ result });
    }
  );
  router.patch(
    "/submissions/:submissionId/grade",
    requireWorkspaceRole(PRIVILEGED_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const parsedId = uuidSchema2.safeParse(req.params.submissionId);
      if (!parsedId.success) {
        res.status(400).json({ error: "Invalid submission ID.", code: "INVALID_SUBMISSION_ID" });
        return;
      }
      const bodyParsed = manualGradeBodySchema.safeParse(req.body);
      if (!bodyParsed.success) {
        res.status(400).json({ error: "Invalid grading payload.", code: "VALIDATION_ERROR" });
        return;
      }
      const { data: subRows, error: subErr } = await client.rpc(
        "get_trainer_quiz_submission_by_id",
        { target_submission_id: parsedId.data }
      );
      if (isMigrationMissingError(subErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (subErr) {
        res.status(subErr.code === "42501" ? 403 : 502).json({
          error: subErr.code === "42501" ? "Trainer access required." : "Unable to load submission.",
          code: subErr.code === "42501" ? "FORBIDDEN" : "SUBMISSION_LOOKUP_FAILED"
        });
        return;
      }
      const subRow = Array.isArray(subRows) ? subRows[0] : subRows;
      if (!subRow) {
        res.status(404).json({ error: "Submission not found.", code: "SUBMISSION_NOT_FOUND" });
        return;
      }
      const currentSub = rowToSubmission(subRow);
      const [{ data: quizRow }, { data: qRows }] = await Promise.all([
        client.from("assessment_quizzes").select("*").eq("id", currentSub.quizId).maybeSingle(),
        client.from("assessment_questions").select("*").eq("quiz_id", currentSub.quizId).order("sort_order", { ascending: true })
      ]);
      if (!quizRow) {
        res.status(404).json({ error: "Parent quiz not found.", code: "QUIZ_NOT_FOUND" });
        return;
      }
      const quizRecord = rowToQuizRecord(
        quizRow,
        (qRows ?? []).map(rowToQuestion),
        []
      );
      const baseSub = currentSub.questionGrades.length > 0 ? currentSub : { ...currentSub, ...gradeQuizSubmission(quizRecord, currentSub.answers) };
      const updatedSub = applyManualGrades({
        quiz: quizRecord,
        submission: baseSub,
        scores: bodyParsed.data.scores,
        overallFeedback: bodyParsed.data.overallFeedback
      });
      const { data: savedRows, error: saveErr } = await client.rpc(
        "save_trainer_submission_grade",
        {
          target_submission_id: parsedId.data,
          next_question_grades: updatedSub.questionGrades,
          next_objective_score: updatedSub.objectiveScore,
          next_manual_score: updatedSub.manualScore,
          next_total_score: updatedSub.totalScore,
          next_max_score: updatedSub.maxScore,
          next_percentage: updatedSub.percentage,
          next_passed: updatedSub.passed,
          next_grading_status: updatedSub.gradingStatus,
          next_overall_feedback: updatedSub.overallFeedback
        }
      );
      if (isMigrationMissingError(saveErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (saveErr) {
        const status = saveErr.code === "42501" ? 403 : saveErr.code === "P0002" ? 404 : saveErr.code === "22023" ? 400 : 502;
        res.status(status).json({
          error: saveErr.message || "Unable to save grades.",
          code: "GRADE_SAVE_FAILED"
        });
        return;
      }
      const saved = Array.isArray(savedRows) ? savedRows[0] : savedRows;
      if (!saved) {
        res.status(502).json({ error: "Unable to save grades.", code: "GRADE_SAVE_FAILED" });
        return;
      }
      try {
        await client.from("audit_events").insert({
          workspace_id: workspaceUser.workspaceId,
          actor_id: workspaceUser.userId,
          action: "assessment.submission_graded",
          target_type: "assessment_submission",
          target_id: parsedId.data,
          metadata: {
            quizId: currentSub.quizId,
            totalScore: updatedSub.totalScore,
            percentage: updatedSub.percentage,
            gradingStatus: updatedSub.gradingStatus
          }
        });
      } catch {
      }
      res.json({ submission: rowToSubmission(saved) });
    }
  );
  router.patch(
    "/quizzes/:quizId",
    requireWorkspaceRole(PRIVILEGED_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const parsedId = uuidSchema2.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: "Invalid quiz ID.", code: "INVALID_QUIZ_ID" });
        return;
      }
      const parsed = quizPayloadSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid quiz payload.",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors
        });
        return;
      }
      const data = parsed.data;
      if (data.status === "published") {
        const errs = validateQuizForPublish({
          title: data.title,
          settings: data.settings,
          questions: data.questions.map((q, idx) => ({
            ...q,
            id: q.id ?? `q-${idx}`
          }))
        });
        if (errs.length > 0) {
          res.status(400).json({ error: errs[0], errors: errs, code: "PUBLISH_VALIDATION_FAILED" });
          return;
        }
      }
      const { data: updated, error: updateErr } = await client.from("assessment_quizzes").update({
        title: data.title.trim(),
        description: data.description.trim(),
        instructions: data.settings.instructions.trim(),
        status: data.status,
        time_limit_minutes: data.settings.timeLimitMinutes,
        starts_at: data.settings.startsAt,
        ends_at: data.settings.endsAt,
        max_attempts: data.settings.maxAttempts,
        allow_late_submissions: data.settings.allowLateSubmissions,
        release_results: data.settings.releaseResults,
        pass_percent: data.settings.passPercent,
        audience_label: data.settings.audienceLabel.trim() || "All assigned learners"
      }).eq("id", parsedId.data).eq("workspace_id", workspaceUser.workspaceId).select("*").maybeSingle();
      if (isMigrationMissingError(updateErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (updateErr) {
        res.status(502).json({ error: updateErr.message || "Unable to update quiz.", code: "QUIZ_UPDATE_FAILED" });
        return;
      }
      if (!updated) {
        res.status(404).json({ error: "Quiz not found or not permitted.", code: "QUIZ_NOT_FOUND" });
        return;
      }
      const { error: delQErr } = await client.from("assessment_questions").delete().eq("quiz_id", parsedId.data).eq("workspace_id", workspaceUser.workspaceId);
      if (delQErr) {
        res.status(502).json({ error: "Unable to update quiz questions.", code: "QUESTIONS_UPDATE_FAILED" });
        return;
      }
      let savedQuestions = [];
      if (data.questions.length > 0) {
        const qInserts = data.questions.map((q, idx) => ({
          quiz_id: parsedId.data,
          workspace_id: workspaceUser.workspaceId,
          sort_order: idx,
          question_type: q.type,
          category: q.category,
          difficulty: q.difficulty,
          prompt: q.prompt,
          options: q.options,
          correct_answers: q.correctAnswers,
          explanation: q.explanation,
          rubric: q.rubric,
          marks: q.marks,
          negative_marks: Math.min(q.negativeMarks, q.marks)
        }));
        const { data: insertedQs, error: insQErr } = await client.from("assessment_questions").insert(qInserts).select("*");
        if (insQErr) {
          res.status(502).json({ error: insQErr.message || "Unable to save updated questions.", code: "QUESTIONS_SAVE_FAILED" });
          return;
        }
        savedQuestions = (insertedQs ?? []).map(rowToQuestion);
      }
      const { error: delAssignErr } = await client.from("assessment_assignments").delete().eq("quiz_id", parsedId.data).eq("workspace_id", workspaceUser.workspaceId);
      if (isMigrationMissingError(delAssignErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (delAssignErr) {
        res.status(delAssignErr.code === "42501" ? 403 : 502).json({
          error: delAssignErr.message || "Unable to update quiz assignments.",
          code: "ASSIGNMENTS_UPDATE_FAILED"
        });
        return;
      }
      const uniqueAssignedIds = Array.from(new Set(data.settings.assignedUserIds));
      const assignmentRows = uniqueAssignedIds.length > 0 ? uniqueAssignedIds.map((uid) => ({
        quiz_id: parsedId.data,
        workspace_id: workspaceUser.workspaceId,
        student_user_id: uid,
        assigned_by: workspaceUser.userId
      })) : [
        {
          quiz_id: parsedId.data,
          workspace_id: workspaceUser.workspaceId,
          student_user_id: null,
          assigned_by: workspaceUser.userId
        }
      ];
      const { error: insAssignErr } = await client.from("assessment_assignments").insert(assignmentRows);
      if (isMigrationMissingError(insAssignErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (insAssignErr) {
        const status = insAssignErr.code === "42501" ? 403 : insAssignErr.code === "23505" ? 409 : 502;
        res.status(status).json({
          error: insAssignErr.message || "Unable to save updated quiz assignments.",
          code: "ASSIGNMENTS_SAVE_FAILED"
        });
        return;
      }
      await client.from("audit_events").insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: "assessment.quiz_updated",
        target_type: "assessment_quiz",
        target_id: parsedId.data,
        metadata: { status: data.status, questionCount: savedQuestions.length }
      });
      res.json({
        quiz: rowToQuizRecord(
          updated,
          savedQuestions,
          data.settings.assignedUserIds
        )
      });
    }
  );
  router.post(
    "/quizzes/:quizId/duplicate",
    requireWorkspaceRole(PRIVILEGED_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const parsedId = uuidSchema2.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: "Invalid quiz ID.", code: "INVALID_QUIZ_ID" });
        return;
      }
      const { data: sourceQuiz, error: sourceErr } = await client.from("assessment_quizzes").select("*").eq("id", parsedId.data).eq("workspace_id", workspaceUser.workspaceId).maybeSingle();
      if (isMigrationMissingError(sourceErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (!sourceQuiz) {
        res.status(404).json({ error: "Quiz not found.", code: "QUIZ_NOT_FOUND" });
        return;
      }
      const src = sourceQuiz;
      const copyTitle = `${String(src.title)} (Copy)`.slice(0, 160);
      const { data: created, error: createErr } = await client.from("assessment_quizzes").insert({
        workspace_id: workspaceUser.workspaceId,
        title: copyTitle,
        description: String(src.description ?? ""),
        instructions: String(src.instructions ?? ""),
        status: "draft",
        time_limit_minutes: typeof src.time_limit_minutes === "number" ? src.time_limit_minutes : null,
        starts_at: null,
        ends_at: null,
        max_attempts: Number(src.max_attempts ?? 1),
        allow_late_submissions: Boolean(src.allow_late_submissions),
        release_results: false,
        pass_percent: Number(src.pass_percent ?? 60),
        audience_label: String(src.audience_label ?? "All assigned learners"),
        created_by: workspaceUser.userId
      }).select("*").single();
      if (createErr || !created) {
        res.status(502).json({ error: createErr?.message || "Unable to duplicate quiz.", code: "QUIZ_DUPLICATE_FAILED" });
        return;
      }
      const newQuizId = String(created.id);
      const { data: sourceQs } = await client.from("assessment_questions").select("*").eq("quiz_id", parsedId.data).eq("workspace_id", workspaceUser.workspaceId).order("sort_order", { ascending: true });
      let copiedQuestions = [];
      if (sourceQs && sourceQs.length > 0) {
        const qInserts = sourceQs.map((q, idx) => ({
          quiz_id: newQuizId,
          workspace_id: workspaceUser.workspaceId,
          sort_order: idx,
          question_type: q.question_type,
          category: q.category,
          difficulty: q.difficulty,
          prompt: q.prompt,
          options: q.options,
          correct_answers: q.correct_answers,
          explanation: q.explanation,
          rubric: q.rubric,
          marks: q.marks,
          negative_marks: q.negative_marks
        }));
        const { data: insertedQs } = await client.from("assessment_questions").insert(qInserts).select("*");
        copiedQuestions = (insertedQs ?? []).map(rowToQuestion);
      }
      const { error: assignErr } = await client.from("assessment_assignments").insert({
        quiz_id: newQuizId,
        workspace_id: workspaceUser.workspaceId,
        student_user_id: null,
        assigned_by: workspaceUser.userId
      });
      if (isMigrationMissingError(assignErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (assignErr) {
        const status = assignErr.code === "42501" ? 403 : assignErr.code === "23505" ? 409 : 502;
        res.status(status).json({
          error: assignErr.message || "Unable to assign duplicated quiz.",
          code: "ASSIGNMENTS_SAVE_FAILED"
        });
        return;
      }
      await client.from("audit_events").insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: "assessment.quiz_duplicated",
        target_type: "assessment_quiz",
        target_id: newQuizId,
        metadata: { sourceQuizId: parsedId.data, questionCount: copiedQuestions.length }
      });
      res.status(201).json({
        quiz: rowToQuizRecord(created, copiedQuestions, [])
      });
    }
  );
  router.delete(
    "/quizzes/:quizId",
    requireWorkspaceRole(PRIVILEGED_ROLES),
    async (req, res) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: "Authentication required.", code: "AUTH_REQUIRED" });
        return;
      }
      const parsedId = uuidSchema2.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: "Invalid quiz ID.", code: "INVALID_QUIZ_ID" });
        return;
      }
      const { data, error } = await client.from("assessment_quizzes").delete().eq("id", parsedId.data).eq("workspace_id", workspaceUser.workspaceId).select("id");
      if (isMigrationMissingError(error)) {
        sendMigrationMissing(res);
        return;
      }
      if (!data || data.length === 0) {
        res.status(404).json({ error: "Quiz not found or not permitted.", code: "QUIZ_NOT_FOUND" });
        return;
      }
      await client.from("audit_events").insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: "assessment.quiz_deleted",
        target_type: "assessment_quiz",
        target_id: parsedId.data
      });
      res.json({ deleted: true, id: parsedId.data });
    }
  );
  return router;
}

// server/routes/trainingRoutes.ts
import { Router as Router4 } from "express";
import { z as z4 } from "zod";
import { createClient as createClient2 } from "@supabase/supabase-js";
var ALL_ROLES = ALL_WORKSPACE_ROLES;
var TRAINER_ROLES = PRIVILEGED_ROLES;
var PROPOSAL_007 = "supabase/proposals/007_training_operations_proposal.sql";
var uuidSchema3 = z4.string().uuid();
var dateSchema = z4.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable();
var safeHttpUrlSchema = z4.string().trim().max(1e3).refine(
  (val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  },
  { message: "URL must use http:// or https:// protocol." }
);
function isMigrationMissing(err) {
  if (!err) return false;
  return err.code === "42P01" || err.code === "42883" || err.code === "PGRST205" || err.code === "PGRST202" || /does not exist|could not find the table|could not find the function/i.test(err.message ?? "");
}
function sendMigrationMissing2(res) {
  res.status(503).json({
    error: "Training operations tables are not provisioned yet. Review SQL Proposal 007 before applying.",
    code: "MIGRATION_REQUIRED",
    proposalFile: PROPOSAL_007
  });
}
function handleDbError(res, err, fallback) {
  if (isMigrationMissing(err)) {
    sendMigrationMissing2(res);
    return;
  }
  const status = err.code === "42501" ? 403 : err.code === "23505" ? 409 : err.code === "22023" || err.code === "23503" || err.code === "23514" ? 400 : 502;
  res.status(status).json({
    error: err.message || fallback,
    code: err.code === "42501" ? "FORBIDDEN" : err.code === "23505" ? "DUPLICATE_RECORD" : err.code === "22023" || err.code === "23503" || err.code === "23514" ? "VALIDATION_ERROR" : "DATABASE_ERROR"
  });
}
var batchSchema = z4.object({
  code: z4.string().trim().min(2).max(40),
  name: z4.string().trim().min(2).max(140),
  courseTitle: z4.string().trim().min(2).max(160),
  status: z4.enum(["upcoming", "active", "completed", "archived"]).optional().default("upcoming"),
  capacity: z4.number().int().min(1).max(500).optional().default(30),
  startDate: dateSchema,
  endDate: dateSchema,
  notes: z4.string().max(2e3).optional().default("")
});
var studentSchema = z4.object({
  batchId: z4.string().uuid().optional().nullable(),
  userId: z4.string().uuid().optional().nullable(),
  fullName: z4.string().trim().min(2).max(140),
  rollNumber: z4.string().trim().max(40).optional().default(""),
  registrationNumber: z4.string().trim().max(60).optional().default(""),
  phone: z4.string().trim().max(40).optional().default(""),
  status: z4.enum(["active", "completed", "dropped"]).optional().default("active")
});
var attendanceBulkSchema = z4.object({
  batchId: z4.string().uuid(),
  attendanceDate: z4.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sessionLabel: z4.string().trim().min(1).max(40).optional().default("default"),
  allowOverwrite: z4.boolean().optional().default(false),
  entries: z4.array(
    z4.object({
      studentId: z4.string().uuid(),
      status: z4.enum(["present", "absent", "late", "excused"]),
      note: z4.string().max(400).optional().default("")
    })
  ).min(1).max(200)
});
var homeworkSchema = z4.object({
  batchId: z4.string().uuid().optional().nullable(),
  assignedStudentIds: z4.array(z4.string().uuid()).max(200).optional().default([]),
  title: z4.string().trim().min(2).max(160),
  description: z4.string().max(3e3).optional().default(""),
  instructions: z4.string().max(4e3).optional().default(""),
  maxMarks: z4.number().positive().max(1e3).optional().default(10),
  dueAt: z4.string().optional().nullable(),
  status: z4.enum(["draft", "open", "closed"]).optional().default("open")
});
var hwSubmitSchema = z4.object({
  content: z4.string().max(8e3).optional().default(""),
  attachmentUrl: safeHttpUrlSchema.optional().default("")
});
var hwGradeSchema = z4.object({
  status: z4.enum(["reviewed", "needs_revision"]),
  marks: z4.number().min(0).max(1e3).nullable(),
  feedback: z4.string().max(2e3).optional().default("")
});
var certificateSchema = z4.object({
  batchId: z4.string().uuid().optional().nullable(),
  studentId: z4.string().uuid().optional().nullable(),
  certificateCode: z4.string().trim().min(6).max(64),
  institutionName: z4.string().trim().min(2).max(160),
  studentName: z4.string().trim().min(2).max(140),
  courseTitle: z4.string().trim().min(2).max(160),
  completionDate: z4.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  issuerName: z4.string().trim().min(2).max(140),
  issuerTitle: z4.string().max(120).optional().default(""),
  templateKey: z4.enum(["classic", "modern", "minimal"]).optional().default("classic")
});
var certStatusSchema = z4.object({
  status: z4.enum(["issued", "revoked"])
});
var examSchema = z4.object({
  batchId: z4.string().uuid().optional().nullable(),
  name: z4.string().trim().min(2).max(160),
  courseTitle: z4.string().max(160).optional().default(""),
  examDate: dateSchema,
  examCenter: z4.string().max(200).optional().default(""),
  instructions: z4.string().max(3e3).optional().default(""),
  passPercent: z4.number().min(0).max(100).optional().default(40),
  rankEnabled: z4.boolean().optional().default(false),
  resultsReleased: z4.boolean().optional().default(false),
  subjects: z4.array(
    z4.object({
      subjectName: z4.string().trim().min(1).max(120),
      subjectCode: z4.string().max(30).optional().default(""),
      maxMarks: z4.number().positive().max(1e3),
      passMarks: z4.number().min(0).max(1e3).optional().default(0)
    })
  ).max(30).optional().default([])
});
var examReleaseSchema = z4.object({
  resultsReleased: z4.boolean()
});
var admitCardSchema = z4.object({
  examId: z4.string().uuid(),
  studentId: z4.string().uuid(),
  admitCode: z4.string().trim().min(6).max(64),
  rollNumber: z4.string().max(40).optional().default(""),
  registrationNumber: z4.string().max(60).optional().default("")
});
var marksBulkSchema = z4.object({
  examId: z4.string().uuid(),
  entries: z4.array(
    z4.object({
      subjectId: z4.string().uuid(),
      studentId: z4.string().uuid(),
      obtainedMarks: z4.number().min(0).max(1e3).nullable(),
      isAbsent: z4.boolean().optional().default(false),
      isIncomplete: z4.boolean().optional().default(false)
    }).refine((e) => !(e.isAbsent && e.isIncomplete), {
      message: "A mark entry cannot be both absent and incomplete."
    })
  ).min(1).max(500)
});
var attachmentSchema = z4.object({
  studentUserId: z4.string().uuid().optional().nullable(),
  organizationName: z4.string().trim().min(2).max(160),
  supervisorName: z4.string().max(140).optional().default(""),
  supervisorRole: z4.string().max(120).optional().default(""),
  projectTitle: z4.string().trim().min(2).max(160),
  description: z4.string().max(3e3).optional().default(""),
  startDate: dateSchema,
  endDate: dateSchema,
  finalSummary: z4.string().max(4e3).optional().default(""),
  logs: z4.array(z4.record(z4.string(), z4.unknown())).max(150).optional().default([]),
  supervisorComments: z4.string().max(2e3).optional().default(""),
  progressPercent: z4.number().int().min(0).max(100).optional().default(0)
});
function createTrainingRouter() {
  const router = Router4();
  router.get("/certificates/verify/:code", async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    const limit = certVerifyIpRateLimiter.check(clientIp);
    if (!limit.allowed) {
      res.setHeader("Retry-After", String(limit.retryAfterSeconds));
      res.status(429).json({
        error: `Too many verification attempts. Retry in ${limit.retryAfterSeconds} seconds.`,
        code: "RATE_LIMITED"
      });
      return;
    }
    const code = (req.params.code ?? "").trim();
    if (code.length < 6 || code.length > 64) {
      res.status(400).json({ error: "Invalid certificate code format.", code: "VALIDATION_ERROR" });
      return;
    }
    const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "";
    if (!url || anonKey.length <= 10) {
      res.status(503).json({
        error: "Certificate verification requires Supabase configuration and Proposal 007.",
        code: "MIGRATION_REQUIRED",
        proposalFile: PROPOSAL_007
      });
      return;
    }
    const publicClient = createClient2(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data, error } = await publicClient.rpc("verify_certificate_by_code", {
      target_code: code
    });
    if (error) {
      handleDbError(res, error, "Unable to verify certificate.");
      return;
    }
    const record = Array.isArray(data) ? data[0] ?? null : null;
    if (!record) {
      res.status(404).json({ verified: false, error: "Certificate not found.", code: "NOT_FOUND" });
      return;
    }
    res.json({ verified: record.status === "issued", certificate: record });
  });
  router.get("/batches", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    const { data, error } = await req.supabaseUserClient.from("training_batches").select("*").eq("workspace_id", req.workspaceUser.workspaceId).order("created_at", { ascending: false });
    if (error) return handleDbError(res, error, "Unable to load batches.");
    res.json({ batches: data ?? [] });
  });
  router.post("/batches", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const parsed = batchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid batch payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const d = parsed.data;
    if (d.startDate && d.endDate && d.endDate < d.startDate) {
      res.status(400).json({ error: "End date cannot precede start date.", code: "VALIDATION_ERROR" });
      return;
    }
    const { data, error } = await req.supabaseUserClient.from("training_batches").insert({
      workspace_id: req.workspaceUser.workspaceId,
      code: d.code,
      name: d.name,
      course_title: d.courseTitle,
      status: d.status,
      capacity: d.capacity,
      start_date: d.startDate ?? null,
      end_date: d.endDate ?? null,
      notes: d.notes,
      created_by: req.workspaceUser.userId
    }).select("*").single();
    if (error) return handleDbError(res, error, "Unable to create batch.");
    res.status(201).json({ batch: data });
  });
  router.patch("/batches/:id", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const id = uuidSchema3.safeParse(req.params.id);
    const parsed = batchSchema.partial().safeParse(req.body);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: "Invalid batch update payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const d = parsed.data;
    const patch = {};
    if (d.code !== void 0) patch.code = d.code;
    if (d.name !== void 0) patch.name = d.name;
    if (d.courseTitle !== void 0) patch.course_title = d.courseTitle;
    if (d.status !== void 0) patch.status = d.status;
    if (d.capacity !== void 0) patch.capacity = d.capacity;
    if (d.startDate !== void 0) patch.start_date = d.startDate;
    if (d.endDate !== void 0) patch.end_date = d.endDate;
    if (d.notes !== void 0) patch.notes = d.notes;
    const { data, error } = await req.supabaseUserClient.from("training_batches").update(patch).eq("id", id.data).eq("workspace_id", req.workspaceUser.workspaceId).select("*").maybeSingle();
    if (error) return handleDbError(res, error, "Unable to update batch.");
    if (!data) {
      res.status(404).json({ error: "Batch not found.", code: "NOT_FOUND" });
      return;
    }
    res.json({ batch: data });
  });
  router.delete("/batches/:id", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const id = uuidSchema3.safeParse(req.params.id);
    if (!id.success) {
      res.status(400).json({ error: "Invalid batch ID.", code: "VALIDATION_ERROR" });
      return;
    }
    const { error } = await req.supabaseUserClient.from("training_batches").delete().eq("id", id.data).eq("workspace_id", req.workspaceUser.workspaceId);
    if (error) return handleDbError(res, error, "Unable to delete batch.");
    res.json({ deleted: true });
  });
  router.get("/students", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    let query = req.supabaseUserClient.from("training_students").select("*").eq("workspace_id", req.workspaceUser.workspaceId).order("full_name", { ascending: true });
    if (typeof req.query.batchId === "string" && uuidSchema3.safeParse(req.query.batchId).success) {
      query = query.eq("batch_id", req.query.batchId);
    }
    const { data, error } = await query;
    if (error) return handleDbError(res, error, "Unable to load students.");
    res.json({ students: data ?? [] });
  });
  router.post("/students", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const parsed = studentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid student payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const d = parsed.data;
    const { data, error } = await req.supabaseUserClient.from("training_students").insert({
      workspace_id: req.workspaceUser.workspaceId,
      batch_id: d.batchId ?? null,
      user_id: d.userId ?? null,
      full_name: d.fullName,
      roll_number: d.rollNumber,
      registration_number: d.registrationNumber,
      phone: d.phone,
      status: d.status,
      created_by: req.workspaceUser.userId
    }).select("*").single();
    if (error) return handleDbError(res, error, "Unable to create student.");
    res.status(201).json({ student: data });
  });
  router.get("/attendance", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    let query = req.supabaseUserClient.from("training_attendance").select("*").eq("workspace_id", req.workspaceUser.workspaceId).order("attendance_date", { ascending: false }).limit(1e3);
    if (typeof req.query.batchId === "string" && uuidSchema3.safeParse(req.query.batchId).success) {
      query = query.eq("batch_id", req.query.batchId);
    }
    const { data, error } = await query;
    if (error) return handleDbError(res, error, "Unable to load attendance.");
    res.json({ attendance: data ?? [] });
  });
  router.post("/attendance/bulk", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const parsed = attendanceBulkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid attendance payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const d = parsed.data;
    const client = req.supabaseUserClient;
    const wsId = req.workspaceUser.workspaceId;
    const normalizedSession = d.sessionLabel.trim().toLowerCase() || "default";
    const { data: existingRows, error: fetchErr } = await client.from("training_attendance").select("id, student_id").eq("workspace_id", wsId).eq("batch_id", d.batchId).eq("attendance_date", d.attendanceDate).eq("session_label", normalizedSession);
    if (fetchErr) return handleDbError(res, fetchErr, "Unable to check existing attendance.");
    const existingByStudent = /* @__PURE__ */ new Map();
    for (const row of existingRows ?? []) {
      existingByStudent.set(String(row.student_id), String(row.id));
    }
    const toInsert = [];
    const toUpdate = [];
    const failed = [];
    for (const entry of d.entries) {
      const existingId = existingByStudent.get(entry.studentId);
      if (existingId) {
        if (!d.allowOverwrite) {
          failed.push({ studentId: entry.studentId, error: "Duplicate attendance record already exists." });
        } else {
          toUpdate.push({ id: existingId, status: entry.status, note: entry.note });
        }
      } else {
        toInsert.push({
          workspace_id: wsId,
          batch_id: d.batchId,
          student_id: entry.studentId,
          attendance_date: d.attendanceDate,
          session_label: normalizedSession,
          status: entry.status,
          note: entry.note,
          created_by: req.workspaceUser.userId
        });
      }
    }
    const saved = [];
    let inserted = 0;
    let updated = 0;
    if (toInsert.length > 0) {
      const { data: insData, error: insErr } = await client.from("training_attendance").insert(toInsert).select("*");
      if (insErr) return handleDbError(res, insErr, "Unable to insert attendance.");
      inserted = insData?.length ?? 0;
      saved.push(...insData ?? []);
    }
    for (const u of toUpdate) {
      const { data: updData, error: updErr } = await client.from("training_attendance").update({ status: u.status, note: u.note }).eq("id", u.id).eq("workspace_id", wsId).select("*").maybeSingle();
      if (updErr) {
        failed.push({ studentId: u.id, error: updErr.message });
      } else if (updData) {
        updated += 1;
        saved.push(updData);
      }
    }
    if (saved.length === 0 && failed.length > 0) {
      res.status(409).json({
        error: failed[0].error,
        code: "DUPLICATE_RECORD",
        failed
      });
      return;
    }
    res.status(inserted > 0 ? 201 : 200).json({
      attendance: saved,
      inserted,
      updated,
      failed
    });
  });
  router.get("/homework", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    const client = req.supabaseUserClient;
    const wsId = req.workspaceUser.workspaceId;
    const [hwRes, subRes] = await Promise.all([
      client.from("training_homework").select("*").eq("workspace_id", wsId).order("created_at", { ascending: false }),
      client.from("training_homework_submissions").select("*").eq("workspace_id", wsId).order("submitted_at", { ascending: false })
    ]);
    if (hwRes.error) return handleDbError(res, hwRes.error, "Unable to load homework.");
    if (subRes.error) return handleDbError(res, subRes.error, "Unable to load submissions.");
    res.json({ homework: hwRes.data ?? [], submissions: subRes.data ?? [] });
  });
  router.post("/homework", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const parsed = homeworkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid homework payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const d = parsed.data;
    const { data, error } = await req.supabaseUserClient.from("training_homework").insert({
      workspace_id: req.workspaceUser.workspaceId,
      batch_id: d.batchId ?? null,
      assigned_student_ids: d.assignedStudentIds,
      title: d.title,
      description: d.description,
      instructions: d.instructions,
      max_marks: d.maxMarks,
      due_at: d.dueAt ?? null,
      status: d.status,
      created_by: req.workspaceUser.userId
    }).select("*").single();
    if (error) return handleDbError(res, error, "Unable to create homework.");
    res.status(201).json({ homework: data });
  });
  router.post("/homework/:id/submit", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    const id = uuidSchema3.safeParse(req.params.id);
    const parsed = hwSubmitSchema.safeParse(req.body);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: "Invalid submission payload. Attachment URL must be http(s).", code: "VALIDATION_ERROR" });
      return;
    }
    const { data, error } = await req.supabaseUserClient.from("training_homework_submissions").insert({
      workspace_id: req.workspaceUser.workspaceId,
      homework_id: id.data,
      student_user_id: req.workspaceUser.userId,
      content: parsed.data.content,
      attachment_url: parsed.data.attachmentUrl
    }).select("*").single();
    if (error) return handleDbError(res, error, "Unable to submit homework.");
    res.status(201).json({ submission: data });
  });
  router.patch("/homework/:id/resubmit", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    const id = uuidSchema3.safeParse(req.params.id);
    const parsed = hwSubmitSchema.safeParse(req.body);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: "Invalid resubmission payload. Attachment URL must be http(s).", code: "VALIDATION_ERROR" });
      return;
    }
    const { data, error } = await req.supabaseUserClient.from("training_homework_submissions").update({
      content: parsed.data.content,
      attachment_url: parsed.data.attachmentUrl
    }).eq("homework_id", id.data).eq("workspace_id", req.workspaceUser.workspaceId).eq("student_user_id", req.workspaceUser.userId).select("*").maybeSingle();
    if (error) return handleDbError(res, error, "Unable to resubmit homework.");
    if (!data) {
      res.status(404).json({ error: "Existing submission not found for resubmission.", code: "NOT_FOUND" });
      return;
    }
    res.json({ submission: data });
  });
  router.patch("/homework/submissions/:id/grade", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const id = uuidSchema3.safeParse(req.params.id);
    const parsed = hwGradeSchema.safeParse(req.body);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: "Invalid grading payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const { data, error } = await req.supabaseUserClient.from("training_homework_submissions").update({
      status: parsed.data.status,
      marks: parsed.data.marks,
      feedback: parsed.data.feedback
    }).eq("id", id.data).eq("workspace_id", req.workspaceUser.workspaceId).select("*").maybeSingle();
    if (error) return handleDbError(res, error, "Unable to grade submission.");
    if (!data) {
      res.status(404).json({ error: "Submission not found.", code: "NOT_FOUND" });
      return;
    }
    res.json({ submission: data });
  });
  router.get("/certificates", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const { data, error } = await req.supabaseUserClient.from("training_certificates").select("*").eq("workspace_id", req.workspaceUser.workspaceId).order("created_at", { ascending: false });
    if (error) return handleDbError(res, error, "Unable to load certificates.");
    res.json({ certificates: data ?? [] });
  });
  router.post("/certificates", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const parsed = certificateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid certificate payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const d = parsed.data;
    const { data, error } = await req.supabaseUserClient.from("training_certificates").insert({
      workspace_id: req.workspaceUser.workspaceId,
      batch_id: d.batchId ?? null,
      student_id: d.studentId ?? null,
      certificate_code: d.certificateCode.trim().toUpperCase(),
      institution_name: d.institutionName,
      student_name: d.studentName,
      course_title: d.courseTitle,
      completion_date: d.completionDate,
      issuer_name: d.issuerName,
      issuer_title: d.issuerTitle,
      template_key: d.templateKey,
      created_by: req.workspaceUser.userId
    }).select("*").single();
    if (error) return handleDbError(res, error, "Unable to issue certificate.");
    res.status(201).json({ certificate: data });
  });
  router.patch("/certificates/:id/status", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const id = uuidSchema3.safeParse(req.params.id);
    const parsed = certStatusSchema.safeParse(req.body);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: "Invalid certificate status update.", code: "VALIDATION_ERROR" });
      return;
    }
    const { data, error } = await req.supabaseUserClient.from("training_certificates").update({ status: parsed.data.status }).eq("id", id.data).eq("workspace_id", req.workspaceUser.workspaceId).select("*").maybeSingle();
    if (error) return handleDbError(res, error, "Unable to update certificate status.");
    if (!data) {
      res.status(404).json({ error: "Certificate not found.", code: "NOT_FOUND" });
      return;
    }
    res.json({ certificate: data });
  });
  router.get("/exams", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    const client = req.supabaseUserClient;
    const wsId = req.workspaceUser.workspaceId;
    const [examRes, subjRes] = await Promise.all([
      client.from("training_exams").select("*").eq("workspace_id", wsId).order("created_at", { ascending: false }),
      client.from("training_exam_subjects").select("*").eq("workspace_id", wsId).order("sort_order", { ascending: true })
    ]);
    if (examRes.error) return handleDbError(res, examRes.error, "Unable to load exams.");
    if (subjRes.error) return handleDbError(res, subjRes.error, "Unable to load exam subjects.");
    res.json({ exams: examRes.data ?? [], subjects: subjRes.data ?? [] });
  });
  router.post("/exams", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const parsed = examSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid exam payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const d = parsed.data;
    const client = req.supabaseUserClient;
    const { data: exam, error: examErr } = await client.from("training_exams").insert({
      workspace_id: req.workspaceUser.workspaceId,
      batch_id: d.batchId ?? null,
      name: d.name,
      course_title: d.courseTitle,
      exam_date: d.examDate ?? null,
      exam_center: d.examCenter,
      instructions: d.instructions,
      pass_percent: d.passPercent,
      rank_enabled: d.rankEnabled,
      results_released: d.resultsReleased,
      created_by: req.workspaceUser.userId
    }).select("*").single();
    if (examErr) return handleDbError(res, examErr, "Unable to create exam.");
    let subjects = [];
    if (d.subjects.length > 0 && exam?.id) {
      const { data: subjRows, error: subjErr } = await client.from("training_exam_subjects").insert(
        d.subjects.map((s, idx) => ({
          workspace_id: req.workspaceUser.workspaceId,
          exam_id: exam.id,
          subject_name: s.subjectName,
          subject_code: s.subjectCode,
          max_marks: s.maxMarks,
          pass_marks: Math.min(s.passMarks, s.maxMarks),
          sort_order: idx,
          created_by: req.workspaceUser.userId
        }))
      ).select("*");
      if (subjErr) return handleDbError(res, subjErr, "Unable to save exam subjects.");
      subjects = subjRows ?? [];
    }
    res.status(201).json({ exam, subjects });
  });
  router.patch("/exams/:id/release", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const id = uuidSchema3.safeParse(req.params.id);
    const parsed = examReleaseSchema.safeParse(req.body);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: "Invalid result release payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const { data, error } = await req.supabaseUserClient.from("training_exams").update({ results_released: parsed.data.resultsReleased }).eq("id", id.data).eq("workspace_id", req.workspaceUser.workspaceId).select("*").maybeSingle();
    if (error) return handleDbError(res, error, "Unable to update result release state.");
    if (!data) {
      res.status(404).json({ error: "Exam not found.", code: "NOT_FOUND" });
      return;
    }
    res.json({ exam: data });
  });
  router.get("/admit-cards", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    const { data, error } = await req.supabaseUserClient.from("training_admit_cards").select("*").eq("workspace_id", req.workspaceUser.workspaceId).order("created_at", { ascending: false });
    if (error) return handleDbError(res, error, "Unable to load admit cards.");
    res.json({ admitCards: data ?? [] });
  });
  router.post("/admit-cards", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const parsed = admitCardSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid admit card payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const d = parsed.data;
    const { data, error } = await req.supabaseUserClient.from("training_admit_cards").insert({
      workspace_id: req.workspaceUser.workspaceId,
      exam_id: d.examId,
      student_id: d.studentId,
      admit_code: d.admitCode.trim().toUpperCase(),
      roll_number: d.rollNumber,
      registration_number: d.registrationNumber,
      created_by: req.workspaceUser.userId
    }).select("*").single();
    if (error) return handleDbError(res, error, "Unable to create admit card.");
    res.status(201).json({ admitCard: data });
  });
  router.get("/marks", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    let query = req.supabaseUserClient.from("training_marks").select("*").eq("workspace_id", req.workspaceUser.workspaceId);
    if (typeof req.query.examId === "string" && uuidSchema3.safeParse(req.query.examId).success) {
      query = query.eq("exam_id", req.query.examId);
    }
    const { data, error } = await query;
    if (error) return handleDbError(res, error, "Unable to load marks.");
    res.json({ marks: data ?? [] });
  });
  router.post("/marks/bulk", requireWorkspaceRole(TRAINER_ROLES), async (req, res) => {
    const parsed = marksBulkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid marks payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const d = parsed.data;
    const client = req.supabaseUserClient;
    const wsId = req.workspaceUser.workspaceId;
    const { data: existingRows, error: fetchErr } = await client.from("training_marks").select("id, subject_id, student_id").eq("workspace_id", wsId).eq("exam_id", d.examId);
    if (fetchErr) return handleDbError(res, fetchErr, "Unable to check existing marks.");
    const existingMap = /* @__PURE__ */ new Map();
    for (const row of existingRows ?? []) {
      existingMap.set(`${row.subject_id}|${row.student_id}`, String(row.id));
    }
    const toInsert = [];
    const toUpdate = [];
    for (const entry of d.entries) {
      const obtained = entry.isAbsent || entry.isIncomplete ? null : entry.obtainedMarks;
      const existingId = existingMap.get(`${entry.subjectId}|${entry.studentId}`);
      if (existingId) {
        toUpdate.push({
          id: existingId,
          obtained_marks: obtained,
          is_absent: entry.isAbsent,
          is_incomplete: entry.isIncomplete
        });
      } else {
        toInsert.push({
          workspace_id: wsId,
          exam_id: d.examId,
          subject_id: entry.subjectId,
          student_id: entry.studentId,
          obtained_marks: obtained,
          is_absent: entry.isAbsent,
          is_incomplete: entry.isIncomplete,
          created_by: req.workspaceUser.userId
        });
      }
    }
    const saved = [];
    const failed = [];
    let inserted = 0;
    let updated = 0;
    if (toInsert.length > 0) {
      const { data: insData, error: insErr } = await client.from("training_marks").insert(toInsert).select("*");
      if (insErr) return handleDbError(res, insErr, "Unable to insert marks.");
      inserted = insData?.length ?? 0;
      saved.push(...insData ?? []);
    }
    for (const u of toUpdate) {
      const { data: updData, error: updErr } = await client.from("training_marks").update({
        obtained_marks: u.obtained_marks,
        is_absent: u.is_absent,
        is_incomplete: u.is_incomplete
      }).eq("id", u.id).eq("workspace_id", wsId).select("*").maybeSingle();
      if (updErr) {
        failed.push({ id: u.id, error: updErr.message });
      } else if (updData) {
        updated += 1;
        saved.push(updData);
      }
    }
    res.status(inserted > 0 ? 201 : 200).json({ marks: saved, inserted, updated, failed });
  });
  router.get("/attachments", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    const { data, error } = await req.supabaseUserClient.from("training_attachment_projects").select("*").eq("workspace_id", req.workspaceUser.workspaceId).order("updated_at", { ascending: false });
    if (error) return handleDbError(res, error, "Unable to load attachment projects.");
    res.json({ projects: data ?? [] });
  });
  router.post("/attachments", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    const parsed = attachmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid industrial attachment payload.", code: "VALIDATION_ERROR" });
      return;
    }
    const d = parsed.data;
    if (d.startDate && d.endDate && d.endDate < d.startDate) {
      res.status(400).json({ error: "End date cannot precede start date.", code: "VALIDATION_ERROR" });
      return;
    }
    const isTrainer = TRAINER_ROLES.includes(req.workspaceUser.role);
    const targetStudentUserId = isTrainer && d.studentUserId ? d.studentUserId : req.workspaceUser.userId;
    const { data, error } = await req.supabaseUserClient.from("training_attachment_projects").insert({
      workspace_id: req.workspaceUser.workspaceId,
      student_user_id: targetStudentUserId,
      organization_name: d.organizationName,
      supervisor_name: d.supervisorName,
      supervisor_role: d.supervisorRole,
      project_title: d.projectTitle,
      description: d.description,
      start_date: d.startDate ?? null,
      end_date: d.endDate ?? null,
      final_summary: d.finalSummary,
      logs: d.logs,
      supervisor_comments: isTrainer ? d.supervisorComments : "",
      progress_percent: d.progressPercent,
      created_by: req.workspaceUser.userId
    }).select("*").single();
    if (error) return handleDbError(res, error, "Unable to create industrial attachment project.");
    res.status(201).json({ project: data });
  });
  router.patch("/attachments/:id", requireWorkspaceRole(ALL_ROLES), async (req, res) => {
    const id = uuidSchema3.safeParse(req.params.id);
    const parsed = attachmentSchema.partial().safeParse(req.body);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: "Invalid industrial attachment update.", code: "VALIDATION_ERROR" });
      return;
    }
    const d = parsed.data;
    const isTrainer = TRAINER_ROLES.includes(req.workspaceUser.role);
    const patch = {};
    if (d.organizationName !== void 0) patch.organization_name = d.organizationName;
    if (d.supervisorName !== void 0) patch.supervisor_name = d.supervisorName;
    if (d.supervisorRole !== void 0) patch.supervisor_role = d.supervisorRole;
    if (d.projectTitle !== void 0) patch.project_title = d.projectTitle;
    if (d.description !== void 0) patch.description = d.description;
    if (d.startDate !== void 0) patch.start_date = d.startDate;
    if (d.endDate !== void 0) patch.end_date = d.endDate;
    if (d.finalSummary !== void 0) patch.final_summary = d.finalSummary;
    if (d.logs !== void 0) patch.logs = d.logs;
    if (d.progressPercent !== void 0) patch.progress_percent = d.progressPercent;
    if (isTrainer && d.supervisorComments !== void 0) {
      patch.supervisor_comments = d.supervisorComments;
    }
    const { data, error } = await req.supabaseUserClient.from("training_attachment_projects").update(patch).eq("id", id.data).eq("workspace_id", req.workspaceUser.workspaceId).select("*").maybeSingle();
    if (error) return handleDbError(res, error, "Unable to update industrial attachment project.");
    if (!data) {
      res.status(404).json({ error: "Project not found or not permitted.", code: "NOT_FOUND" });
      return;
    }
    res.json({ project: data });
  });
  return router;
}

// server/routes/validatorRoutes.ts
import { Router as Router5 } from "express";
import dns from "node:dns/promises";
import net from "node:net";
import { z as z5 } from "zod";
var fetchSchema = z5.object({
  url: z5.string().url().max(600),
  kind: z5.enum(["robots", "sitemap"])
});
var MAX_RESPONSE_BYTES = 512 * 1024;
var MAX_REDIRECTS = 3;
var FETCH_TIMEOUT_MS = 5e3;
function isBlockedIpAddress(ip) {
  const normalized = ip.trim().toLowerCase();
  if (!normalized) return true;
  const mappedPrefix = "::ffff:";
  if (normalized.startsWith(mappedPrefix)) {
    const v4 = normalized.slice(mappedPrefix.length);
    if (net.isIPv4(v4)) return isBlockedIpAddress(v4);
    return true;
  }
  if (net.isIPv4(normalized)) {
    const parts = normalized.split(".").map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === "::" || normalized === "::1") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("fe8") || normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb")) {
      return true;
    }
    if (normalized.startsWith("ff")) return true;
    if (normalized.startsWith("64:ff9b:") || normalized.startsWith("2002:")) {
      return true;
    }
    if (normalized.includes(":ffff:")) {
      return true;
    }
    return false;
  }
  return true;
}
async function assertSafePublicUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are allowed.");
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Local or internal hostnames are blocked.");
  }
  if (net.isIP(host)) {
    if (isBlockedIpAddress(host)) {
      throw new Error("Private or reserved IP addresses are blocked.");
    }
    return parsed;
  }
  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (!records.length) {
    throw new Error("Could not resolve hostname.");
  }
  for (const record of records) {
    if (isBlockedIpAddress(record.address)) {
      throw new Error("Resolved address is private or reserved and cannot be fetched.");
    }
  }
  return parsed;
}
async function fetchPublicTextSafely(rawUrl, kind) {
  let currentUrl = rawUrl;
  let redirects = 0;
  while (redirects <= MAX_REDIRECTS) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(safeUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "MasterToolkit-Validator/1.0 (+read-only)",
          Accept: kind === "robots" ? "text/plain,*/*;q=0.5" : "application/xml,text/xml,*/*;q=0.5"
        }
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) {
          throw new Error("Redirect response did not specify a Location header.");
        }
        redirects += 1;
        currentUrl = new URL(location, safeUrl).toString();
        continue;
      }
      if (!response.ok) {
        throw new Error(`Remote server returned HTTP ${response.status}.`);
      }
      const contentType = (response.headers.get("content-type") || "").toLowerCase();
      const allowed = kind === "robots" ? contentType.includes("text/plain") || contentType === "" || contentType.includes("octet-stream") : contentType.includes("xml") || contentType.includes("text/plain") || contentType === "";
      if (!allowed) {
        throw new Error(`Unsupported content-type "${contentType}" for ${kind} validation.`);
      }
      const reader = response.body?.getReader();
      if (!reader) {
        const text = (await response.text()).slice(0, MAX_RESPONSE_BYTES);
        return { finalUrl: safeUrl.toString(), status: response.status, contentType, body: text, truncated: false };
      }
      const chunks = [];
      let totalBytes = 0;
      let truncated = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_RESPONSE_BYTES) {
          const allowedLen = value.byteLength - (totalBytes - MAX_RESPONSE_BYTES);
          if (allowedLen > 0) chunks.push(value.slice(0, allowedLen));
          truncated = true;
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
      const merged = new Uint8Array(Math.min(totalBytes, MAX_RESPONSE_BYTES));
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      const decoder = new TextDecoder("utf-8", { fatal: false });
      return {
        finalUrl: safeUrl.toString(),
        status: response.status,
        contentType,
        body: decoder.decode(merged),
        truncated
      };
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new Error("Too many redirects.");
}
function createValidatorRouter() {
  const router = Router5();
  router.post(
    "/fetch-url",
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req, res) => {
      const userId = req.workspaceUser?.userId || req.ip || "anonymous";
      const limit = validatorUserRateLimiter.check(userId);
      if (!limit.allowed) {
        res.setHeader("Retry-After", String(limit.retryAfterSeconds));
        res.status(429).json({
          error: `Too many fetch requests. Retry in ${limit.retryAfterSeconds} seconds.`,
          code: "RATE_LIMITED"
        });
        return;
      }
      const parsed = fetchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid URL or validator kind.", code: "VALIDATION_ERROR" });
        return;
      }
      try {
        const result = await fetchPublicTextSafely(parsed.data.url, parsed.data.kind);
        res.json({ ok: true, ...result });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unable to fetch remote URL.";
        const blocked = /blocked|private|reserved|local|only http/i.test(msg);
        res.status(blocked ? 403 : 502).json({
          error: msg,
          code: blocked ? "SSRF_BLOCKED" : "FETCH_FAILED"
        });
      }
    }
  );
  router.get("/meta-page-status", (_req, res) => {
    const tokenConfigured = Boolean((process.env.META_GRAPH_ACCESS_TOKEN || "").trim());
    res.json({
      configured: tokenConfigured,
      mode: tokenConfigured ? "graph_api_available" : "manual_only",
      message: tokenConfigured ? "Official Meta Graph API credentials are configured server-side." : "Official Meta Graph API credentials are not configured. Use manual audit mode; no Facebook data is scraped or fabricated."
    });
  });
  return router;
}

// server/app.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PHASE1_TABLES = [
  "profiles",
  "workspaces",
  "workspace_members",
  "tools",
  "user_tool_favorites",
  "audit_events"
];
var PHASE2_TABLES = ["workspace_artifacts"];
var toolQuerySchema = z6.object({
  q: z6.string().max(120).optional().default(""),
  category: z6.enum(["all", "web_dev", "marketing", "training"]).optional().default("all"),
  phase: z6.enum(["all", "1", "2", "3"]).optional().default("all"),
  role: z6.enum(["super_admin", "admin_trainer", "team_member", "student_viewer"]).optional().default("super_admin")
});
function getSupabaseServerEnv() {
  const rawUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
  const urlInfo = inspectSupabaseUrl(rawUrl);
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  return { url: urlInfo.normalizedUrl ?? "", urlInfo, anonKey, serviceKey };
}
function getDatabaseReadiness() {
  const { urlInfo, anonKey, serviceKey } = getSupabaseServerEnv();
  return {
    provider: "supabase-postgresql",
    configured: urlInfo.isValid && anonKey.length > 10,
    authConfigured: urlInfo.isValid && anonKey.length > 10,
    serviceKeyConfigured: serviceKey.length > 10
  };
}
function resolveMigrationsDir() {
  const cwdCandidate = path.resolve(process.cwd(), "supabase", "migrations");
  if (fs.existsSync(cwdCandidate)) {
    return cwdCandidate;
  }
  return path.resolve(__dirname, "..", "supabase", "migrations");
}
function serveMigrationFile(filename, res) {
  const migrationsDir = resolveMigrationsDir();
  const targetFile = path.resolve(migrationsDir, filename);
  if (!targetFile.startsWith(migrationsDir + path.sep)) {
    res.status(403).json({ error: "Access denied" });
    return;
  }
  if (!fs.existsSync(targetFile)) {
    res.status(404).json({ error: "Migration file not found" });
    return;
  }
  const sql = fs.readFileSync(targetFile, "utf8");
  res.json({ filename, sql });
}
function resolveProposalsDir() {
  const cwdCandidate = path.resolve(process.cwd(), "supabase", "proposals");
  if (fs.existsSync(cwdCandidate)) {
    return cwdCandidate;
  }
  return path.resolve(__dirname, "..", "supabase", "proposals");
}
function serveProposalFile(filename, res) {
  const proposalsDir = resolveProposalsDir();
  const targetFile = path.resolve(proposalsDir, filename);
  if (!targetFile.startsWith(proposalsDir + path.sep)) {
    res.status(403).json({ error: "Access denied" });
    return;
  }
  if (!fs.existsSync(targetFile)) {
    res.status(404).json({ error: "Proposal file not found" });
    return;
  }
  const sql = fs.readFileSync(targetFile, "utf8");
  res.json({ filename, sql });
}
function createApp() {
  const app2 = express();
  app2.disable("x-powered-by");
  app2.set("trust proxy", 1);
  app2.use(express.json({ limit: "100kb" }));
  app2.use("/api", (_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app2.get("/api/health", (_req, res) => {
    const payload = {
      status: "ok",
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      runtime: "vite-express",
      database: getDatabaseReadiness(),
      toolRegistryCount: TOOL_REGISTRY.length
    };
    res.json(payload);
  });
  app2.get("/api/supabase/verify", async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    const limit = verifyIpRateLimiter.check(clientIp);
    if (!limit.allowed) {
      res.setHeader("Retry-After", String(limit.retryAfterSeconds));
      res.status(429).json({
        error: `Too many verification checks. Retry in ${limit.retryAfterSeconds} seconds.`
      });
      return;
    }
    const { url, urlInfo, anonKey, serviceKey } = getSupabaseServerEnv();
    const validUrl = urlInfo.isValid && url.length > 0;
    const hasAnon = anonKey.length > 10;
    const hasService = serviceKey.length > 10;
    const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
    const { urlShape } = urlInfo;
    if (!validUrl || !hasAnon) {
      res.status(503).json({
        configured: false,
        urlShape,
        authReachable: false,
        authStatus: null,
        dbReachable: false,
        anonDiffersFromService: hasService ? anonKey !== serviceKey : true,
        allTablesPresent: false,
        tables: PHASE1_TABLES.map((name) => ({
          name,
          exists: false,
          code: "MISSING_CONFIG"
        })),
        allPhase2TablesPresent: false,
        phase2Tables: PHASE2_TABLES.map((name) => ({
          name,
          exists: false,
          code: "MISSING_CONFIG"
        })),
        checkedAt,
        error: "Supabase URL or anon key is missing or not a valid Supabase HTTPS project URL."
      });
      return;
    }
    const baseUrl = url;
    let authReachable = false;
    let authStatus = null;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6e3);
      const authHealthRes = await fetch(`${baseUrl}/auth/v1/health`, {
        method: "GET",
        headers: { apikey: anonKey },
        signal: controller.signal
      });
      clearTimeout(timeout);
      authStatus = authHealthRes.status;
      const authCt = authHealthRes.headers.get("content-type") || "";
      authReachable = authHealthRes.ok && authCt.includes("application/json");
    } catch {
      authReachable = false;
    }
    let dbReachable = false;
    let restStatus = null;
    const tableResults = [];
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6e3);
      const restHeaders = { apikey: anonKey };
      if (anonKey.split(".").length === 3) {
        restHeaders.Authorization = `Bearer ${anonKey}`;
      }
      const restProbe = await fetch(`${baseUrl}/rest/v1/`, {
        method: "GET",
        headers: restHeaders,
        signal: controller.signal
      });
      clearTimeout(timeout);
      restStatus = restProbe.status;
      const restCt = restProbe.headers.get("content-type") || "";
      dbReachable = restProbe.status >= 200 && restProbe.status < 500 && restProbe.status !== 404 && (restCt.includes("application/json") || restCt.includes("openapi+json"));
    } catch {
      dbReachable = false;
    }
    const anonClient = createClient3(baseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    for (const tableName of PHASE1_TABLES) {
      if (!dbReachable) {
        tableResults.push({ name: tableName, exists: false, code: "REST_UNREACHABLE" });
        continue;
      }
      try {
        const keyCol = tableName === "workspace_members" ? "workspace_id" : tableName === "user_tool_favorites" ? "user_id" : "id";
        const { error, status } = await anonClient.from(tableName).select(keyCol).limit(0);
        if (!error && status >= 200 && status < 300) {
          tableResults.push({ name: tableName, exists: true, code: null });
        } else if (error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message))) {
          tableResults.push({
            name: tableName,
            exists: false,
            code: error.code || "TABLE_MISSING"
          });
        } else if (error && error.code === "42501") {
          tableResults.push({ name: tableName, exists: true, code: "RLS_PROTECTED" });
        } else {
          tableResults.push({
            name: tableName,
            exists: false,
            code: error?.code || `HTTP_${status || 0}`
          });
        }
      } catch {
        tableResults.push({ name: tableName, exists: false, code: "NETWORK_ERROR" });
      }
    }
    const phase2TableResults = [];
    for (const tableName of PHASE2_TABLES) {
      if (!dbReachable) {
        phase2TableResults.push({ name: tableName, exists: false, code: "REST_UNREACHABLE" });
        continue;
      }
      try {
        const { error, status } = await anonClient.from(tableName).select("id").limit(0);
        if (!error && status >= 200 && status < 300) {
          phase2TableResults.push({ name: tableName, exists: true, code: null });
        } else if (error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message))) {
          phase2TableResults.push({
            name: tableName,
            exists: false,
            code: error.code || "TABLE_MISSING"
          });
        } else if (error?.code === "42501" || status === 401 || status === 403) {
          phase2TableResults.push({ name: tableName, exists: true, code: "RLS_PROTECTED" });
        } else {
          phase2TableResults.push({
            name: tableName,
            exists: false,
            code: error?.code || `HTTP_${status || 0}`
          });
        }
      } catch {
        phase2TableResults.push({ name: tableName, exists: false, code: "NETWORK_ERROR" });
      }
    }
    const allTablesPresent = dbReachable && tableResults.every((t) => t.exists);
    const allPhase2TablesPresent = dbReachable && phase2TableResults.every((t) => t.exists);
    res.json({
      configured: true,
      urlShape,
      authReachable,
      authStatus,
      dbReachable,
      restStatus,
      anonDiffersFromService: hasService ? anonKey !== serviceKey : true,
      allTablesPresent,
      tables: tableResults,
      allPhase2TablesPresent,
      phase2Tables: phase2TableResults,
      checkedAt
    });
  });
  app2.get("/api/tools", (req, res) => {
    const parsed = toolQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid query parameters",
        details: parsed.error.flatten().fieldErrors
      });
      return;
    }
    const { q, category, phase, role } = parsed.data;
    const phaseValue = phase === "all" ? "all" : Number(phase);
    const filtered = filterTools(
      TOOL_REGISTRY,
      {
        query: q,
        category,
        phase: phaseValue,
        accessScope: "all",
        onlyPinned: false
      },
      role,
      []
    );
    const itemsWithAccess = annotateToolsWithAccess(filtered, role);
    res.json({
      items: itemsWithAccess,
      summary: summarizeToolRegistry(TOOL_REGISTRY, role)
    });
  });
  app2.get("/api/roles", (_req, res) => {
    res.json({
      roles: getRoleList(),
      permissions: PERMISSION_CATALOG
    });
  });
  app2.get("/api/roadmap", (_req, res) => {
    res.json({ phases: APPROVED_ROADMAP });
  });
  const requireSuperAdmin = requireWorkspaceRole(["super_admin"]);
  app2.get("/api/migrations/phase1", requireSuperAdmin, (_req, res) => {
    serveMigrationFile("001_phase1_foundation.sql", res);
  });
  app2.get("/api/migrations/phase2", requireSuperAdmin, (_req, res) => {
    serveMigrationFile("002_phase2_workspace_artifacts.sql", res);
  });
  app2.get("/api/migrations/phase3", requireSuperAdmin, (_req, res) => {
    serveMigrationFile("003_phase3_workspace_bootstrap_proposal.sql", res);
  });
  app2.get("/api/migrations/owner-proposal", requireSuperAdmin, (_req, res) => {
    serveProposalFile("004_owner_provisioning_and_onboarding.sql", res);
  });
  app2.get("/api/migrations/trainer-directory-proposal", requireSuperAdmin, (_req, res) => {
    serveProposalFile("005_trainer_signoff_and_member_display_proposal.sql", res);
  });
  app2.get("/api/migrations/assessments-proposal", requireSuperAdmin, (_req, res) => {
    serveProposalFile("006_quiz_assessments_and_invitations_proposal.sql", res);
  });
  app2.get("/api/migrations/training-proposal", requireSuperAdmin, (_req, res) => {
    serveProposalFile("007_training_operations_proposal.sql", res);
  });
  app2.get(
    "/api/migrations/protect-last-super-admin-proposal",
    requireSuperAdmin,
    (_req, res) => {
      serveProposalFile("008_protect_last_super_admin_proposal.sql", res);
    }
  );
  app2.get(
    "/api/migrations/restrict-global-tools-proposal",
    requireSuperAdmin,
    (_req, res) => {
      serveProposalFile("009_restrict_global_tools_catalog_proposal.sql", res);
    }
  );
  app2.use("/api/auth", createAuthRoleRouter());
  app2.use("/api/workspace", createWorkspaceRouter());
  app2.use("/api/assessments", createAssessmentRouter());
  app2.use("/api/training", createTrainingRouter());
  app2.get("/api/sandbox-frame", (_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: https:; font-src data: https:; connect-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style id="mt-sandbox-style"></style>
</head>
<body>
<script>
(function () {
  var CHANNEL = '';
  var rendered = false;
  function reportError(msg) {
    if (!CHANNEL) return;
    parent.postMessage({ channel: CHANNEL, kind: 'error', message: String(msg || 'Runtime error') }, '*');
  }
  window.addEventListener('error', function (e) {
    reportError(e && e.message ? e.message : 'Runtime error');
  });
  window.addEventListener('unhandledrejection', function (e) {
    reportError(e && e.reason ? e.reason : 'Unhandled promise rejection');
  });
  window.addEventListener('message', function (event) {
    if (event.source !== window.parent) return;
    var data = event.data;
    if (!data || typeof data !== 'object' || data.kind !== 'render' || rendered) return;
    if (typeof data.channel !== 'string' || !data.channel) return;
    rendered = true;
    CHANNEL = data.channel;
    var styleEl = document.getElementById('mt-sandbox-style');
    if (styleEl) styleEl.textContent = String(data.css || '');
    document.body.innerHTML = String(data.html || '');
    var jsCode = String(data.js || '').trim();
    if (jsCode) {
      try {
        var scriptEl = document.createElement('script');
        scriptEl.textContent = '(function(){try{' + jsCode + '\\n}catch(err){parent.postMessage({channel:' + JSON.stringify(CHANNEL) + ',kind:"error",message:err&&err.message?err.message:String(err)},"*");}})();';
        document.body.appendChild(scriptEl);
      } catch (err) {
        reportError(err && err.message ? err.message : err);
      }
    }
  });
  parent.postMessage({ kind: 'mt-sandbox-ready' }, '*');
})();
</script>
</body>
</html>`);
  });
  app2.use("/api/validators", createValidatorRouter());
  app2.use("/api/ai", createAiRouter());
  app2.all("/api/*", (_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });
  return app2;
}

// server/vercelEntry.ts
var app = createApp();
var vercelEntry_default = app;
export {
  vercelEntry_default as default
};
