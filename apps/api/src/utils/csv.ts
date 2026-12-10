const FORMULA_LEADING_PATTERN = /^[\s]*[=+\-@\t\r]/;

/**
 * Escapes a value for safe CSV export and neutralizes spreadsheet formula injection.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '""';
  }

  let text: string;
  if (Array.isArray(value)) {
    text = value.map((item) => String(item)).join('; ');
  } else if (value instanceof Date) {
    text = value.toISOString();
  } else if (typeof value === 'object') {
    text = JSON.stringify(value);
  } else {
    text = String(value);
  }

  // Neutralize values that spreadsheets interpret as formulas when opened
  if (FORMULA_LEADING_PATTERN.test(text) || /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  // Always escape internal double quotes cleanly; quote cells containing special chars or quotes
  if (/[",\r\n']/.test(text) || text.length > 0) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return '""';
}

export function formatCsvRow(cells: unknown[]): string {
  return `${cells.map((cell) => escapeCsvCell(cell)).join(',')}\r\n`;
}
