import type { Lead } from "./leads";

const COLUMNS = [
  "created_at", "intent", "status", "name", "email", "phone", "preferred", "enquiry", "service", "budget", "preferred_date",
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

export function csvRows(header: readonly string[], rows: unknown[][]) {
  const lines = [header.join(","), ...rows.map((r) => r.map(cell).join(","))];
  // The BOM makes Excel read the file as UTF-8.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export const toCsv = (leads: Lead[]) => csvRows(COLUMNS, leads.map((l) => COLUMNS.map((c) => l[c])));
