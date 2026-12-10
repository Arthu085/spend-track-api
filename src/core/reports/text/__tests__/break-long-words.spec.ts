import { breakLongWords } from '../break-long-words';

describe('breakLongWords', () => {
  const measure = (text: string) => text.length;

  it('keeps text whose words all fit, so it wraps between words', () => {
    expect(breakLongWords('one two three', 5, measure)).toBe('one two three');
  });

  it('allows breaks inside only the words wider than the column', () => {
    expect(breakLongWords('one abcdefghij two', 5, measure)).toEqual([
      'one',
      ' ',
      { text: 'abcdefghij', wordBreak: 'break-all' },
      ' ',
      'two',
    ]);
  });

  it('accepts empty text', () => {
    expect(breakLongWords('', 5, measure)).toBe('');
  });
});
