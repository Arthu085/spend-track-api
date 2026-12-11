import type { ContentText } from 'pdfmake/interfaces';

const WORDS_AND_SPACES = /\S+|\s+/g;

export function breakLongWords(
  text: string,
  maxWidth: number,
  measure: (text: string) => number,
): ContentText['text'] {
  const fragments = text.match(WORDS_AND_SPACES) ?? [];
  const isTooLong = (fragment: string) => measure(fragment) > maxWidth;

  if (!fragments.some(isTooLong)) {
    return text;
  }

  return fragments.map((fragment) =>
    isTooLong(fragment) ? { text: fragment, wordBreak: 'break-all' } : fragment,
  );
}
