// server/app.ts
import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient as createClient2 } from "@supabase/supabase-js";
import { z as z3 } from "zod";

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
      "tools:manage_registry",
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
var ALL_WORKSPACE_ROLES = [
  "super_admin",
  "admin_trainer",
  "team_member",
  "student_viewer"
];
function isValidWorkspaceRole(value) {
  return value === "super_admin" || value === "admin_trainer" || value === "team_member" || value === "student_viewer";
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
  "super_admin",
  "admin_trainer",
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
    if (!session.hasMembership || session.memberships.length === 0) {
      res.status(403).json({
        error: "No workspace membership found for this account. Assign a workspace role in Supabase before accessing protected endpoints.",
        code: "NO_WORKSPACE_MEMBERSHIP"
      });
      return;
    }
    const permittedMembership = session.memberships.find(
      (m) => allowedRoles.includes(m.role)
    );
    if (!permittedMembership) {
      res.status(403).json({
        error: `Your workspace role (${session.role}) is not permitted for this action.`,
        code: "ROLE_FORBIDDEN"
      });
      return;
    }
    req.workspaceUser = {
      userId: session.userId,
      email: session.email,
      workspaceId: permittedMembership.workspaceId,
      role: permittedMembership.role,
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
var registrationPolicyCheckSchema = z2.object({
  requestedAccountType: z2.unknown()
});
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
        members: data ?? []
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
var toolQuerySchema = z3.object({
  q: z3.string().max(120).optional().default(""),
  category: z3.enum(["all", "web_dev", "marketing", "training"]).optional().default("all"),
  phase: z3.enum(["all", "1", "2", "3"]).optional().default("all"),
  role: z3.enum(["super_admin", "admin_trainer", "team_member", "student_viewer"]).optional().default("super_admin")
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
    const clientIp = (typeof req.headers["x-forwarded-for"] === "string" ? req.headers["x-forwarded-for"].split(",")[0]?.trim() : "") || req.ip || "unknown";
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
    const anonClient = createClient2(baseUrl, anonKey, {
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
    res.json({
      items: filtered,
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
  app2.get("/api/migrations/phase1", (_req, res) => {
    serveMigrationFile("001_phase1_foundation.sql", res);
  });
  app2.get("/api/migrations/phase2", (_req, res) => {
    serveMigrationFile("002_phase2_workspace_artifacts.sql", res);
  });
  app2.get("/api/migrations/phase3", (_req, res) => {
    serveMigrationFile("003_phase3_workspace_bootstrap_proposal.sql", res);
  });
  app2.get("/api/migrations/owner-proposal", (_req, res) => {
    serveProposalFile("004_owner_provisioning_and_onboarding.sql", res);
  });
  app2.get("/api/migrations/trainer-directory-proposal", (_req, res) => {
    serveProposalFile("005_trainer_signoff_and_member_display_proposal.sql", res);
  });
  app2.use("/api/auth", createAuthRoleRouter());
  app2.use("/api/workspace", createWorkspaceRouter());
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
