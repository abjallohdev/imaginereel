import type { Lead } from "./leads";

const COLUMNS = [
  "created_at", "intent", "status", "name", "email", "phone", "preferred", "enquiry",
  "message", "notes", "utm_source", "utm_medium", "utm_campaign", "referrer",
] as const satisfies readonly (keyof Lead)[];

/**
 * Visitors type these values and staff open them in a spreadsheet, so anything that would be
 * read as a formula is prefixed with an apostrophe. Plain "+232 …" numbers are left alone.
 */
function cell(value: unknown) {
  let text = String(value ?? "");
  if (/^[=@\t\r]/.test(text) || (/^[+-]/.test(text) && !/^\+?[\d\s()-]+$/.test(text))) {
    text = `'${text}`;
  }
  return `"${text.replaceAll('"', '""')}"`;
}

export function toCsv(leads: Lead[]) {
  const rows = [COLUMNS.join(","), ...leads.map((l) => COLUMNS.map((c) => cell(l[c])).join(","))];
  // The BOM makes Excel read the file as UTF-8.
  return `﻿${rows.join("\r\n")}\r\n`;
}
