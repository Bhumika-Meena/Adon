import { describe, expect, it } from 'vitest';
import { escapeCsvCell, formatCsvRow } from '../src/utils/csv';

describe('CSV escaping & formula-injection protections', () => {
  it('neutralizes leading =, +, -, @, tab, and whitespace+formula payloads', () => {
    expect(escapeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('-cmd|calc')).toBe('"\'-cmd|calc"');
    expect(escapeCsvCell('@IMPORTXML')).toBe('"\'@IMPORTXML"');
    expect(escapeCsvCell('\t=2+2')).toBe('"\'\t=2+2"');
    expect(escapeCsvCell('  =HYPERLINK("http://evil")')).toBe('"\'  =HYPERLINK(""http://evil"")"');
  });

  it('properly quotes commas, double quotes, newlines, arrays, and nulls', () => {
    expect(escapeCsvCell('Alice, "Bob"\nLine2')).toBe('"Alice, ""Bob""\nLine2"');
    expect(escapeCsvCell(['AI', 'Web'])).toBe('"AI; Web"');
    expect(escapeCsvCell(null)).toBe('""');
    expect(formatCsvRow(['EVT-1234', 'Alice', '=cmd'])).toBe(
      '"EVT-1234","Alice","\'=cmd"\r\n'
    );
  });
});
