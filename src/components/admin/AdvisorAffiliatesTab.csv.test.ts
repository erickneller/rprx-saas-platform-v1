import { describe, expect, it } from 'vitest';
import { csvEscape } from './AdvisorAffiliatesTab';

describe('advisor report CSV cells', () => {
  it.each(['=HYPERLINK("http://x")', '+1+1', '-2+3', '@SUM(A1)', '  =1+1', '\t=1'])(
    'opens %j as plain text, not a formula',
    (value) => {
      const cell = csvEscape(value);
      const unquoted = cell.startsWith('"') ? cell.slice(1) : cell;
      expect(unquoted.startsWith("'")).toBe(true);
    },
  );

  it('leaves ordinary text and real numbers alone', () => {
    expect(csvEscape('Jane Doe')).toBe('Jane Doe');
    expect(csvEscape(-12.5)).toBe('-12.5');
    expect(csvEscape(null)).toBe('');
    expect(csvEscape('Doe, Jane')).toBe('"Doe, Jane"');
  });
});
