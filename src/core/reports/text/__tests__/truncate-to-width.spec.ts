import { createTextMeasurer } from '../create-text-measurer';
import { truncateToWidth } from '../truncate-to-width';

describe('truncateToWidth', () => {
  const maxWidth = 83;
  const measureText = createTextMeasurer();
  const measure = (text: string) => measureText(text, 8);

  const truncate = (text: string) => truncateToWidth(text, maxWidth, measure);

  it('keeps text that fits', () => {
    expect(truncate('Usuário de Exemplo')).toBe('Usuário de Exemplo');
  });

  it('cuts text that does not fit and ends it with an ellipsis', () => {
    expect(truncate('Maria Aparecida da Conceição dos Santos')).toBe(
      'Maria Aparecida da C...',
    );
  });

  it('cuts by rendered width, not by number of characters', () => {
    const wide = truncate('W'.repeat(150));
    const narrow = truncate('i'.repeat(150));

    expect(narrow.length).toBeGreaterThan(2 * wide.length);
    expect(measure(wide)).toBeLessThanOrEqual(maxWidth);
    expect(measure(narrow)).toBeLessThanOrEqual(maxWidth);
  });

  it('collapses line breaks and repeated spaces into a single line', () => {
    expect(truncate(' Jane\n  Doe ')).toBe('Jane Doe');
  });

  it('never splits a surrogate pair', () => {
    const byCodePoint = (text: string) => Array.from(text).length;

    expect(truncateToWidth('😀😀😀😀😀', 4, byCodePoint)).toBe('😀...');
  });
});
