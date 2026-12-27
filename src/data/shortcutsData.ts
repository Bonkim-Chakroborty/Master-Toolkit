import type { LocalizedText } from '../types/i18n';

export type ShortcutCategory = 'windows' | 'macos' | 'browser' | 'office' | 'workspace';

export interface ShortcutEntry {
  id: string;
  category: ShortcutCategory;
  keys: string;
  action: LocalizedText;
  notes?: LocalizedText;
}

export const SHORTCUT_CATEGORIES: ReadonlyArray<{
  id: ShortcutCategory;
  label: LocalizedText;
}> = [
  { id: 'workspace', label: { en: 'Master Toolkit', bn: 'মাস্টার টুলকিট' } },
  { id: 'windows', label: { en: 'Windows', bn: 'উইন্ডোজ' } },
  { id: 'macos', label: { en: 'macOS', bn: 'ম্যাকওএস' } },
  { id: 'browser', label: { en: 'Browser', bn: 'ব্রাউজার' } },
  { id: 'office', label: { en: 'Office & Sheets', bn: 'অফিস ও শিট' } },
];

export const KEYBOARD_SHORTCUTS: readonly ShortcutEntry[] = [
  // Workspace
  { id: 'ws-cmd', category: 'workspace', keys: 'Ctrl / Cmd + K', action: { en: 'Open global command palette & tool search', bn: 'গ্লোবাল কমান্ড প্যালেট ও টুল সার্চ খুলুন' } },
  { id: 'ws-esc', category: 'workspace', keys: 'Esc', action: { en: 'Close active drawer, modal, or command palette', bn: 'খোলা ড্রয়ার, মডাল বা কমান্ড প্যালেট বন্ধ করুন' } },
  { id: 'ws-nav', category: 'workspace', keys: '↑ / ↓', action: { en: 'Move selection inside command palette results', bn: 'কমান্ড প্যালেট তালিকায় উপরে বা নিচে যান' } },
  { id: 'ws-enter', category: 'workspace', keys: 'Enter', action: { en: 'Open highlighted tool or page', bn: 'নির্বাচিত টুল বা পেজ খুলুন' } },
  { id: 'ws-tab', category: 'workspace', keys: 'Tab / Shift + Tab', action: { en: 'Cycle keyboard focus across controls', bn: 'কীবোর্ড ফোকাস সামনে বা পেছনে সরান' } },

  // Windows
  { id: 'win-copy', category: 'windows', keys: 'Ctrl + C', action: { en: 'Copy selected text or file', bn: 'নির্বাচিত টেক্সট বা ফাইল কপি করুন' } },
  { id: 'win-cut', category: 'windows', keys: 'Ctrl + X', action: { en: 'Cut selected text or file', bn: 'নির্বাচিত টেক্সট বা ফাইল কাট করুন' } },
  { id: 'win-paste', category: 'windows', keys: 'Ctrl + V', action: { en: 'Paste clipboard contents', bn: 'ক্লিপবোর্ডের তথ্য পেস্ট করুন' } },
  { id: 'win-plain', category: 'windows', keys: 'Ctrl + Shift + V', action: { en: 'Paste as plain text (without formatting)', bn: 'ফরম্যাটিং ছাড়া শুধু টেক্সট পেস্ট করুন' } },
  { id: 'win-undo', category: 'windows', keys: 'Ctrl + Z', action: { en: 'Undo the last action', bn: 'সর্বশেষ কাজ আনডু করুন' } },
  { id: 'win-redo', category: 'windows', keys: 'Ctrl + Y', action: { en: 'Redo an undone action', bn: 'আনডু করা কাজ পুনরায় করুন' } },
  { id: 'win-all', category: 'windows', keys: 'Ctrl + A', action: { en: 'Select all content in current area', bn: 'বর্তমান অংশের সবকিছু নির্বাচন করুন' } },
  { id: 'win-find', category: 'windows', keys: 'Ctrl + F', action: { en: 'Find text on page or document', bn: 'পেজ বা ডকুমেন্টে টেক্সট খুঁজুন' } },
  { id: 'win-save', category: 'windows', keys: 'Ctrl + S', action: { en: 'Save current document', bn: 'বর্তমান ডকুমেন্ট সংরক্ষণ করুন' } },
  { id: 'win-switch', category: 'windows', keys: 'Alt + Tab', action: { en: 'Switch between open applications', bn: 'খোলা অ্যাপগুলোর মধ্যে পরিবর্তন করুন' } },
  { id: 'win-lock', category: 'windows', keys: 'Win + L', action: { en: 'Lock your computer immediately', bn: 'কম্পিউটার সাথে সাথে লক করুন' } },
  { id: 'win-shot', category: 'windows', keys: 'Win + Shift + S', action: { en: 'Capture a partial screenshot (Snipping Tool)', bn: 'নির্দিষ্ট অংশের স্ক্রিনশট নিন' } },
  { id: 'win-clip', category: 'windows', keys: 'Win + V', action: { en: 'Open clipboard history', bn: 'ক্লিপবোর্ড হিস্ট্রি খুলুন' } },
  { id: 'win-rename', category: 'windows', keys: 'F2', action: { en: 'Rename selected file or folder', bn: 'নির্বাচিত ফাইল বা ফোল্ডারের নাম বদলান' } },
  { id: 'win-explorer', category: 'windows', keys: 'Win + E', action: { en: 'Open File Explorer', bn: 'ফাইল এক্সপ্লোরার খুলুন' } },
  { id: 'win-task', category: 'windows', keys: 'Ctrl + Shift + Esc', action: { en: 'Open Task Manager directly', bn: 'সরাসরি টাস্ক ম্যানেজার খুলুন' } },

  // macOS
  { id: 'mac-copy', category: 'macos', keys: 'Cmd + C', action: { en: 'Copy selected item', bn: 'নির্বাচিত আইটেম কপি করুন' } },
  { id: 'mac-paste', category: 'macos', keys: 'Cmd + V', action: { en: 'Paste clipboard item', bn: 'ক্লিপবোর্ড আইটেম পেস্ট করুন' } },
  { id: 'mac-plain', category: 'macos', keys: 'Cmd + Option + Shift + V', action: { en: 'Paste and match destination style', bn: 'ফরম্যাটিং ছাড়া পেস্ট করুন' } },
  { id: 'mac-undo', category: 'macos', keys: 'Cmd + Z', action: { en: 'Undo the last action', bn: 'সর্বশেষ কাজ আনডু করুন' } },
  { id: 'mac-redo', category: 'macos', keys: 'Cmd + Shift + Z', action: { en: 'Redo an undone action', bn: 'আনডু করা কাজ পুনরায় করুন' } },
  { id: 'mac-spot', category: 'macos', keys: 'Cmd + Space', action: { en: 'Open Spotlight search', bn: 'স্পটলাইট সার্চ খুলুন' } },
  { id: 'mac-switch', category: 'macos', keys: 'Cmd + Tab', action: { en: 'Switch between open apps', bn: 'খোলা অ্যাপ পরিবর্তন করুন' } },
  { id: 'mac-shot', category: 'macos', keys: 'Cmd + Shift + 4', action: { en: 'Capture selected screen area', bn: 'নির্বাচিত অংশের স্ক্রিনশট নিন' } },
  { id: 'mac-lock', category: 'macos', keys: 'Ctrl + Cmd + Q', action: { en: 'Lock screen immediately', bn: 'স্ক্রিন লক করুন' } },
  { id: 'mac-rename', category: 'macos', keys: 'Return (Finder)', action: { en: 'Rename selected file in Finder', bn: 'ফাইন্ডারে ফাইলের নাম পরিবর্তন করুন' } },

  // Browser
  { id: 'br-tab', category: 'browser', keys: 'Ctrl / Cmd + T', action: { en: 'Open a new browser tab', bn: 'নতুন ব্রাউজার ট্যাব খুলুন' } },
  { id: 'br-close', category: 'browser', keys: 'Ctrl / Cmd + W', action: { en: 'Close current tab', bn: 'বর্তমান ট্যাব বন্ধ করুন' } },
  { id: 'br-reopen', category: 'browser', keys: 'Ctrl / Cmd + Shift + T', action: { en: 'Reopen last closed tab', bn: 'সর্বশেষ বন্ধ করা ট্যাব আবার খুলুন' } },
  { id: 'br-addr', category: 'browser', keys: 'Ctrl / Cmd + L', action: { en: 'Focus the address bar', bn: 'অ্যাড্রেস বারে ফোকাস করুন' } },
  { id: 'br-reload', category: 'browser', keys: 'Ctrl / Cmd + Shift + R', action: { en: 'Hard reload (bypass cache)', bn: 'ক্যাশ ছাড়া হার্ড রিলোড করুন' } },
  { id: 'br-incog', category: 'browser', keys: 'Ctrl / Cmd + Shift + N', action: { en: 'Open incognito / private window', bn: 'প্রাইভেট / ইনকগনিটো উইন্ডো খুলুন' } },
  { id: 'br-bookmark', category: 'browser', keys: 'Ctrl / Cmd + D', action: { en: 'Bookmark the current page', bn: 'বর্তমান পেজ বুকমার্ক করুন' } },
  { id: 'br-devtools', category: 'browser', keys: 'F12 / Cmd + Option + I', action: { en: 'Open browser Developer Tools', bn: 'ব্রাউজার ডেভেলপার টুলস খুলুন' } },
  { id: 'br-zoom', category: 'browser', keys: 'Ctrl / Cmd + 0', action: { en: 'Reset zoom to 100%', bn: 'জুম ১০০%-এ ফিরিয়ে আনুন' } },

  // Office & Sheets
  { id: 'of-bold', category: 'office', keys: 'Ctrl / Cmd + B', action: { en: 'Toggle bold formatting', bn: 'বোল্ড ফরম্যাটিং চালু/বন্ধ করুন' } },
  { id: 'of-link', category: 'office', keys: 'Ctrl / Cmd + K', action: { en: 'Insert or edit hyperlink (in Docs/Sheets)', bn: 'হাইপারলিংক যুক্ত বা পরিবর্তন করুন' } },
  { id: 'of-print', category: 'office', keys: 'Ctrl / Cmd + P', action: { en: 'Print or save document as PDF', bn: 'প্রিন্ট বা PDF হিসেবে সংরক্ষণ করুন' } },
  { id: 'of-autosum', category: 'office', keys: 'Alt + =', action: { en: 'AutoSum selected numeric column (Excel)', bn: 'নির্বাচিত কলামের যোগফল (Excel AutoSum)' } },
  { id: 'of-edit', category: 'office', keys: 'F2', action: { en: 'Edit active spreadsheet cell', bn: 'সক্রিয় স্প্রেডশিট সেল এডিট করুন' } },
  { id: 'of-date', category: 'office', keys: 'Ctrl + ;', action: { en: 'Insert today’s static date in cell', bn: 'সেলে আজকের তারিখ যুক্ত করুন' } },
  { id: 'of-filter', category: 'office', keys: 'Ctrl / Cmd + Shift + L', action: { en: 'Toggle header filters on data table', bn: 'টেবিলে ফিল্টার চালু বা বন্ধ করুন' } },
  { id: 'of-abs', category: 'office', keys: 'F4', action: { en: 'Cycle absolute reference ($A$1) inside formula', bn: 'ফর্মুলায় অ্যাবসোলিউট রেফারেন্স ($A$1) বদলান' } },
  { id: 'of-newline', category: 'office', keys: 'Alt + Enter', action: { en: 'Start a new line inside the same cell', bn: 'একই সেলের ভেতরে নতুন লাইন শুরু করুন' } },
  { id: 'of-value', category: 'office', keys: 'Ctrl / Cmd + Shift + 1', action: { en: 'Format selected cells as number', bn: 'নির্বাচিত সেল নম্বর ফরম্যাটে নিন' } },
];
